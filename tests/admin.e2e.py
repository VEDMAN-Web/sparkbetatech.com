"""End-to-end check of the admin panel in a real browser.

Needs MongoDB (MONGODB_URI) and Python Playwright with Chromium. It uses its own
database and upload folder, starts its own server on port 3500 and stops it again.

    python3 tests/admin.e2e.py

To check a finished build instead, put its start command in E2E_SERVER:

    E2E_SERVER="node .next/standalone/server.js" python3 tests/admin.e2e.py
"""
import http.server, json, os, re, shlex, socket, subprocess, tempfile, threading, time, urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
PORT = 3500
BASE = f'http://localhost:{PORT}'
OWNER = {'name': 'Olive Owner', 'email': 'owner@example.test', 'password': 'owner test password'}
EDITOR = {'name': 'Eddie Editor', 'email': 'editor@example.test', 'password': 'editor test password'}
LOCAL = dict(l.strip().split('=', 1) for l in (ROOT / '.env.local').read_text().splitlines() if '=' in l) if (ROOT / '.env.local').exists() else {}
ENV = {**os.environ, 'MONGODB_URI': os.environ.get('MONGODB_URI') or LOCAL.get('MONGODB_URI', 'mongodb://127.0.0.1:27017'), 'MONGODB_DB': 'sbt_admin_e2e',
       'SITE_URL': BASE, 'SETUP_TOKEN': 'e2e-setup-token', 'SESSION_SECRET': 'e2e-session-secret', 'UPLOAD_DIR': tempfile.mkdtemp(), 'AI_SITE_DIR': tempfile.mkdtemp(), 'META_ACCESS_TOKEN': '', 'CRON_SECRET': 'e2e-cron', 'MAIL_API': 'http://127.0.0.1:3599/emails',
       'GA_API': 'http://127.0.0.1:3598', 'GA_TOKEN_URL': 'http://127.0.0.1:3598/token', 'PLAY_API': 'http://127.0.0.1:3598',
       'ADMIN_HOST': f'localhost:{PORT}', 'PORT': str(PORT), 'HOSTNAME': 'localhost', 'NODE_OPTIONS': '--dns-result-order=ipv4first'}


def mongo(code):
    """Runs a line of JavaScript with the database as d and gives back its result."""
    js = ("const{MongoClient,ObjectId}=require('mongodb');(async()=>{const c=await new MongoClient(process.env.MONGODB_URI).connect();"
          "const d=c.db(process.env.MONGODB_DB);const r=await(" + code + ");console.log(JSON.stringify(r??null));await c.close()})()")
    out = subprocess.run(['node', '-e', js], cwd=ROOT, env=ENV, capture_output=True, text=True)
    assert out.returncode == 0, out.stderr
    return json.loads(out.stdout)


home = lambda: mongo("d.collection('pages').findOne({path:'/'})")
types = lambda: [s['type'] for s in home()['sections']]
done = []


def check(name, ok):
    assert ok, f'FAILED: {name}'
    done.append(name)
    print('ok  ', name, flush=True)


def api(page, method, path, data=None, origin=BASE):
    r = page.request.fetch(f'{BASE}/api/admin/{path}', method=method, headers={'Origin': origin, 'Content-Type': 'application/json'}, data=json.dumps(data) if data is not None else None)
    return r.status, (r.json() if 'json' in r.headers.get('content-type', '') else r.text())


def login(page, who):
    page.goto(f'{BASE}/admin/login', wait_until='networkidle')
    page.get_by_label('Email').fill(who['email'])
    page.get_by_label('Password').fill(who['password'])
    page.get_by_role('button', name='Log in').click()


toast = lambda page, text: expect(page.locator('.toast', has_text=text).last).to_be_visible(timeout=15000)
button = lambda page, name: page.get_by_role('button', name=name, exact=True)


def public(path='/'):
    """A page as a visitor gets it, on the website's own address."""
    with urllib.request.urlopen(f'http://127.0.0.1:{PORT}{path}') as r:
        return r.read().decode()


def setup_and_login(page):
    page.goto(f'{BASE}/admin/setup?token=wrong')
    check('setup link with a wrong token is refused', page.get_by_text('does not work any more').is_visible())
    check('setup call with a wrong token is refused', api(page, 'POST', 'setup', {**OWNER, 'token': 'wrong'})[0] == 403)
    page.goto(f'{BASE}/admin/setup?token=e2e-setup-token', wait_until='networkidle')
    for label, key in (('Your name', 'name'), ('Email', 'email'), ('Password', 'password')):
        page.get_by_label(label).fill(OWNER[key])
    button(page, 'Make my login').click()
    page.wait_for_url(f'{BASE}/admin')
    check('owner is made and logged in', mongo("d.collection('users').countDocuments({role:'owner'})") == 1)
    check('password and session are stored hashed', OWNER['password'] not in json.dumps(mongo("d.collection('users').findOne()")) and
          page.context.cookies()[0]['value'] not in json.dumps(mongo("d.collection('sessions').find().toArray()")))
    check('setup works only once', api(page, 'POST', 'setup', {**OWNER, 'email': 'x@example.test', 'token': 'e2e-setup-token'})[0] == 403)
    button(page, 'Log out').click()
    page.wait_for_url('**/admin/login')
    check('log out removes the session', mongo("d.collection('sessions').countDocuments()") == 0)
    login(page, {**OWNER, 'password': 'not the password'})
    expect(page.get_by_text('The email or password is not correct.')).to_be_visible()
    check('wrong password is refused', True)
    codes = [api(page, 'POST', 'login', {'email': OWNER['email'], 'password': 'nope'})[0] for _ in range(5)]
    check('too many tries are stopped', codes[:4] == [401] * 4 and codes[4] == 429)
    check('also with the right password', api(page, 'POST', 'login', OWNER)[0] == 429)
    mongo("d.collection('attempts').deleteMany({})")
    login(page, OWNER)
    page.wait_for_url(f'{BASE}/admin')
    check('log in works', True)


def outside(browser):
    page = browser.new_page()
    calls = [('POST', 'pages'), ('PUT', 'pages/' + 'a' * 24), ('POST', 'users'), ('GET', 'leads/export'), ('GET', 'marketing'), ('GET', 'media'), ('PUT', 'settings'), ('PUT', 'ai-site'), ('GET', 'history?of=settings&ref=site'), ('POST', 'preview'), ('GET', 'links')]
    check('every call without a login gets 401', all(api(page, m, p, {} if m != 'GET' else None)[0] == 401 for m, p in calls))
    page.goto(f'{BASE}/admin/team')
    check('screens without a login go to the login screen', page.url.endswith('/admin/login'))
    page.close()


