# WildChild Studios website

Multi-page site with live, interactive 3D for each service (Three.js + GSAP + Lenis, built with Vite).

| page | what's on it |
|---|---|
| `index.html` (Home) | particle hero cycling the seven services, at-a-glance cards, all seven live service blocks, links to every page, clients |
| `services.html` | all seven services with their live 3D stages, a jump-to index, the process |
| `work.html` | filterable project list with a live 3D preview on hover, clients |
| `studio.html` | about, why WildChild, numbers, equipment rental |
| `contact.html` | project form and FAQ |

The pages share one script (`src/main.js`), which checks what's on each page. The nav and footer are
repeated in each HTML file: change them in all five. Pages are listed in `vite.config.js`.

```bash
npm install
npm run dev      # http://localhost:5173 (or the port Vite prints)
npm run build    # static output in dist/ — upload anywhere (Netlify, Vercel, cPanel…)
```

## How it works
- One shared WebGL canvas (`#gl`) is fixed behind the page. Every element with `data-scene="…"`
  gets its own Three.js scene, rendered into that element's rectangle via scissor tests
  (`src/main.js`). Only on-screen scenes render.
- Scenes live in `src/scenes/`:
  | file | section | interaction |
  |---|---|---|
  | `heroParticles.js` | Hero | 20k-particle sculpture that morphs through the seven disciplines; click sends a shockwave, auto-cycles when idle |
  | `projection.js` | Projection Mapping | 4 looping shows on a facade; cursor paints light |
  | `vfx.js` | VFX | GPU fire tornado + embers; cursor steers the wind |
  | `vr.js` | Virtual Reality | a person in a headset; a live window shows what they see, turning with their head (follows the cursor) |
  | `model3d.js` | 3D Animation | a character on a turntable; the scanner turns its wireframe into the final render |
  | `genai.js` | Gen AI Film | film reel of frames "denoising" from static |
  | `arch.js` | Architecture Viz | drag to orbit; Render / Blueprint / Explode / Night |
  | `room.js` | Immersive Room | walls ripple where the cursor touches |

The human figure used by VR and 3D is built in code in `src/lib/human.js` (no model files).

## Page links
- A service CTA opens `contact.html?service=…` with that service preselected.
- "Related work" opens `work.html?filter=…` with that filter applied.
- Links like `services.html#vr` scroll straight to that service.
- The loading counter plays once per visit; later pages fade in.

## Hero service showcase
The hero cycles through all seven services (`SLIDES` in `src/main.js`). Each step morphs the
particle sculpture and swaps the left-hand title, description, counter and CTA link to match.
Hovering a service card at the bottom jumps straight to it; clicking opens it on the Services page. Long words auto-shrink to fit.

## Informative sections
At a glance (overview cards with "Best for"), Why WildChild (in Studio), and FAQ (one answer
open at a time). FAQ answers are drafts: confirm them with the studio before launch.

## Service blocks
Each service has: spec tiles, detail tabs (What you get / Where it's used / Tools & tech),
a CTA that opens the contact page with the service preselected, a "Related work" link that opens
the filtered work list, and a mode bar on its 3D stage (scene `setMode()`):
Projection (Auto/Grid/Ripple/Fire/Mosaic) · VFX (Fire/Smoke/Water/Magic) · VR (Synthwave/Galaxy/Museum) ·
3D (Scan/Wireframe/Clay/Final) · Gen AI (Cinematic/Anime/Noir/Neon) · Arch (Render/Blueprint/Explode/Night) ·
Room (Aurora/Ocean/Galaxy/Grid).

## Other interactions
- Hero discipline selector: hover (desktop) or tap (touch) to reshape the sculpture; click/second tap opens the service on the Services page.
- Selected Work: filter chips + a live 3D preview card that follows the cursor (builds each service scene the first time it's shown).
- Services index rail (desktop), magnetic buttons, hint pills on each 3D stage.
- Opt-in ambient sound (synthesised with WebAudio, off by default) with hover/click cues.

## To swap in before launch
- **Logo**: the header uses a placeholder "W" mark + wordmark (every page's HTML, `public/favicon.svg`).
- **Client list, stats, addresses** came from the current wildchildstudios.com — confirm they're current.
- **Contact form** opens the visitor's mail client (mailto). Hook it to Formspree/Netlify Forms/your backend for real submissions.
- **Showreel/portfolio**: add real project videos/images when available.
# WCSweb
