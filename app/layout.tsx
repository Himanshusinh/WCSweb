import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Manrope, Unbounded } from 'next/font/google';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { SERVICES, SITE, jsonLd } from '@/lib/site';
import './globals.css';

const display = Unbounded({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const body = Manrope({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name}: Projection Mapping, VFX, VR, 3D & Gen AI Film`,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: [
    'projection mapping', 'VFX studio', 'virtual reality', 'VR experiences', '3D animation', 'Gen AI film',
    'architectural visualization', 'immersive room', 'experiential design', 'Ahmedabad', 'India',
  ],
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: SITE.name,
    locale: 'en_IN',
    url: '/',
    title: `${SITE.name}: immersive media studio`,
    description: SITE.description,
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: '#08080a',
  colorScheme: 'dark',
};

// Organization data for search engines (one copy, on every page)
const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/icon.png`,
  email: SITE.email,
  telephone: SITE.phone,
  slogan: SITE.tagline,
  description: SITE.description,
  address: [
    { '@type': 'PostalAddress', addressLocality: 'Ahmedabad', addressRegion: 'Gujarat', addressCountry: 'IN' },
    { '@type': 'PostalAddress', addressRegion: 'Illinois', addressCountry: 'US' },
  ],
  knowsAbout: SERVICES.map((s) => s.name),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="is-loading">
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(organization)} />

        <div className="loader" id="loader">
          <div className="loader__mark">
            {/* eslint-disable-next-line @next/next/no-img-element -- shown before hydration, needs no optimisation */}
            <img className="loader__logo" src="/brand/wcs-logo-horizontal.webp" width={420} height={90} alt="WildChild Studios" />
            <span className="loader__count" id="loaderCount">000</span>
          </div>
          <div className="loader__bar"><span id="loaderBar"></span></div>
        </div>

        {/* single shared WebGL canvas: every 3D view on the page is drawn into this */}
        <canvas id="gl" aria-hidden="true"></canvas>
        <div className="cursor" id="cursor"></div>

        <Nav />
        <main id="top">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