def edit_homepage(page):
    page.goto(f'{BASE}/admin/pages')
    page.get_by_role('link', name='Home', exact=True).click()
    first = types()
    button(page, 'Move What we do up').click()
    button(page, 'Publish').click()
    toast(page, 'Published')
    i = first.index('servicesGrid')
    want = first[:]
    want[i - 1], want[i] = want[i], want[i - 1]
    check('section moved with the arrow, order is in the database', types() == want)
    titles = [s['data']['title'] for s in home()['sections'] if s['type'] in ('servicesGrid', 'teamTabs')]
    html = public()
    check('the public homepage shows the new order', 0 < html.index(f'>{titles[0]}<') < html.index(f'>{titles[1]}<'))

    grip = button(page, 'Drag Steps').bounding_box()
    goal = button(page, 'Drag Built by us').bounding_box()
    page.mouse.move(grip['x'] + 16, grip['y'] + 16)
    page.mouse.down()
    page.mouse.move(grip['x'] + 16, grip['y'] - 60, steps=8)
    page.mouse.move(goal['x'] + 16, goal['y'] + 10, steps=15)
    page.mouse.up()
    page.wait_for_timeout(400)
    button(page, 'Publish').click()
    toast(page, 'Published')
    page.wait_for_timeout(300)
    after = types()
    check('section moved by dragging', after.index('steps') < want.index('steps') and sorted(after) == sorted(want))

    page.locator('.section[data-type=homeHero] .item-open').click()
    page.get_by_label('Main heading').fill('A heading from the test')
    expect(page.frame_locator('iframe').locator('h1')).to_contain_text('A heading from the test', timeout=20000)
    check('preview shows changes before they are saved', 'A heading from the test' not in public())
    button(page, 'Save draft').click()
    toast(page, 'Visitors still see the old version')
    check('a draft does not change the website', home()['sections'][0]['data']['title'] != 'A heading from the test')
    page.reload(wait_until='networkidle')
    expect(page.get_by_text('saved changes that visitors cannot see yet')).to_be_visible()
    button(page, 'Publish').click()
    toast(page, 'Published')
    check('publish puts the draft on the website', 'A heading from the test' in re.sub('<[^>]+>', '', public()) and home()['sections'][0]['data']['title'] == 'A heading from the test' and mongo("d.collection('drafts').countDocuments()") == 0)

    n = len(home()['sections'])
    button(page, 'Add a section').click()
    page.get_by_role('button', name='Notice bar').click()
    page.get_by_label('Heading').fill('Added by the test')
    button(page, 'Back to all sections').click()
    button(page, 'Delete What clients say').click()
    check('deleted section leaves the list', page.locator('.section[data-type=reviews]').count() == 0)
    button(page, 'Undo').click()
    check('undo brings it back', page.locator('.section[data-type=reviews]').count() == 1)
    button(page, 'Hide Industries').click()
    button(page, 'Copy Steps').click()
    button(page, 'Publish').click()
    toast(page, 'Published')
    page.wait_for_timeout(300)
    s = home()['sections']
    check('add, hide and copy are saved', len(s) == n + 2 and s[-1]['data']['title'] == 'Added by the test' and next(x for x in s if x['type'] == 'industries').get('hidden') and len({x['id'] for x in s}) == len(s))

    button(page, 'More actions').click()
    button(page, 'Earlier versions').click()
    page.get_by_role('button', name='Open this version').last.click()
    toast(page, 'is open')
    button(page, 'Publish').click()
    toast(page, 'Published')
    page.wait_for_timeout(300)
    check('an earlier version can be brought back', types() == want)

    button(page, 'Move Steps up').click()
    page.get_by_role('link', name='Blog').click()
    expect(page.get_by_text('Leave without saving?')).to_be_visible()
    button(page, 'Cancel').click()
    check('unsaved changes are protected', '/admin/pages/' in page.url)
    page.on('dialog', lambda d: d.accept())


def page_rules(page):
    p = home()
    pid = p['_id']
    content = {k: p[k] for k in ('path', 'name', 'kind', 'sections', 'seo')}
    save = lambda c, base='x', **k: api(page, 'PUT', f'pages/{pid}', {'content': c, 'base': base, 'publish': True, **k})
    status, body = save(content)
    check('someone else’s newer version is not overwritten', status == 409 and body['by'] == OWNER['name'])
    bad = json.loads(json.dumps(content))
    bad['sections'][0]['data']['primary']['href'] = 'javascript:alert(1)'
    check('unsafe links are refused', save(bad, force=True)[0] == 400)
    check('unknown sections are refused', save({**content, 'sections': [{'type': 'evil', 'data': {}}]}, force=True)[0] == 400)
    extra = json.loads(json.dumps(content))
    extra['sections'][0]['data'].update({'evil': 1, 'title': 'x' * 5000})
    check('unknown fields are dropped and long text is cut', save(extra, force=True)[0] == 200 and 'evil' not in home()['sections'][0]['data'] and len(home()['sections'][0]['data']['title']) == 240)
    check('homepage keeps its address', save({**content, 'path': '/other'}, force=True)[0] == 200 and home()['name'] == 'Home')
    check('homepage cannot be deleted or unpublished', api(page, 'DELETE', f'pages/{pid}')[0] == 400 and api(page, 'PATCH', f'pages/{pid}', {'action': 'unpublish'})[0] == 400)
    for _ in range(32):
        save(content, force=True)
    check('30 versions are kept', mongo(f"d.collection('revisions').countDocuments({{of:'pages',ref:'{pid}'}})") == 30)

    page.goto(f'{BASE}/admin/pages', wait_until='networkidle')
    button(page, 'New page').click()
    page.get_by_label('Name').fill('Test Industry')
    page.get_by_label('Kind of page').select_option('industry')
    check('a web address is suggested', page.get_by_label('Web address').input_value() == '/industries/test-industry')
    button(page, 'Make the page').click()
    page.wait_for_url(re.compile(r'/admin/pages/[0-9a-f]{24}$'))
    expect(page.get_by_text('Draft', exact=True)).to_be_visible()
    button(page, 'Publish').click()
    toast(page, 'Published')
    page.get_by_role('tab', name='Details').click()
    page.get_by_label('Web address').fill('/industries/better-name')
    button(page, 'Publish').click()
    page.wait_for_timeout(1500)
    r = mongo("d.collection('redirects').findOne({from:'/industries/test-industry'})")
    check('a new address adds a redirect from the old one', r and r['to'] == '/industries/better-name' and r['code'] == 301)
    status, body = api(page, 'POST', 'preview', {'kind': 'pages', 'content': content})
    doc = mongo(f"d.collection('previews').findOne({{_id:'{body['token']}'}})")
    check('preview copy is stored with its address', status == 200 and doc['path'] == '/' and doc['page']['sections'])


