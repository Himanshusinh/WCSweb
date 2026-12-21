import type { Metadata } from 'next';
import Services from '@/components/sections/Services';
import Process from '@/components/sections/Process';
import CtaBand from '@/components/CtaBand';
import { SERVICES, SITE, jsonLd, pageOpenGraph } from '@/lib/site';
import SiteRuntime from '@/components/SiteRuntime';

const description = 'Projection mapping, VFX, virtual reality, 3D animation, Gen AI film, architecture visualization and immersive rooms, each shown live in 3D.';

export const metadata: Metadata = {
  title: 'Services',
  description,
  alternates: { canonical: '/services' },
  openGraph: pageOpenGraph('/services', `Services · ${SITE.name}`, description),
};

// one Service entry per discipline, offered by the studio
const services = {
  '@context': 'https://schema.org',
  '@graph': SERVICES.map((s) => ({
    '@type': 'Service',
    '@id': `${SITE.url}/services#${s.id}`,
    name: s.name,
    description: s.description,
    url: `${SITE.url}/services#${s.id}`,
    provider: { '@type': 'Organization', name: SITE.name, url: SITE.url },
    areaServed: ['IN', 'US'],
  })),
};

export default function ServicesPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(services)} />
      <Services page />
      <Process />
      <CtaBand
        title={<>Have a brief?<br /><em>Let&apos;s talk.</em></>}
        text="Send us the venue, the date and what you want people to feel. We'll come back with a format, a timeline and a budget."
        cta="Start a project"
        href="/contact"
      />
      <SiteRuntime />
    </>
  );
}
