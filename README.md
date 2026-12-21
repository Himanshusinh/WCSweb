# WildChild Studios website

Next.js (App Router) + TypeScript site for WildChild Studios, with live Three.js scenes for every service.

Every page is prerendered to static HTML. Search engines get the full text, headings, metadata and structured data without running JavaScript. The 3D, smooth scrolling and animations are added in the browser on top.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build (also type-checks)
npm start        # serve the production build
npm run lint
```

## Pages

| Route       | File                        | What's on it                                         |
|-------------|-----------------------------|------------------------------------------------------|
| `/`         | `app/page.tsx`              | Hero, overview, all 7 live service blocks, clients   |
| `/services` | `app/services/page.tsx`     | Service index, the 7 service blocks, process         |
| `/work`     | `app/work/page.tsx`         | Project list with filters (`?filter=mapping`) and live hover previews |
| `/studio`   | `app/studio/page.tsx`       | About, why WildChild                                 |
| `/contact`  | `app/contact/page.tsx`      | Enquiry form (`?service=Virtual%20Reality` preselects), FAQ |

The shared shell (loader, nav, footer, fonts, site-wide metadata) is in `app/layout.tsx`.

## SEO

- **Site details**: `lib/site.ts` → `SITE`. Set `url` to the live domain before deploying. Canonical links, the sitemap, robots and Open Graph URLs are all built from it.
- **Per-page title / description / canonical / Open Graph**: the `metadata` export at the top of each `app/**/page.tsx`.
- **Structured data (JSON-LD)**:
  - `Organization` in `app/layout.tsx`
  - one `Service` per discipline on `/services`
  - `FAQPage` on `/contact` (questions in `lib/faq.ts`)
- **`/sitemap.xml`**: `app/sitemap.ts`. **`/robots.txt`**: `app/robots.ts`.
- **Share image** (1200×630): `app/opengraph-image.tsx`. **Favicon**: `app/icon.svg`.
- Each page has a single `<h1>`. Service names are `<h2>`/`<h3>` headings in the HTML.

## Where things live

```
app/                 routes, layout, SEO files, globals.css (all styles)
components/          Nav, Footer, CtaBand, Rail, SiteRuntime
components/sections/ page sections (Hero, ServiceBlocks, Work, Contact, Faq, ...)
lib/site.ts          company details, service list, nav pages
lib/faq.ts           FAQ questions and answers
lib/runtime.ts       browser-side behaviour: WebGL views, scroll, reveals, hero cycle, filters, tabs, sound
scenes/*.ts          one Three.js scene per service (hero, projection, vfx, vr, model3d, genai, arch, room)
```

### How the 3D works

- There is one fixed `<canvas id="gl">`. Any element with `data-scene="vr"` (etc.) gets that scene drawn into its rectangle, using scissor/viewport.
- `components/SiteRuntime.tsx` is rendered at the end of every page. It starts `initPage()` from `lib/runtime.ts` after the page hydrates. When you leave the page, it cleans everything up: listeners, GSAP tweens and ScrollTriggers, timers and GPU memory.
- To add a scene:
  1. Create `scenes/foo.ts` exporting a function `(ctx, el) => { scene, camera, update, resize?, setMode? }`.
  2. Register it in `FACTORIES` in `lib/runtime.ts`.
  3. Put `<div data-scene="foo">` in a section.

## Content to confirm before launch

- FAQ answers in `lib/faq.ts` (drafts).
- Project list, years and clients in `components/sections/Work.tsx` and `Clients.tsx`.
- Phone, email and locations in `lib/site.ts`.
- The contact form opens the visitor's mail app (`mailto:`). Connect it to a form service or an API route if you want submissions stored.