def picture(fmt='PNG'):
    js = f"require('sharp')({{create:{{width:3000,height:1500,channels:3,background:'#4F45DB'}}}}).{fmt.lower()}().toBuffer().then(b=>process.stdout.write(b))"
    return subprocess.run(['node', '-e', js], cwd=ROOT, capture_output=True, check=True).stdout


def media(page):
    page.goto(f'{BASE}/admin/media', wait_until='networkidle')
    page.locator('input[type=file]').set_input_files({'name': 'test picture.png', 'mimeType': 'image/png', 'buffer': picture()})
    toast(page, 'Picture uploaded')
    m = mongo("d.collection('media').findOne()")
    check('upload becomes a smaller WebP', m['width'] == 2400 and m['height'] == 1200 and m['type'] == 'image/webp')
    r = page.request.get(f"{BASE}/media/{m['file']}")
    check('picture is served and kept for a year', r.status == 200 and r.headers['content-type'] == 'image/webp' and 'immutable' in r.headers['cache-control'])
    check('other file names are refused', all(page.request.get(f'{BASE}/media/{x}').status in (400, 404) for x in ('..%2F..%2Fpackage.json', 'x.webp', 'a' * 24 + '.webp')))
    page.locator('input[type=file]').set_input_files({'name': 'fake.png', 'mimeType': 'image/png', 'buffer': b'<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>'})
    toast(page, 'Only JPG, PNG, WebP and AVIF')
    check('a drawing with code inside is refused', mongo("d.collection('media').countDocuments()") == 1)
    return m


def blog(page, m):
    page.goto(f'{BASE}/admin/blog', wait_until='networkidle')
    button(page, 'New post').click()
    page.get_by_label('Title').fill('A post from the test')
    button(page, 'Make the post').click()
    page.wait_for_url(re.compile(r'/admin/blog/[0-9a-f]{24}$'))
    pid = page.url.split('/')[-1]
    text = page.locator('.tiptap')
    text.click()
    page.keyboard.type('First part')
    button(page, 'Heading').click()
    page.keyboard.press('Enter')
    page.keyboard.type('Some words here. ')
    button(page, 'Bold').click()
    page.keyboard.type('Strong words.')
    button(page, 'Picture').click()
    page.locator('.media button').first.click()
    button(page, 'Choose a picture').click()
    page.locator('.media button').first.click()
    page.get_by_label('What the cover shows').fill('A plain colour')
    later = (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30, days=2)).strftime('%Y-%m-%dT%H:%M')
    page.get_by_label('Date').fill(later)
    button(page, 'Schedule').click()
    toast(page, 'Scheduled')
    p = mongo(f"d.collection('posts').findOne({{_id:new ObjectId('{pid}')}})")
    check('post is written and scheduled', p['status'] == 'scheduled' and '<h2>First part</h2>' in p['html'] and '<strong>Strong words.</strong>' in p['html'])
    mongo(f"d.collection('posts').updateOne({{_id:new ObjectId('{pid}')}},{{$set:{{publishedAt:new Date(Date.now()-1000)}}}})")
    cron = lambda key: page.request.post(f'{BASE}/api/admin/publish-due', headers={'Authorization': f'Bearer {key}'})
    check('a scheduled post goes live on its time', cron('wrong').status == 401 and cron('e2e-cron').json()['published'] == 1 and 'A post from the test' in public('/blog'))
    check('uploaded picture is used in the post', f"/media/{m['file']}" in p['html'] and p['cover'] == f"/media/{m['file']}")
    check('a used picture cannot be deleted', api(page, 'DELETE', f"media/{m['_id']}")[0] == 400)
    c = {k: v for k, v in p.items() if k not in ('_id', 'status')}
    c['html'] = '<h1>x</h1><p onclick="a()">Hi <a href="javascript:1">a</a><a href="https://other.example/">b</a></p><script>1</script><img src="/media/a.webp" onerror="1"><iframe src="https://x"></iframe>'
    api(page, 'PUT', f'posts/{pid}', {'content': {**c, 'publishedAt': None}, 'force': True, 'publish': True})
    p = mongo(f"d.collection('posts').findOne({{_id:new ObjectId('{pid}')}})")
    check('unsafe code is taken out of a post', not re.search('script|onclick|onerror|iframe|<h1', p['html']) and 'rel="noopener"' in p['html'])
    check('published post has its date', p['status'] == 'published' and p['publishedAt'])


def lists(page):
    page.goto(f'{BASE}/admin/content/projects', wait_until='networkidle')
    names = lambda: mongo("d.collection('projects').find().sort({order:1}).map(x=>x.name).toArray()")
    before = names()
    button(page, f'Move {before[1]} up').click()
    toast(page, 'New order saved')
    check('shared list can be put in order', names() == [before[1], before[0], *before[2:]])
    button(page, f'Hide {before[0]}').click()
    toast(page, 'Hidden')
    check('item can be hidden', mongo(f"d.collection('projects').countDocuments({{hidden:true}})") == 1)
    page.goto(f'{BASE}/admin/content/testimonials', wait_until='networkidle')
    button(page, 'Add review').click()
    page.get_by_label('What they said').fill('Good work')
    page.get_by_label('Who said it').fill('Test client')
    page.locator('dialog').get_by_role('button', name='Save', exact=True).click()
    toast(page, 'Saved')
    check('item can be added', mongo("d.collection('testimonials').findOne({who:'Test client'})")['order'] == 3)
    author = mongo("d.collection('authors').findOne()")
    check('an author with posts cannot be deleted', api(page, 'DELETE', f"lists/authors/{author['_id']}")[0] == 400)


