// Site-wide facts used by metadata, the sitemap and structured data (JSON-LD).
// Change the URL here once the production domain is final.

export const SITE = {
  name: 'WildChild Studios',
  url: 'https://www.wildchildstudios.com',
  tagline: 'We merge Technology, Creativity, Content.',
  description:
    'WildChild Studios is an immersive media studio: projection mapping, VFX, virtual reality, 3D animation, generative AI film, interactive architectural visualization and immersive rooms. Ahmedabad, India and Illinois, USA.',
  phone: '+91 92274 28262',
  phoneHref: 'tel:+919227428262',
  email: 'info@wildchildstudios.com',
  locations: ['Ahmedabad, India', 'Illinois, USA'],
} as const;

export type Service = { id: string; name: string; short: string; description: string };

export const SERVICES: Service[] = [
  { id: 'projection-mapping', name: 'Projection Mapping', short: 'Projection Mapping', description: 'Large-format 3D projection mapping on facades, monuments, stages and sculptures, with content built to fit each surface.' },
  { id: 'vfx', name: 'Visual Effects (VFX)', short: 'VFX', description: 'Fire, water, crowds and set extensions, simulated and composited for films, ads and live shows.' },
  { id: 'vr', name: 'Virtual Reality', short: 'Virtual Reality', description: 'VR experiences, 360° films and AR for exhibitions, real estate, training and brand activations.' },
  { id: '3d', name: '3D Animation & Modelling', short: '3D Animation', description: 'Modelling, texturing, rigging, motion capture and rendering for products, characters and campaigns.' },
  { id: 'gen-ai-film', name: 'Gen AI Film', short: 'Gen AI Film', description: 'Human-directed generative AI films, from storyboard to final cut in days.' },
  { id: 'architecture', name: 'Interactive Architecture Visualization', short: 'Architecture Viz', description: 'Real-time walkthroughs and interactive masterplans for developers and governments.' },
  { id: 'immersive-room', name: 'Interactive Immersive Room', short: 'Immersive Room', description: '360° projection rooms that react to visitors, for museums, experience centres and malls.' },
];

export const PAGES = [
  { href: '/services', label: 'Services' },
  { href: '/work', label: 'Work' },
  { href: '/studio', label: 'Studio' },
  { href: '/contact', label: 'Contact' },
] as const;

/** Escape a JSON-LD payload for a <script> tag (see Next.js JSON-LD guide). */
/**
 * Open Graph fields for an inner page. A page that sets `openGraph` replaces the
 * layout's whole object in Next.js, so the shared parts (and the share image) are repeated here.
 */
export function pageOpenGraph(url: string, title: string, description: string) {
  return {
    type: 'website' as const,
    siteName: SITE.name,
    locale: 'en_IN',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: `${SITE.name}: immersive media studio` }],
    url,
    title,
    description,
  };
}

export function jsonLd(data: unknown) {
  return { __html: JSON.stringify(data).replace(/</g, '\\u003c') };
}
