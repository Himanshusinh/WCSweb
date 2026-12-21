'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Starts the 3D views and interactions for the current page (lib/runtime.ts) and tears
// them down when the page is left. Each page renders it last, so it only starts once that
// page's server-rendered HTML has hydrated. Renders nothing itself.
export default function SiteRuntime() {
  const router = useRouter();

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    import('@/lib/runtime').then(({ initPage }) => {
      if (!cancelled) cleanup = initPage({ navigate: (href) => router.push(href) });
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [router]);

  return null;
}