def redirects_and_leads(page):
    page.goto(f'{BASE}/admin/seo/redirects', wait_until='networkidle')
    button(page, 'Add redirect').click()
    page.get_by_label('Old address').fill('https://sparkbetatech.com/Old-Thing/')
    page.get_by_label('Send visitors to').select_option('/about')
    page.locator('dialog').get_by_role('button', name='Save', exact=True).click()
    toast(page, 'Redirect saved')
    check('redirect is added with a clean address', mongo("d.collection('redirects').findOne({from:'/old-thing'})")['to'] == '/about')
    api(page, 'POST', 'redirects', {'from': '/loop-a', 'to': '/loop-b', 'code': 301})
    check('redirect loops are refused', api(page, 'POST', 'redirects', {'from': '/loop-b', 'to': '/loop-a', 'code': 301})[0] == 400)
    check('a live page cannot be redirected', api(page, 'POST', 'redirects', {'from': '/about', 'to': '/', 'code': 301})[0] == 400)
    status, body = api(page, 'POST', 'redirects/import', {'text': 'from,to,code\n/imp-1,/about,301\n"/imp-2",,410\n/about,/,301'})
    check('list import adds good rows and names bad ones', body['added'] == 2 and len(body['problems']) == 1)
    mongo("d.collection('notfound').insertOne({_id:'/lost',hits:3,last:new Date(),referrer:''})")
    page.goto(f'{BASE}/admin/seo/not-found', wait_until='networkidle')
    button(page, 'Send to…').click()
    page.get_by_label('Send visitors to').select_option('/contact')
    page.locator('dialog').get_by_role('button', name='Save', exact=True).click()
    toast(page, 'Redirect saved')
    check('a not-found address can be sent to a page', mongo("d.collection('notfound').countDocuments()") == 0)

    mongo("d.collection('leads').insertOne({name:'=HYPERLINK(1)',email:'lead@example.test',phone:'+91 90000 00000',message:'Hello',page:'/contact',status:'new',notes:[],createdAt:new Date()})")
    page.goto(f'{BASE}/admin/enquiries', wait_until='networkidle')
    check('menu shows the number of new enquiries', page.locator('.badge').inner_text() == '1')
    page.locator('td a').first.click()
    page.get_by_label('Where does it stand?').select_option('contacted')
    toast(page, 'Status saved')
    page.get_by_label('New note').fill('Called them')
    button(page, 'Add note').click()
    toast(page, 'Note added')
    l = mongo("d.collection('leads').findOne()")
    check('enquiry status and note are saved', l['status'] == 'contacted' and l['notes'][0]['text'] == 'Called them')
    check('downloaded list cannot run formulas', '"\'=HYPERLINK(1)"' in api(page, 'GET', 'leads/export')[1])
    return l['_id']


def settings_and_marketing(page):
    page.goto(f'{BASE}/admin/settings', wait_until='networkidle')
    page.get_by_label('Tagline').fill('New tagline')
    page.get_by_role('tab', name='Tracking codes').click()
    page.get_by_label('Google Analytics ID').fill('G-TEST123')
    button(page, 'Save').click()
    toast(page, 'Saved')
    s = mongo("d.collection('settings').findOne()")
    check('settings are saved and the rest stays', s['brand']['tagline'] == 'New tagline' and s['tracking']['ga4'] == 'G-TEST123' and s['seo']['titleSuffix'] == ' | SparkBeta Tech' and len(s['nav']) == 4)
    page.goto(f'{BASE}/admin/marketing', wait_until='networkidle')
    check('marketing without a key shows a plain message', page.get_by_text('Ad numbers are not connected yet').is_visible())


def ai_site_files():
    """A tiny copy of what the ai-sparkbetatech build makes."""
    two = lambda n: {f's{i}': {'title': f'Card {i}', 'text': 'Some words'} for i in range(1, n + 1)}
    texts = {'top': {'headline': 'Old headline 24/7', 'text': 'Line', 'button': 'Go', 'button2': 'See'}, 'facts': {f'{k}{i}': 'x' for k in 'nl' for i in range(1, 5)},
             'titles': {k: {'title': k, 'text': 'About it'} for k in ('ai', 'apps', 'saas', 'work', 'steps', 'faq', 'end')}, 'services': two(6), 'steps': two(4),
             'reviews': [{'quote': 'Good', 'who': 'A client'}], 'faqs': [{'question': 'Why?', 'answer': 'Because.'}], 'contact': {'phone': '+91 1', 'address': 'Surat'}, 'seo': {'title': 'AI', 'description': 'About AI', 'image': ''}}
    blocks = {'word': '<span class="wd{{c}}">{{w}}</span>', 'faq': '<div class="fq"><button aria-expanded="false">{{question}}</button><p>{{answer}}</p></div>', 'review': '<q>{{quote}}</q>'}
    ld = {'@graph': [{'@type': 'Organization'}, {'@type': 'FAQPage', 'mainEntity': []}]}
    folder = Path(ENV['AI_SITE_DIR'])
    (folder / 'edit.html').write_text('<title>{{@seo.title}}</title><script type="application/ld+json">{{@ld}}</script><h1>{{@top.headline}}</h1><a>{{@top.button}}</a>{{@faqs}}{{@reviews}}<a href="tel:{{@tel}}">{{@contact.phone}}</a>')
    (folder / 'edit.json').write_text(json.dumps({'texts': texts, 'blocks': blocks, 'ld': ld, 'image': 'https://x.test/share.jpg'}))


def ai_site(page):
    ai_site_files()
    live = lambda: page.request.get(f'{BASE}/api/ai-site').text()
    check('the AI site shows its own words first', '<span class="wd">Old</span> <span class="wd">headline</span> <span class="wd tf">24/7</span>' in live())
    page.goto(f'{BASE}/admin/ai-site', wait_until='networkidle')
    page.get_by_label('Headline', exact=True).fill('New <b>words</b> {{@seo.title}}')
    page.get_by_role('tab', name='Questions').click()
    button(page, 'Add question').click()
    page.get_by_label('Question', exact=True).fill('How much </script>?')
    page.get_by_label('Answer', exact=True).fill('It depends.')
    button(page, 'Save').click()
    toast(page, 'Saved')
    now = live()
    check('saved words are on the AI site at once, and code in them stays harmless', '&lt;b&gt;words&lt;/b&gt;' in now and '<b>words' not in now and now.count('class="fq"') == 2 and now.count('</script>') == 1 and 'How much' in now)
    check('words that were not changed stay', '<a>Go</a>' in now and 'Because.' in now)
    texts = mongo("d.collection('aisite').findOne()")['texts']
    check('an empty headline is refused', api(page, 'PUT', 'ai-site', {'texts': {**texts, 'top': {**texts['top'], 'headline': ''}}, 'force': True})[0] == 400)
    check('an older copy does not overwrite a newer one', api(page, 'PUT', 'ai-site', {'texts': texts, 'base': 1})[0] == 409)
    button(page, 'Earlier versions').click()
    expect(page.get_by_text('Newest')).to_be_visible()


