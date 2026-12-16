import { getPage, getServices, getSettings } from '@/lib/content';
import { A, Chevron, IconBox } from './ui';
import { fullAddress, telHref } from './contact';

const Logo = ({ width, eager }: { width: number; eager?: boolean }) => <img src="/img/logo.svg" alt="SparkBeta Tech" width={width} height={Math.round((width * 155) / 568)} loading={eager ? 'eager' : 'lazy'} />;

export async function Header() {
  const [s, services] = await Promise.all([getSettings(), getServices()]);
  return (
    <header className="top"><a className="skip" href="#main">Skip to the content</a><div className="bar">
      <a href="/" aria-label={`${s.brand.name}, home`} className="lg"><Logo width={178} eager /></a>
      <nav className="nv de" aria-label="Main">
        <div className="dd"><a href="/services" aria-haspopup="true">Services<Chevron /></a><div><div>{services.map((x) => <a key={x.slug} href={x.path}><IconBox icon={x.icon} t={x.tone} size={40} glyph={21} />{x.name}</a>)}</div></div></div>
        {s.nav.map((l) => <A key={l.href} href={l.href}>{l.label}</A>)}
      </nav>
      {s.navButton?.label && <A className="b b1 bs de" href={s.navButton.href}>{s.navButton.label}</A>}
      <details className="mo mn"><summary className="b b1 bs">Menu</summary><div>
        <a href="/">Home</a>{services.map((x) => <a key={x.slug} className="sb" href={x.path}>{x.name}</a>)}
        {s.nav.map((l) => <A key={l.href} href={l.href}>{l.label}</A>)}<a href="/contact">Contact</a>
      </div></details>
    </div></header>
  );
}

export async function Footer() {
  const [s, services, ...legal] = await Promise.all([getSettings(), getServices(), getPage('/privacy-policy'), getPage('/terms')]);
  const c = s.contact;
  return (
    <footer className="foot"><div className="w"><div className="fg">
      <div><span style={{ display: 'block', width: 190 }}><Logo width={190} /></span><p className="m" style={{ marginTop: 16, maxWidth: 250 }}>{s.brand.footerText}</p></div>
      <div><p className="ft">Services</p>{services.map((x) => <a key={x.slug} href={x.path}>{x.name}</a>)}</div>
      {s.footer.map((col) => <div key={col.title}><p className="ft">{col.title}</p>{col.links.map((l) => <A key={l.href} href={l.href}>{l.label}</A>)}</div>)}
      <div><p className="ft">Contact</p><a href={telHref(c.phone)}>{c.phone}</a><a href={`mailto:${c.email}`}>{c.email}</a><p className="m" style={{ marginTop: 8, maxWidth: 230 }}>{fullAddress(c)}</p>
        {s.social.filter((l) => l.href).map((l) => <A key={l.href} href={l.href}>{l.label}</A>)}</div>
    </div><div className="fb m"><span>© {new Date().getFullYear()} {s.brand.legalName}. All rights reserved.</span><span className="lgl">{legal.map((p) => p && <a key={p.path} href={p.path}>{p.name}</a>)}</span>{c.footerHours && <span>{c.footerHours}</span>}</div></div></footer>
  );
}

