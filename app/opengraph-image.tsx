import { ImageResponse } from 'next/og';
import { SITE } from '@/lib/site';

// Share card for links on WhatsApp, LinkedIn, X etc. Inner pages inherit it.
export const alt = `${SITE.name}: immersive media studio`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: 72, background: 'radial-gradient(900px 600px at 85% 0%, rgba(255,255,255,0.14), transparent 60%), #08080a', color: '#f2f2f4',
        }}
      >
        <div style={{ display: 'flex', fontSize: 28, letterSpacing: 6, color: '#8d8c96' }}>WILDCHILD STUDIOS</div>
        <div style={{ display: 'flex', flexDirection: 'column', fontSize: 92, fontWeight: 700, lineHeight: 1, letterSpacing: -3 }}>
          <span>Seven ways we</span>
          <span style={{ color: '#c9cbd1' }}>bend reality.</span>
        </div>
        <div style={{ display: 'flex', fontSize: 28, color: '#b5b3ae' }}>
          Projection Mapping · VFX · VR · 3D · Gen AI Film · Architecture Viz · Immersive Rooms
        </div>
      </div>
    ),
    size
  );
}
