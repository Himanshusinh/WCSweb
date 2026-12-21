import type { Metadata } from 'next';
import Work from '@/components/sections/Work';
import WorkPreview from '@/components/sections/WorkPreview';
import Clients from '@/components/sections/Clients';
import CtaBand from '@/components/CtaBand';
import { SITE, pageOpenGraph } from '@/lib/site';
import SiteRuntime from '@/components/SiteRuntime';

const description = 'Selected projection-mapping shows, exhibitions, interactive installations and lab projects by WildChild Studios.';

export const metadata: Metadata = {
  title: 'Work',
  description,
  alternates: { canonical: '/work' },
  openGraph: pageOpenGraph('/work', `Work · ${SITE.name}`, description),
};

export default function WorkPage() {
  return (
    <>
      <Work />
      <Clients />
      <CtaBand
        title={<>Your project,<br /><em>next on the list.</em></>}
        text="From one launch film to a full pavilion, we plan, build and run it end to end."
        cta="Start a project"
        href="/contact"
      />
      <WorkPreview />
      <SiteRuntime />
    </>
  );
}
