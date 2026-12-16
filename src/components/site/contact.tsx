import { getServices, getSettings } from '@/lib/content';
import { ICONS } from '@/cms/icons';
import type { Settings } from '@/cms/types';
import { Arrow, Svg } from './ui';

type Contact = Settings['contact'];
export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, '')}`;
export const fullAddress = ({ address: a }: Contact) => `${a.street}, ${a.city}, ${a.region} ${a.postcode}, ${a.country}`;

export async function ContactLinks({ full }: { full?: boolean }) {
  const { contact: c } = await getSettings();
  const row = (href: string, icon: string, text: string, small: string) => (
    <a href={href}><b><Svg d={ICONS[icon]} size={21} width={1.8} /></b>{full ? <span>{text}<span className="m sm" style={{ display: 'block', fontWeight: 400 }}>{small}</span></span> : text}</a>
  );
  return (
    <div className="ctc">
      {row(telHref(c.phone), 'tel', c.phone, c.hours.split('. ')[0])}
      {full && row(`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`, 'whatsapp', 'Message us on WhatsApp', c.phone)}
      {row(`mailto:${c.email}`, 'mail', c.email, 'For anything, at any time')}
    </div>
  );
}

/** Works without JavaScript too: the browser then posts it and lands on the contact page. */
export async function ContactForm({ button, full }: { button?: string; full?: boolean }) {
  const services = await getServices();
  const input = (label: string, name: string, type: string, autoComplete: string, required = false) => (
    <label className="fl">{label}<input className="in" type={type} name={name} autoComplete={autoComplete} maxLength={160} required={required} /></label>
  );
  return (
    <form className="form" aria-label="Contact form" action="/api/lead" method="post" data-lead>
      {full
        ? <><div className="f2">{input('Your name', 'name', 'text', 'name', true)}{input('Company', 'company', 'text', 'organization')}</div>
            <div className="f2">{input('Work email', 'email', 'email', 'email', true)}{input('Phone or WhatsApp', 'phone', 'tel', 'tel')}</div></>
        : <div className="f2">{input('Your name', 'name', 'text', 'name', true)}{input('Work email', 'email', 'email', 'email', true)}</div>}
      <label className="fl">What do you need help with?<select className="in" name="need">{services.map((s) => <option key={s.slug}>{s.name}</option>)}<option>Not sure yet</option></select></label>
      <label className="fl">Tell us a little about it<textarea className="in" name="message" rows={4} maxLength={4000} style={{ height: 'auto', paddingTop: 14, resize: 'vertical' }} /></label>
      <label className="hp" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <button className="b b1" type="submit" style={{ width: '100%' }}>{button || 'Send'}<Arrow /></button>
      <p className="say" role="status" />
      <p className="m sm nt">By sending this you agree to our <a href="/privacy-policy">Privacy Policy</a>.</p>
    </form>
  );
}
