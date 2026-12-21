import Image from 'next/image';
import Link from 'next/link';
import { SERVICES, SITE } from '@/lib/site';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer__big" aria-hidden="true"><Image src="/brand/wcs-logo-horizontal.webp" width={2000} height={430} alt="" sizes="100vw" /></div>
      <div className="footer__cols">
        <div>
          <p className="footer__label">Pages</p>
          <Link href="/">Home</Link>
          <Link href="/services">Services</Link>
          <Link href="/work">Work</Link>
          <Link href="/studio">Studio</Link>
          <Link href="/contact">Contact</Link>
        </div>
        <div>
          <p className="footer__label">Services</p>
          {SERVICES.map((s) => <Link key={s.id} href={`/services#${s.id}`}>{s.short}</Link>)}
        </div>
        <div>
          <p className="footer__label">Get in touch</p>
          <a href={SITE.phoneHref}>{SITE.phone}</a>
          <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          <span>{SITE.locations.join(' · ')}</span>
        </div>
      </div>
      <div className="footer__row">
        <span>{SITE.tagline}</span>
        <span>© <span id="year">2026</span> {SITE.name}</span>
        <a href="#top" data-cursor="hover">Back to top ↑</a>
      </div>
    </footer>
  );
}