def roles(page, browser, lead):
    page.goto(f'{BASE}/admin/team', wait_until='networkidle')
    button(page, 'Add a person').click()
    for label, key in (('Name', 'name'), ('Email', 'email'), ('First password', 'password')):
        page.get_by_label(label).fill(EDITOR[key])
    button(page, 'Add').click()
    toast(page, 'Added')
    me = mongo("d.collection('users').findOne({role:'owner'})")
    check('password data never reaches the browser', me['password'] not in page.content() and 'password"' not in page.content())
    check('owner cannot lock themselves out', api(page, 'PATCH', f"users/{me['_id']}", {'disabled': True})[0] == 400)

    c = browser.new_context()
    ed = c.new_page()
    login(ed, EDITOR)
    ed.wait_for_url(f'{BASE}/admin')
    check('editor does not see Team in the menu', ed.get_by_role('link', name='Team').count() == 0)
    ed.goto(f'{BASE}/admin/team')
    check('editor cannot open Team', ed.get_by_text('Only the owner can open this screen').is_visible())
    ed.goto(f'{BASE}/admin/settings')
    check('editor never receives tracking codes', 'G-TEST123' not in ed.content() and ed.get_by_role('tab', name='Tracking codes').count() == 0)
    check('editor is refused by the server too', api(ed, 'DELETE', f'leads/{lead}')[0] == 403 and api(ed, 'POST', 'users', EDITOR)[0] == 403 and api(ed, 'PATCH', f"users/{me['_id']}", {'role': 'editor'})[0] == 403)
    s = mongo("d.collection('settings').findOne()")
    s.pop('_id')
    status, _ = api(ed, 'PUT', 'settings', {'settings': {**s, 'tracking': {'ga4': 'G-EVIL'}}, 'force': True})
    check('editor cannot change tracking codes', status == 200 and mongo("d.collection('settings').findOne()")['tracking']['ga4'] == 'G-TEST123')
    versions = api(ed, 'GET', 'history?of=settings&ref=site')[1]
    check('nor read them in the history', all('tracking' not in api(ed, 'GET', f"history?of=settings&ref=site&id={v['_id']}")[1]['data'] for v in versions))
    check('a call from another website gets 403', api(page, 'POST', 'pages', {'name': 'x', 'path': '/x'}, origin='https://evil.example')[0] == 403)
    eid = mongo("d.collection('users').findOne({role:'editor'})")['_id']
    api(page, 'PATCH', f'users/{eid}', {'disabled': True})
    check('switching off a login logs the person out', api(ed, 'GET', 'links')[0] == 401)
    check('owner can delete an enquiry', api(page, 'DELETE', f'leads/{lead}')[0] == 200)


HR = {'name': 'Hema HR', 'email': 'hr@example.test', 'password': 'hr test password 1'}
PDF = b'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'


