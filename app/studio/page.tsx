import type { Metadata } from 'next';
import Studio from '@/components/sections/Studio';
import Clients from '@/components/sections/Clients';
import CtaBand from '@/components/CtaBand';
import { SITE, pageOpenGraph } from '@/lib/site';
import SiteRuntime from '@/components/SiteRuntime';

const description = 'An immersive media studio from Ahmedabad, India, with an office in Illinois, USA: who we are, why clients choose us and our equipment rental.';

export const metadata: Metadata = {
  title: 'Studio',
  description,
  alternates: { canonical: '/studio' },
  openGraph: pageOpenGraph('/studio', `Studio · ${SITE.name}`, description),
};

export default function StudioPage() {
  return (
    <>
      <Studio />
      <Clients />
      <CtaBand
        title={<>See what we<br /><em>can build.</em></>}
        text="Every discipline is shown live in 3D on our services page."
        cta="Explore services"
        href="/services"
      />
      <SiteRuntime />
    </>
  );
}
