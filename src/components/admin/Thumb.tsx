import Image from 'next/image';
import { Icon } from './Icon';

/** A small version of a picture, made in the right size by the server. */
export function Thumb({ src, alt = '', className = 'thumb' }: { src?: string; alt?: string; className?: string }) {
  return (
    <span className={className}>
      {!src ? <Icon name="image" size={24} /> : src.startsWith('/') ? <Image src={src} alt={alt} width={210} height={160} unoptimized={src.endsWith('.svg')} /> : <img src={src} alt={alt} />}
    </span>
  );
}
