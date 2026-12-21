import { SERVICES } from '@/lib/site';

// Fixed index of the seven services (desktop), highlighted while scrolling the service blocks.
export default function Rail() {
  return (
    <nav className="rail" id="rail" aria-label="Services index">
      {SERVICES.map((s, i) => (
        <a key={s.id} href={`#${s.id}`} data-label={s.short}>{String(i + 1).padStart(2, '0')}</a>
      ))}
    </nav>
  );
}
