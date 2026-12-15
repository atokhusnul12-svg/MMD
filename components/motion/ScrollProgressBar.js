'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * ScrollProgressBar (Ultra-Lightweight Passive Scroll + GPU transform)
 * Garis indikator progres baca tipis (2.5px) di tepi paling atas layar
 * tanpa membebani GSAP ScrollTrigger.refresh() saat berpindah halaman.
 */
export default function ScrollProgressBar() {
  const barRef = useRef(null);
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined' || !barRef.current) return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      barRef.current.style.transform = 'scaleX(0)';
      return undefined;
    }

    let rafId = null;

    const updateProgress = () => {
      rafId = null;
      if (!barRef.current) return;
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      barRef.current.style.transform = `scaleX(${ratio})`;
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2.5px] z-[60] pointer-events-none no-print bg-transparent"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-gradient-to-r from-[#246D67] via-[#157A46] to-[#C6A66B] will-change-transform"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  );
}
