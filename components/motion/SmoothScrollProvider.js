'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * SmoothScrollProvider (Optimized Opsi B — Snappy, Zero Layout Thrashing)
 * - Lenis aktif khusus pointer presisi (desktop mouse/trackpad) dengan `lerp: 0.2`
 *   yang sangat responsif dan tidak terasa tertinggal; perangkat sentuh (HP/tablet)
 *   menggunakan gulir native 60-120Hz tanpa hijacking.
 * - `prevent()` memakai cek selektor CSS O(1) — NOL `getComputedStyle` & NOL reflow
 *   pada setiap putaran roda mouse.
 * - Tidak memakai ResizeObserver(document.body) atau MutationObserver subtree
 *   sehingga mengetik di pencarian / mengganti filter selalu instan 60fps.
 * - Konten tidak pernah disembunyikan pada opacity: 0 saat pindah halaman.
 */
export default function SmoothScrollProvider({ children }) {
  const pathname = usePathname();
  const lenisRef = useRef(null);

  // 1. Inisialisasi Lenis ringan sekali seumur aplikasi (khusus desktop / fine pointer)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarseTouch = window.matchMedia('(pointer: coarse)').matches;
    if (prefersReduced || isCoarseTouch) {
      return undefined;
    }

    const lenis = new Lenis({
      lerp: 0.2,
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 1.05,
      autoRaf: false,
      prevent: (node) => {
        if (!node || typeof node.closest !== 'function') return false;
        return Boolean(
          node.closest(
            '[data-lenis-prevent], .overflow-y-auto, .overflow-auto, textarea, select, [role="dialog"]'
          )
        );
      },
    });

    lenisRef.current = lenis;
    window.__mmdLenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const onTick = (time) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);

    const handleBeforePrint = () => {
      lenis.stop();
    };
    const handleAfterPrint = () => {
      lenis.start();
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      gsap.ticker.remove(onTick);
      lenis.off('scroll', ScrollTrigger.update);
      lenis.destroy();
      lenisRef.current = null;
      if (window.__mmdLenis === lenis) {
        delete window.__mmdLenis;
      }
    };
  }, []);

  // 2. Koreografi GSAP + ScrollTrigger ringan setiap pindah halaman (nol MutationObserver berat)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      return undefined;
    }

    // Reset gulir instan ke atas saat pindah halaman (kecuali anchor #hash)
    if (!window.location.hash) {
      window.scrollTo(0, 0);
      if (lenisRef.current) {
        lenisRef.current.scrollTo(0, { immediate: true, force: true });
      }
    }

    const boundNodes = new Set();
    const ctx = gsap.context(() => {});

    const bindUnboundElements = () => {
      let addedScrollTrigger = false;
      const vh = window.innerHeight || 800;

      ctx.add(() => {
        // A. Garis aksen hero
        document.querySelectorAll('[data-gsap="hero-line"]').forEach((line) => {
          if (boundNodes.has(line)) return;
          boundNodes.add(line);
          gsap.fromTo(
            line,
            { scaleX: 0, transformOrigin: 'left center' },
            {
              scaleX: 1,
              duration: 0.55,
              ease: 'power3.out',
              clearProps: 'transform',
            }
          );
        });

        // B. Reveal halus (elemen di viewport langsung tampil seketika, elemen bawah pakai ScrollTrigger)
        document.querySelectorAll('[data-gsap="reveal"]').forEach((el) => {
          if (boundNodes.has(el)) return;
          boundNodes.add(el);
          const delay = parseFloat(el.getAttribute('data-gsap-delay') || '0') || 0;
          const rect = el.getBoundingClientRect();

          if (rect.top < vh * 0.96) {
            gsap.fromTo(
              el,
              { y: 10, opacity: 0.55 },
              {
                y: 0,
                opacity: 1,
                duration: 0.34,
                delay,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
              }
            );
          } else {
            addedScrollTrigger = true;
            ScrollTrigger.create({
              trigger: el,
              start: 'top 95%',
              once: true,
              onEnter: () => {
                gsap.fromTo(
                  el,
                  { y: 16, opacity: 0.35 },
                  {
                    y: 0,
                    opacity: 1,
                    duration: 0.42,
                    ease: 'power3.out',
                    clearProps: 'transform,opacity',
                  }
                );
              },
            });
          }
        });

        // C. Stagger cascade halus untuk kumpulan kartu (HOME, dll.)
        document.querySelectorAll('[data-gsap="stagger-group"]').forEach((group) => {
          if (boundNodes.has(group)) return;
          const items = group.querySelectorAll('[data-gsap="stagger-item"]');
          if (!items || items.length === 0) return;
          boundNodes.add(group);
          const rect = group.getBoundingClientRect();

          if (rect.top < vh * 0.96) {
            gsap.fromTo(
              items,
              { y: 12, opacity: 0.5 },
              {
                y: 0,
                opacity: 1,
                duration: 0.38,
                stagger: 0.04,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
              }
            );
          } else {
            addedScrollTrigger = true;
            ScrollTrigger.create({
              trigger: group,
              start: 'top 94%',
              once: true,
              onEnter: () => {
                gsap.fromTo(
                  items,
                  { y: 16, opacity: 0.35 },
                  {
                    y: 0,
                    opacity: 1,
                    duration: 0.42,
                    stagger: 0.045,
                    ease: 'power3.out',
                    clearProps: 'transform,opacity',
                  }
                );
              },
            });
          }
        });

        // D. Parallax dekoratif lembut pada ornamen latar
        document.querySelectorAll('[data-gsap="parallax"]').forEach((el) => {
          if (boundNodes.has(el)) return;
          boundNodes.add(el);
          addedScrollTrigger = true;
          gsap.fromTo(
            el,
            { yPercent: -6 },
            {
              yPercent: 10,
              ease: 'none',
              scrollTrigger: {
                trigger: el.parentElement || el,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.4,
              },
            }
          );
        });
      });

      if (addedScrollTrigger) {
        ScrollTrigger.refresh();
      }
    };

    // Bind sekali pada frame berikutnya + satu cek ringan 280ms untuk konten Suspense yang baru masuk
    const rafId = window.requestAnimationFrame(bindUnboundElements);
    const lateTimer = window.setTimeout(bindUnboundElements, 280);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(lateTimer);
      ctx.revert();
    };
  }, [pathname]);

  return children;
}
