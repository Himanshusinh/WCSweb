import type { Metadata } from 'next';
import Contact from '@/components/sections/Contact';
import Faq from '@/components/sections/Faq';
import { FAQ } from '@/lib/faq';
import { SITE, jsonLd, pageOpenGraph } from '@/lib/site';
import SiteRuntime from '@/components/SiteRuntime';

const description = 'Start a project with WildChild Studios: tell us about your show, venue and date. Answers to common questions included.';

export const metadata: Metadata = {
  title: 'Contact',
  description,
  alternates: { canonical: '/contact' },
  openGraph: pageOpenGraph('/contact', `Contact · ${SITE.name}`, description),
};

const faqPage = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
};

export default function ContactPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqPage)} />
      <Contact />
      <Faq />
      <SiteRuntime />
    </>
  );
}
