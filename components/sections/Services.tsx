import Link from 'next/link';
import Rail from '@/components/Rail';
import { SERVICES } from '@/lib/site';
import ServiceBlocks from './ServiceBlocks';

// The services section. On /services it opens the page (h1, breadcrumb, jump links);
// on the home page it sits below the overview.
export default function Services({ page = false }: { page?: boolean }) {
  const Title = page ? 'h1' : 'h2';
  return (
    <>
      <section className={page ? 'services page-first' : 'services'} id="services">
        <header className="section-head">
          {page && <p className="crumb"><Link href="/">Home</Link><span aria-hidden="true">/</span>Services</p>}
          <p className="eyebrow">What we do</p>
          <Title className="section-title" data-split="">Seven ways<br />we bend <em>reality.</em></Title>
          <p className="section-lede">Every visual below is rendered live in your browser. Move, hover and drag. Our work is meant to be touched.</p>
        </header>
        {page && (
          <nav className="svc-index" aria-label="Jump to a service">
            {SERVICES.map((s, i) => (
              <a key={s.id} href={`#${s.id}`} data-cursor="hover"><i>{String(i + 1).padStart(2, '0')}</i>{s.short}</a>
            ))}
          </nav>
        )}
        <ServiceBlocks />
      </section>
      <Rail />
    </>
  );
}
