'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PAGES } from '@/lib/site';

export default function Nav() {
  const path = usePathname();
  return (
    <header className="nav" id="nav">
      <Link href="/" className="logo" aria-label="WildChild Studios home">
        <svg className="logo__mark" viewBox="0 0 40 40" aria-hidden="true">
          <defs>
            <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ff5a1f" />
              <stop offset="0.5" stopColor="#d92ebf" />
              <stop offset="1" stopColor="#3be8ff" />
            </linearGradient>
          </defs>
          <path d="M4 8 L12 32 L20 14 L28 32 L36 8" fill="none" stroke="url(#lg)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <span className="logo__text">WildChild<em>Studios</em></span>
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