def careers(page, browser):
    """HR gets a login, adds a vacancy, a student applies with a CV, HR moves the application on."""
    check('HR login can be added', api(page, 'POST', 'users', {**HR, 'role': 'hr'})[0] == 200)
    hr = browser.new_context(viewport={'width': 1440, 'height': 900}).new_page()
    hr.set_default_timeout(15000)
    login(hr, HR)
    hr.wait_for_url('**/admin/careers/applications')
    expect(hr.locator('.menu nav')).not_to_contain_text('Pages')
    check('HR lands on Careers and sees nothing else', True)
    hr.goto(f'{BASE}/admin/pages')
    hr.wait_for_url('**/admin/careers/applications')
    refused = [api(hr, 'GET', x)[0] for x in ('media', 'leads/export', 'links')] + [api(hr, 'POST', 'lists/services', {'item': {'name': 'X'}})[0]]
    check('HR is refused everywhere else by the server too', set(refused) == {403})

    hr.goto(f'{BASE}/admin/careers/vacancies', wait_until='networkidle')
    button(hr, 'Add vacancy').click()
    hr.get_by_label('Job title').fill('Motion Designer')
    hr.get_by_label('Department').fill('Video and animation')
    hr.get_by_label('About the job').fill('You will make motion graphics for product videos and ads.')
    button(hr, 'Save').click()
    toast(hr, 'Saved')
    job = mongo("d.collection('jobs').findOne({slug:'motion-designer'})")
    check('HR adds a vacancy', job and job['openings'] == 1 and job['city'] == 'Surat')

    public = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True).new_page()
    public.goto(f'{BASE}/careers', wait_until='networkidle')
    public.get_by_role('link', name=re.compile('Motion Designer')).click()
    public.wait_for_url(f'{BASE}/careers/motion-designer')
    data = public.locator('script[type="application/ld+json"]').inner_text()
    check('the vacancy has its own page and data for Google', '"JobPosting"' in data and public.title() == 'Motion Designer job in Surat | SparkBeta Tech')
    public.get_by_label('Your name').fill('Asha Student')
    public.get_by_label('Phone or WhatsApp').fill('9876543210')
    public.get_by_label('Email').fill('asha@example.test')
    public.get_by_label('Experience').select_option('I am a student')
    public.get_by_label(re.compile('Your CV')).set_input_files({'name': 'cv.pdf', 'mimeType': 'application/pdf', 'buffer': b'<script>alert(1)</script>' * 10})
    button(public, 'Send application').click()
    expect(public.locator('.say')).to_contain_text('PDF and Word')
    check('a file that is not a real CV is refused', mongo("d.collection('applications').countDocuments()") == 0)
    public.get_by_label(re.compile('Your CV')).set_input_files({'name': "Asha's CV.pdf", 'mimeType': 'application/pdf', 'buffer': PDF})
    public.wait_for_timeout(2000)
    button(public, 'Send application').click()
    expect(public.locator('.say')).to_contain_text('reached our hiring team')
    a = mongo("d.collection('applications').findOne()")
    check('a student applies from a phone', a['job'] == 'motion-designer' and a['status'] == 'new' and a['level'] == 'I am a student')

    hr.goto(f"{BASE}/admin/careers/applications", wait_until='networkidle')
    expect(hr.locator('.menu .badge')).to_have_text('1')
    hr.get_by_role('link', name='Asha Student').click()
    hr.wait_for_url(f"**/applications/{a['_id']}")
    hr.get_by_label('Which step').select_option('interview')
    toast(hr, 'Status saved')
    hr.get_by_label('New note').fill('Call on Monday')
    button(hr, 'Add note').click()
    toast(hr, 'Note added')
    a = mongo("d.collection('applications').findOne()")
    check('HR moves the application on and adds a note', a['status'] == 'interview' and a['notes'][0]['text'] == 'Call on Monday')
    cv = f"{BASE}/api/admin/applications/{a['_id']}/cv"
    got = hr.request.get(cv)
    check('HR opens the CV', got.ok and got.body() == PDF and got.headers['content-type'] == 'application/pdf')
    check('nobody else can open the CV', public.request.get(cv).status == 401 and public.request.get(f"{BASE}/media/cv/{a['cv']['file']}").status == 404 and public.request.get(f"{BASE}/media/{a['cv']['file']}").status == 404)
    editor = browser.new_context().new_page()
    second = {**EDITOR, 'email': 'editor2@example.test'}
    api(page, 'POST', 'users', {**second, 'role': 'editor'})
    login(editor, second)
    editor.wait_for_url('**/admin')
    check('an editor cannot see applications', editor.request.get(cv).status == 403 and api(editor, 'PATCH', f"lists/jobs/{job['_id']}", {'hidden': True})[0] == 403 and editor.get_by_role('link', name='Careers').count() == 0)
    check('downloaded application list', 'Asha Student' in api(hr, 'GET', 'applications/export')[1])

    hr.goto(f'{BASE}/admin/careers/vacancies', wait_until='networkidle')
    expect(hr.get_by_role('link', name='1 application')).to_be_visible()
    button(hr, 'Close Motion Designer').click()
    toast(hr, 'Closed')
    public.goto(f'{BASE}/careers/motion-designer')
    check('a closed vacancy leaves the website', public.url == f'{BASE}/careers' and public.get_by_role('link', name=re.compile('Motion Designer')).count() == 0 and 'motion-designer' not in public.request.get(f'{BASE}/sitemap.xml').text())
    mongo("d.collection('jobs').updateOne({slug:'motion-designer'},{$set:{hidden:false,closes:'2020-01-01'}})")
    r = urllib.request.Request(f'{BASE}/api/admin/publish-due', method='POST', headers={'Authorization': 'Bearer e2e-cron'})
    urllib.request.urlopen(r)
    check('a vacancy closes after its last day', mongo("d.collection('jobs').findOne({slug:'motion-designer'})")['hidden'] is True)
    button(hr, 'Delete Motion Designer').click()
    hr.get_by_role('dialog').get_by_role('button', name='Delete').click()
    toast(hr, 'Deleted')
    hr.goto(f"{BASE}/admin/careers/applications/{a['_id']}", wait_until='networkidle')
    button(hr, 'Delete this application').click()
    hr.get_by_role('dialog').get_by_role('button', name='Delete').click()
    hr.wait_for_url('**/admin/careers/applications')
    check('deleting an application removes the CV file', mongo("d.collection('applications').countDocuments()") == 0 and not list((Path(ENV['UPLOAD_DIR']) / 'cv').iterdir()))


class Mailbox(http.server.BaseHTTPRequestHandler):
    """Stands in for the mail service and keeps what was sent."""
    sent = []

    def do_POST(self):
        Mailbox.sent.append({**json.loads(self.rfile.read(int(self.headers['Content-Length']))), 'key': self.headers['Authorization']})
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'{"id":"1"}')

    def log_message(self, *_): pass


def alerts(page, browser):
    """Emails to the team: one key, kept secret, and no more in the email than needed."""
    box = http.server.ThreadingHTTPServer(('127.0.0.1', 3599), Mailbox)
    threading.Thread(target=box.serve_forever, daemon=True).start()
    page.goto(f'{BASE}/admin/settings', wait_until='networkidle')
    page.get_by_role('tab', name='Email alerts').click()
    page.get_by_label('Resend key').fill('re_secret_key_123456')
    button(page, 'Save').last.click()
    toast(page, 'Saved')
    button(page, 'Send a test').click()
    expect(page.locator('[role=status]', has_text='Sent to hr@sparkbetatech.com')).to_be_visible()
    check('a test email goes to both addresses', [m['to'] for m in Mailbox.sent] == [['hr@sparkbetatech.com'], ['hello@sparkbetatech.com']] and Mailbox.sent[0]['key'] == 'Bearer re_secret_key_123456')
    check('the key never comes back and is not stored in plain words', 're_secret' not in json.dumps(api(page, 'GET', 'mail')[1]) and 're_secret' not in json.dumps(mongo("d.collection('private').find().toArray()")) and 're_secret' not in json.dumps(mongo("d.collection('revisions').find().toArray()")))
    Mailbox.sent.clear()
    visitor = browser.new_context().request
    visitor.post(f'{BASE}/api/apply', headers={'Accept': 'application/json'}, multipart={'name': 'Asha <b>Student</b>', 'email': 'asha@example.test', 'phone': '9876543210', 'cv': {'name': 'cv.pdf', 'mimeType': 'application/pdf', 'buffer': PDF}})
    visitor.post(f'{BASE}/api/lead', data={'name': 'Lena Lead', 'email': 'lena@example.test', 'message': 'Private words'})
    for _ in range(40):
        if len(Mailbox.sent) == 2: break
        time.sleep(.1)
    text = json.dumps(Mailbox.sent)
    check('an application and an enquiry each send one email', sorted(m['to'][0] for m in Mailbox.sent) == ['hello@sparkbetatech.com', 'hr@sparkbetatech.com'] and 'Any job that fits' in text)
    check('phone, message and code stay out of the email', '9876543210' not in text and 'Private words' not in text and '<b>Student' not in json.dumps([m['html'] for m in Mailbox.sent]))
    box.shutdown()
    box.server_close()
    check('without the mail service everything is still saved', visitor.post(f'{BASE}/api/lead', data={'name': 'Late Lead', 'email': 'late@example.test'}).status == 200 and mongo("d.collection('leads').countDocuments({name:'Late Lead'})") == 1)
    mongo("d.collection('applications').deleteMany({})")


