import type { CSSProperties, ReactNode } from 'react';
import NextImage from 'next/image';
import { ICONS } from '@/cms/icons';
import { TONES, tone, type Link } from '@/cms/fields';
import { SCENES } from './scenes';

const stroke = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function Svg({ d, size = 20, width = 1.9 }: { d: string; size?: number; width?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" {...stroke} strokeWidth={width} style={{ flex: 'none' }} dangerouslySetInnerHTML={{ __html: d }} />;
}
const ARROW = '<path d="M4 12h15M13 6l6 6-6 6"/>';
export const Arrow = ({ size = 18 }: { size?: number }) => <Svg d={ARROW} size={size} width={2} />;
export const ArrowBack = ({ size = 22 }: { size?: number }) => <Svg d='<path d="M20 12H5M11 6l-6 6 6 6"/>' size={size} width={2} />;
export const ArrowOut = () => <Svg d='<path d="M7 17L17 7M8.5 7H17v8.5"/>' size={18} width={2} />;
export const Chevron = () => <Svg d='<path d="M5 9l7 7 7-7"/>' size={13} width={2.6} />;

/** The icon square used in lists, cards and menus. */
export function IconBox({ icon, t, size = 46, glyph = 22, white }: { icon: string; t: number; size?: number; glyph?: number; white?: boolean }) {
  return <span className="ic9" style={{ width: size, height: size, background: white ? '#fff' : tone(t).bg, color: tone(t).ink }}><Svg d={ICONS[icon] ?? ICONS.check} size={glyph} width={1.8} /></span>;
}

export function Tick({ t, size = 26, cross }: { t: number; size?: number; cross?: boolean }) {
  return <i className="tk7" style={{ width: size, height: size, background: tone(t).bg, color: tone(t).ink }}><Svg d={cross ? '<path d="M7 7l10 10M17 7L7 17"/>' : ICONS.check} size={Math.round(size * 0.64)} width={cross ? 3 : 3.2} /></i>;
}

export const soft = (t: number): CSSProperties => ({ background: `linear-gradient(160deg,${tone(t).soft},${tone(t).bg})` });
export const deep = (t: number): CSSProperties => ({ background: `linear-gradient(140deg,${tone(t).deep},${TONES[(t + 1) % 6].deep})` });

export const isOut = (href: string) => /^https?:/.test(href);
export function A({ href, children, ...rest }: { href: string; children: ReactNode; className?: string; style?: CSSProperties; 'aria-label'?: string; draggable?: boolean }) {
  return <a href={href} {...(isOut(href) ? { rel: 'noopener' } : {})} {...rest}>{children}</a>;
}

/** A button from the CMS. Nothing is drawn when the label or address is empty. */
export function Btn({ link, kind = 'b1', small, arrow }: { link?: Link; kind?: 'b1' | 'b2'; small?: boolean; arrow?: boolean }) {
  if (!link?.label || !link.href) return null;
  return <A className={`b ${kind}${small ? ' bs' : ''}`} href={link.href}>{link.label}{isOut(link.href) ? <ArrowOut /> : arrow && <Arrow />}</A>;
}

export function Head({ title, lead, children }: { title?: string; lead?: string; children?: ReactNode }) {
  if (!title && !children) return null;
  return <div className="hd"><div>{title && <h2 className="h2">{title}</h2>}{lead && <p className="lead">{lead}</p>}</div>{children}</div>;
}

/** A normal section, or one with the soft colour behind it. */
export function Wrap({ wash, id, children }: { wash?: boolean; id?: string; children: ReactNode }) {
  return <section className={wash ? 'wash' : 'sec'} id={id || undefined}><div className="w">{children}</div></section>;
}

export function Scene({ name, className, label, style, as: Tag = 'div' }: { name: string; className?: string; label?: string; style?: CSSProperties; as?: 'div' | 'span' }) {
  const html = SCENES[name];
  if (!html) return null;
  return <Tag className={className} style={style} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Pictures: right size, right format, loaded when needed. */
export function Img({ src, alt = '', w, h, sizes, eager, style }: { src: string; alt?: string; w: number; h: number; sizes?: string; eager?: boolean; style?: CSSProperties }) {
  if (!src) return null;
  if (src.endsWith('.svg')) return <img src={src} alt={alt} width={w} height={h} style={style} decoding="async" loading={eager ? 'eager' : 'lazy'} />;
  return <NextImage src={src} alt={alt} width={w} height={h} sizes={sizes} style={style} loading={eager ? 'eager' : 'lazy'} quality={75} />;
}
