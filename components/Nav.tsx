'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PAGES } from '@/lib/site';

export default function Nav() {
  const path = usePathname();
  return (
    <header className="nav" id="nav">
      <Link href="/" className="logo" aria-label="WildChild Studios home">
        <Image className="logo__img" src="/brand/wcs-logo-nav.webp" width={447} height={96} alt="WildChild Studios" priority />
      </Link>
      <nav className="nav__links" aria-label="Primary">
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} aria-current={path === p.href ? 'page' : undefined}>{p.label}</Link>
        ))}
      </nav>
      <button className="sound" id="soundToggle" aria-pressed="false" data-cursor="hover">
        <span className="sound__bars"><i></i><i></i><i></i><i></i></span><span className="sound__label">Sound off</span>
      </button>
      <Link href="/contact" className="btn btn--pill magnetic" data-cursor="hover" aria-current={path === '/contact' ? 'page' : undefined}>
        Start a project <span aria-hidden="true">↗</span>
      </Link>
      <button className="nav__burger" id="burger" aria-label="Open menu"><span></span><span></span></button>
    </header>
  );
}