def visitors(page, browser):
    """People are counted once, robots are not, and the numbers show in the admin."""
    mongo("d.collection('visits').deleteMany({})")
    person = browser.new_context(user_agent='Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537.36')
    person.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
    p = person.new_page()
    for path in ('/work?utm_source=instagram', '/about', '/about'):
        p.goto(f'{BASE}{path}', wait_until='networkidle')
        p.wait_for_timeout(400)
    phone = browser.new_context(user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1')
    phone.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
    q = phone.new_page()
    q.goto(f'{BASE}/careers', wait_until='networkidle')
    q.wait_for_timeout(400)
    robot = browser.new_context(user_agent='Googlebot/2.1').new_page()
    robot.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
    robot.goto(f'{BASE}/work', wait_until='networkidle')
    seen = mongo("d.collection('visits').find().toArray()")
    check(f"visits are counted, robots are not {[(v['path'], v['device'], v['who'][:4]) for v in seen]}", len(seen) == 4 and len({v['who'] for v in seen}) == 2)
    check('no network address is saved', '127.0.0.1' not in json.dumps(seen) and '::1' not in json.dumps(seen) and all(c['name'].startswith('_ga') for c in person.cookies()))
    check('a visit sent from another website is ignored', page.request.post(f'{BASE}/api/visit', headers={'Origin': 'https://evil.example', 'User-Agent': 'Mozilla/5.0 Chrome/140'}, data={'path': '/x'}).status == 204 and mongo("d.collection('visits').countDocuments()") == 4)
    page.goto(f'{BASE}/admin/visitors', wait_until='networkidle')
    stats = page.locator('.stats .stat').all_inner_texts()
    check(f'the Visitors screen shows the numbers {stats}', '2' in stats[0].split() and '4' in stats[1].split())
    check('it shows pages, sources and devices', all(page.locator('.bars').filter(has_text=x).count() for x in ('/about', 'Instagram', 'Phone')))
    page.goto(f'{BASE}/admin', wait_until='networkidle')
    expect(page.get_by_role('heading', name='Users today, apps and websites')).to_be_visible()
    check('the dashboard shows users of apps and websites', True)


def live(page):
    """Numbers and lists change on the open screen by themselves, and nobody loses what they typed."""
    new_lead = lambda name: mongo("d.collection('leads').insertOne({name:'%s',email:'live@example.test',need:'',page:'/',message:'x',status:'new',createdAt:new Date()})" % name)
    back = lambda: page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")  # the person comes back to the page
    tile = page.locator('.stats .stat').first.locator('b')
    page.goto(f'{BASE}/admin', wait_until='networkidle')
    page.evaluate("() => { window.stayed = true; window.moves = []; const a = Element.prototype.animate; Element.prototype.animate = function (k, o) { window.moves.push(`${this.textContent} ${k?.[0]?.color}`); return a.call(this, k, o); }; }")
    before = int(tile.inner_text())
    new_lead('Live Lead One')
    expect(tile).to_have_text(str(before + 1), timeout=40000)
    expect(page.locator('.feed', has_text='Live Lead One')).to_be_visible()
    expect(page.locator('.menu .badge').first).to_have_text(str(before + 1))
    check('the dashboard, its list and the menu update by themselves', page.evaluate('window.stayed'))
    mongo("d.collection('leads').deleteOne({name:'Live Lead One'})")
    back()
    expect(tile).to_have_text(str(before))
    moves = page.evaluate('window.moves')
    check(f'a number that grows moves in green and one that falls in red {moves}', f'{before + 1} #15803d' in moves and f'{before} #b91c1c' in moves)
    page.goto(f'{BASE}/admin/enquiries', wait_until='networkidle')
    page.get_by_label('Search enquiries').fill('half typed')
    new_lead('Live Lead Two')
    back()
    expect(page.locator('.table', has_text='Live Lead Two')).to_be_visible()
    check('a new enquiry appears in the open list and the search box keeps its words', page.get_by_label('Search enquiries').input_value() == 'half typed')
    page.context.set_offline(True)
    back()
    page.wait_for_timeout(1500)
    check('without internet the screen stays as it is', page.locator('.table', has_text='Live Lead Two').is_visible())
    page.context.set_offline(False)
    page.goto(f'{BASE}/admin/visitors', wait_until='networkidle')
    people = page.locator('.stats .stat').first.locator('b')
    n = int(people.inner_text())
    mongo("d.collection('visits').insertOne({who:'live-test',path:'/live-page',device:'phone',day:new Date(Date.now()+330*60000).toISOString().slice(0,10),at:new Date()})")
    back()
    expect(people).to_have_text(str(n + 1))
    check('the Visitors screen updates by itself', page.locator('.bars', has_text='/live-page').count() == 1)
    page.goto(f'{BASE}/admin/settings', wait_until='networkidle')
    page.get_by_label('Tagline').fill('Not saved yet')
    asked = []
    page.on('request', lambda r: asked.append(r.url))
    new_lead('Live Lead Three')
    back()
    expect(page.locator('.menu .badge').first).to_have_text(str(before + 2))
    page.wait_for_timeout(1000)
    check(f'a screen where people write only updates the menu {asked}', page.get_by_label('Tagline').input_value() == 'Not saved yet' and all('/api/admin/news' in u for u in asked))
    mongo("d.collection('leads').deleteMany({email:'live@example.test'})")


def screens(page):
    """Opens every screen on a computer and a phone: nothing may stick out, nothing may fail."""
    ids = {k: mongo(f"d.collection('{k}').findOne()")['_id'] for k in ('pages', 'posts')}
    paths = ['', '/apps-sites', '/apps-sites/crushcall', '/apps-sites/playzoni', '/pages', f"/pages/{ids['pages']}", '/blog', f"/blog/{ids['posts']}", '/media', '/enquiries', '/seo', '/seo/redirects', '/seo/not-found', '/marketing', '/ai-site', '/settings', '/team', '/account', '/visitors', '/visitors?days=90', '/careers/applications', '/careers/vacancies',
             *(f'/content/{x}' for x in ('services', 'projects', 'testimonials', 'technologies', 'authors'))]
    problems = []
    page.on('pageerror', lambda e: problems.append(f'{page.url}: {e}'))
    for width in (1440, 390):
        page.set_viewport_size({'width': width, 'height': 844})
        for path in paths:
            page.goto(f'{BASE}/admin{path}', wait_until='networkidle')
            if page.evaluate('document.documentElement.scrollWidth > innerWidth') or page.locator('h1').count() != 1:
                problems.append(f'{width} {path}')
    check(f'all {len(paths)} screens open cleanly on computer and phone {problems or ""}', not problems)
    button(page, 'Open the menu').click()
    page.get_by_role('link', name='Pages').click()
    page.wait_for_url(f'{BASE}/admin/pages')
    expect(page.locator('.shell.open')).to_have_count(0)
    check('phone menu opens and closes', True)


APPS = {5100: {'users': 2, 'partners': 1}, 5000: {'users': 4}}  # what the apps' own servers say
GOOGLE = {'live': 3, 'asked': []}


class Outside(http.server.BaseHTTPRequestHandler):
    """Stands in for Google and for the servers of the apps."""
    def answer(self, code, data):
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(json.dumps(data).encode())

    def do_GET(self):
        numbers = APPS.get(self.server.server_port)
        self.answer(200, numbers) if numbers and self.path == '/live' else self.answer(404, {})

    def do_POST(self):
        body = self.rfile.read(int(self.headers['Content-Length'])).decode()
        if self.path == '/token':
            return self.answer(200, {'access_token': 'test', 'expires_in': 3600})
        if 'Realtime' in self.path:
            GOOGLE['asked'].append((self.path, json.loads(body)['minuteRanges']))
            return self.answer(200, {'rows': [{'metricValues': [{'value': str(GOOGLE['live'])}]}]})
        self.answer(200, {'reports': [{}] * 5, 'rows': []})

    def log_message(self, *_):
        pass


def live_now(page):
    """Live now comes from the apps' own servers, and for websites from the last 5 minutes at Google."""
    servers = [http.server.ThreadingHTTPServer(('127.0.0.1', port), Outside) for port in (*APPS, 3598)]
    for s in servers:
        threading.Thread(target=s.serve_forever, daemon=True).start()
    key = subprocess.run(['openssl', 'genpkey', '-algorithm', 'RSA', '-pkeyopt', 'rsa_keygen_bits:2048'], capture_output=True, text=True, check=True).stdout
    file = json.dumps({'type': 'service_account', 'client_email': 'e2e@test.iam.gserviceaccount.com', 'private_key': key})
    check('the Google key can be saved', api(page, 'PUT', 'analytics', {'file': file})[0] == 200)
    page.goto(f'{BASE}/admin/apps-sites', wait_until='networkidle')
    cell = lambda name: page.locator('tr', has=page.get_by_role('link', name=name, exact=True)).locator('td').nth(1)
    for name, n in (('Crush Call', '2'), ('Crush Call Partner', '1'), ('Shillong Teer Ultra', '4'), ('SparkBeta Tech', '3')):
        expect(cell(name)).to_have_text(n)
    check('Live now shows what each app server and Google say', True)
    check('websites are asked for the last 5 minutes, apps are not asked at Google', GOOGLE['asked'] and all(r == [{'startMinutesAgo': 4, 'endMinutesAgo': 0}] and '570911264' not in p and '551456601' not in p for p, r in GOOGLE['asked']))
    page.evaluate('() => { window.stayed = true; }')
    APPS[5100] = {'users': 3, 'partners': 0}
    started = time.time()
    expect(cell('Crush Call')).to_have_text('3', timeout=16000)
    expect(cell('Crush Call Partner')).to_have_text('0')
    check(f'opening and closing an app shows by itself in {time.time() - started:.0f} seconds', page.evaluate('window.stayed'))
    APPS[5100] = None
    expect(cell('Crush Call')).to_have_text('—', timeout=16000)
    check('when the app server does not answer there is no number, never an old one', cell('Shillong Teer Ultra').inner_text() == '4')
    APPS[5100] = {'users': 5, 'partners': 0}
    page.goto(f'{BASE}/admin/apps-sites/crushcall', wait_until='networkidle')
    tile = page.locator('.kpi, .stat', has_text='Live now').first
    page.wait_for_timeout(4500)
    page.reload(wait_until='networkidle')
    expect(tile).to_contain_text('5')
    tile.get_by_role('button').click()
    expect(page.get_by_text('with the app open at this moment').last).to_be_visible()
    page.goto(f'{BASE}/admin', wait_until='networkidle')
    expect(page.locator('.kpi', has_text='Crush Call').first).to_contain_text('5 live')
    check('the app screen and the dashboard show the same number', True)
    for s in servers:
        s.shutdown()
        s.server_close()


def main():
    with socket.socket() as probe:
        if probe.connect_ex(('127.0.0.1', PORT)) == 0:
            raise SystemExit(f'Port {PORT} is in use. Stop that server first.')
    subprocess.run(['node', 'scripts/seed.mjs', '--reset'], cwd=ROOT, env=ENV, check=True, stdout=subprocess.DEVNULL)
    log = open(Path(tempfile.gettempdir()) / 'admin-e2e-server.log', 'w')
    server = subprocess.Popen(shlex.split(os.environ.get('E2E_SERVER', f'node node_modules/next/dist/bin/next dev -p {PORT}')), cwd=ROOT, env=ENV, stdout=log, stderr=log)
    try:
        for _ in range(60):
            try:
                urllib.request.urlopen(f'{BASE}/admin/login')
                break
            except OSError:
                time.sleep(1)
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_context(viewport={'width': 1440, 'height': 900}).new_page()
            page.set_default_timeout(15000)
            setup_and_login(page)
            outside(browser)
            edit_homepage(page)
            page_rules(page)
            blog(page, media(page))
            lists(page)
            lead = redirects_and_leads(page)
            settings_and_marketing(page)
            ai_site(page)
            roles(page, browser, lead)
            careers(page, browser)
            alerts(page, browser)
            visitors(page, browser)
            live(page)
            live_now(page)
            screens(page)
            browser.close()
        print(f'\n{len(done)} checks passed')
    finally:
        server.terminate()
        server.wait(10)
        mongo('d.dropDatabase()')


if __name__ == '__main__':
    main()
