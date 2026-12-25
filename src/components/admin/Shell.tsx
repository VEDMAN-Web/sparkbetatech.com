'use client';
import { Fragment, createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LISTS } from '@/lib/admin/list-defs';
import { PLACES } from '@/lib/admin/places';
import { call } from './api';
import { FeedbackProvider } from './Feedback';
import { Help } from './Help';
import { Icon } from './Icon';
import { useTidy } from './tidy';
import { useLive, useMoves } from './useLive';

type Item = { href: string; label: string; icon: string; sub?: { href: string; label: string; group?: string; dot?: string }[]; owner?: boolean; hiring?: boolean };
const CONTENT = Object.entries(LISTS).filter(([, l]) => !l.careers).map(([key, l]) => ({ href: `/admin/content/${key}`, label: l.label }));
const places = (kind: 'app' | 'site', group: string) => PLACES.filter((p) => p.kind === kind).map((p, i) => ({ href: `/admin/apps-sites/${p.key}`, label: p.name.replace(/ website$/, ''), dot: p.colour, group: i ? undefined : group }));
const APPS_SITES = [{ href: '/admin/apps-sites', label: 'Overview' }, ...places('app', 'Apps'), ...places('site', 'Websites')];
const MENU: Item[] = [
  { href: '/admin', label: 'Dashboard', icon: 'home' },
  { href: '/admin/apps-sites', label: 'Apps & Sites', icon: 'chart', sub: APPS_SITES },
  { href: '/admin/pages', label: 'Pages', icon: 'pages' },
  { href: '/admin/blog', label: 'Blog', icon: 'pen' },
  { href: '/admin/content', label: 'Content', icon: 'box', sub: CONTENT },
  { href: '/admin/ai-site', label: 'AI site', icon: 'desktop' },
  { href: '/admin/media', label: 'Media', icon: 'image' },
  { href: '/admin/enquiries', label: 'Enquiries', icon: 'mail' },
  { href: '/admin/careers', label: 'Careers', icon: 'id', hiring: true, sub: [{ href: '/admin/careers/applications', label: 'Applications' }, { href: '/admin/careers/vacancies', label: 'Vacancies' }] },
  { href: '/admin/seo', label: 'SEO', icon: 'find' },
  { href: '/admin/marketing', label: 'Marketing', icon: 'up' },
  { href: '/admin/settings', label: 'Settings', icon: 'sliders' },
  { href: '/admin/team', label: 'Team', icon: 'team', owner: true }
];

// Screens that only show what came in. They load again by themselves; screens where people write are left alone.
const LIVE = /^\/admin(\/(visitors|enquiries|careers\/applications|seo\/not-found))?$/;

const OpenMenu = createContext(() => {});

type Props = { user: { name: string; role: string }; news: Record<string, number>; siteUrl: string; startMini: boolean; children: ReactNode };

export function Shell({ user, news: start, siteUrl, startMini, children }: Props) {
  const path = usePathname();
  const router = useRouter();
  const [news, setNews] = useState(start);
  const [mini, setMini] = useState(startMini);
  const [open, setOpen] = useState(false);
  useTidy();
  useMoves();
  useEffect(() => { setNews(start); }, [start]);
  // The small question goes first: without internet the screen then stays as it is.
  useLive(() => { call('GET', 'news').then((n) => { setNews(n); if (LIVE.test(location.pathname)) router.refresh(); }, () => {}); });
  useEffect(() => {
    setOpen(false);
    document.querySelector('.tabs [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [open]);

  const resize = () => {
    document.cookie = `admin_menu=${mini ? '' : 'mini'}; path=/admin; max-age=31536000; samesite=lax`;
    setMini(!mini);
  };
  const logout = async () => { await call('POST', 'logout').catch(() => {}); location.href = '/admin/login'; };
  const active = (href: string) => (href === '/admin' ? path === href : path === href || path.startsWith(`${href}/`));

  return (
    <FeedbackProvider>
      <div className={`shell ${mini ? 'mini' : ''} ${open ? 'open' : ''}`}>
        <aside className="menu" id="menu">
          <div className="menu-head">
            <Link prefetch={false} href="/admin" aria-label="Dashboard"><img src="/admin/logo.svg" alt="SparkBeta Tech" width={125} height={34} /></Link>
            <button type="button" className="icon-btn" aria-label={mini ? 'Make the menu wide' : 'Make the menu small'} title={mini ? 'Make the menu wide' : 'Make the menu small'} onClick={() => (open ? setOpen(false) : resize())}><Icon name={open ? 'close' : 'side'} /></button>
          </div>
          <nav aria-label="Main menu">
            {MENU.filter((m) => user.role === 'owner' || (user.role === 'hr' ? m.hiring : !m.owner && !m.hiring)).map((m) => (
              <div key={m.href}>
                <Link prefetch={false} href={m.sub ? m.sub[0].href : m.href} className="menu-item" title={mini ? m.label : undefined} aria-label={m.label} aria-current={active(m.href) && (!m.sub || mini) ? 'page' : undefined}>
                  <Icon name={m.icon} /><span>{m.label}</span>
                  {news[m.label] > 0 && <span className="badge" aria-label={`${news[m.label]} new`}>{news[m.label]}</span>}
                </Link>
                {m.sub && active(m.href) && (
                  <div className="menu-sub">{m.sub.map((s) => <Fragment key={s.href}>{s.group && <p className="menu-group">{s.group}</p>}<Link prefetch={false} href={s.href} className="menu-item" aria-current={(s.href === m.href ? path === s.href : active(s.href)) ? 'page' : undefined}>{s.dot && <i className="dot" style={{ background: s.dot }} />}<span>{s.label}</span></Link></Fragment>)}</div>
                )}
              </div>
            ))}
          </nav>
          <div className="menu-foot">
            <a className="menu-item" href={siteUrl} target="_blank" rel="noreferrer" title="Open the website" aria-label="Open the website"><Icon name="out" /><span>Open the website</span></a>
            <Link prefetch={false} className="menu-item" href="/admin/account" title="My login" aria-label="My login" aria-current={active('/admin/account') ? 'page' : undefined}><Icon name="lock" /><span className="cut">{user.name}</span></Link>
            <button type="button" className="menu-item" onClick={logout} title="Log out" aria-label="Log out"><Icon name="exit" /><span>Log out</span></button>
          </div>
        </aside>
        <button type="button" className="menu-cover" aria-label="Close the menu" onClick={() => setOpen(false)} />
        <div className="screen"><OpenMenu value={() => setOpen(true)}>{children}</OpenMenu></div>
      </div>
    </FeedbackProvider>
  );
}

type TopProps = { title: string; help?: string; back?: { href: string; label: string }; badge?: ReactNode; many?: boolean; children?: ReactNode };

/** The bar on top of each screen: where you are on the left, buttons such as Save on the right. */
export function Top({ title, help, back, badge, many, children }: TopProps) {
  const open = useContext(OpenMenu);
  const live = LIVE.test(usePathname());
  return (
    <header className="top">
      <div className="top-title">
        <button type="button" className="icon-btn lg open-menu" aria-label="Open the menu" onClick={open}><Icon name="menu" /></button>
        {back && <Link prefetch={false} href={back.href} className="icon-btn" aria-label={back.label} title={back.label}><Icon name="back" /></Link>}
        <h1 className="cut">{title}</h1>
        <Help text={help} />
        {live && <span className="muted small row" style={{ gap: 6 }} title="Updates by itself every 30 seconds"><i className="dot live" />Live</span>}
        {badge}
      </div>
      {children && <div className={many ? 'top-actions many' : 'top-actions'}>{children}</div>}
    </header>
  );
}
