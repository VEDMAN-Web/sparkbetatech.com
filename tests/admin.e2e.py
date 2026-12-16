"""End-to-end check of the admin panel in a real browser.

Needs MongoDB (MONGODB_URI) and Python Playwright with Chromium. It uses its own
database and upload folder, starts its own server on port 3500 and stops it again.

    python3 tests/admin.e2e.py

To check a finished build instead, put its start command in E2E_SERVER:

    E2E_SERVER="node .next/standalone/server.js" python3 tests/admin.e2e.py
"""
import json, os, re, shlex, socket, subprocess, tempfile, time, urllib.request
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
       'SITE_URL': BASE, 'SETUP_TOKEN': 'e2e-setup-token', 'SESSION_SECRET': 'e2e-session-secret', 'UPLOAD_DIR': tempfile.mkdtemp(), 'META_ACCESS_TOKEN': '', 'CRON_SECRET': 'e2e-cron',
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
    calls = [('POST', 'pages'), ('PUT', 'pages/' + 'a' * 24), ('POST', 'users'), ('GET', 'leads/export'), ('GET', 'marketing'), ('GET', 'media'), ('PUT', 'settings'), ('GET', 'history?of=settings&ref=site'), ('POST', 'preview'), ('GET', 'links')]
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
    check('settings are saved and the rest stays', s['brand']['tagline'] == 'New tagline' and s['tracking']['ga4'] == 'G-TEST123' and s['seo']['titleSuffix'] == ' | SparkBeta Tech' and len(s['nav']) == 3)
    page.goto(f'{BASE}/admin/marketing', wait_until='networkidle')
    check('marketing without a key shows a plain message', page.get_by_text('Ad numbers are not connected yet').is_visible())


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


def screens(page):
    """Opens every screen on a computer and a phone: nothing may stick out, nothing may fail."""
    ids = {k: mongo(f"d.collection('{k}').findOne()")['_id'] for k in ('pages', 'posts')}
    paths = ['', '/pages', f"/pages/{ids['pages']}", '/blog', f"/blog/{ids['posts']}", '/media', '/enquiries', '/seo', '/seo/redirects', '/seo/not-found', '/marketing', '/settings', '/team', '/account',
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
            roles(page, browser, lead)
            screens(page)
            browser.close()
        print(f'\n{len(done)} checks passed')
    finally:
        server.terminate()
        server.wait(10)
        mongo('d.dropDatabase()')


if __name__ == '__main__':
    main()
