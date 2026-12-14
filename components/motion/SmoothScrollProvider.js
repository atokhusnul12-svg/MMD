'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * SmoothScrollProvider
 * Mengintegrasikan Lenis Smooth Scroll dengan GSAP + ScrollTrigger secara presisi:
 * - Sinkronisasi frame tunggal via gsap.ticker (lagSmoothing(0)).
 * - Otomatis menghormati container scroll internal (modal, panel scroll diagram, tabel overflow).
 * - Otomatis nonaktif saat prefers-reduced-motion: reduce atau saat mencetak (beforeprint).
 * - Menggerakkan animasi deklaratif ringan [data-gsap="reveal" | "stagger-group" | "hero-line" | "parallax"]
 *   termasuk konten yang baru masuk melalui React Suspense streaming (Next.js App Router).
 */
export default function SmoothScrollProvider({ children }) {
  const pathname = usePathname();
  const lenisRef = useRef(null);

  // 1. Inisialisasi Lenis + Sinkronisasi GSAP Ticker (sekali seumur aplikasi)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      return undefined;
    }

    const lenis = new Lenis({
      lerp: 0.085,
      duration: 1.15,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.35,
      autoRaf: false,
      prevent: (node) => {
        if (!node) return false;
        if (typeof node.closest === 'function' && node.closest('[data-lenis-prevent]')) {
          return true;
        }
        let el = node;
        while (el && el !== document.body && el !== document.documentElement) {
          if (el instanceof HTMLElement) {
            const style = window.getComputedStyle(el);
            const overflowY = style.overflowY;
            if (
              (overflowY === 'auto' || overflowY === 'scroll') &&
              el.scrollHeight > el.clientHeight + 2
            ) {
              return true;
            }
          }
          el = el.parentElement;
        }
        return false;
      },
    });

    lenisRef.current = lenis;
    window.__mmdLenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const onTick = (time) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);

    const handleBeforePrint = () => {
      lenis.stop();
    };
    const handleAfterPrint = () => {
      lenis.start();
      ScrollTrigger.refresh();
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    let bodyResizeTimer = null;
    let bodyRo = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      bodyRo = new ResizeObserver(() => {
        window.clearTimeout(bodyResizeTimer);
        bodyResizeTimer = window.setTimeout(() => {
          lenis.resize();
          ScrollTrigger.refresh();
        }, 120);
      });
      bodyRo.observe(document.body);
    }

    return () => {
      window.clearTimeout(bodyResizeTimer);
      if (bodyRo) bodyRo.disconnect();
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

  // 2. Choreografi GSAP ScrollTrigger setiap perpindahan halaman + dukungan Suspense streaming
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      return undefined;
    }

    if (!window.location.hash && lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    }

    const boundNodes = new Set();
    const ctx = gsap.context(() => {});
    let refreshTimer = null;
    let scanTimer = null;

    const bindUnboundElements = () => {
      let addedAny = false;

      ctx.add(() => {
        // A. Garis aksen emas/emerald menyapu halus dari kiri
        document.querySelectorAll('[data-gsap="hero-line"]').forEach((line) => {
          if (boundNodes.has(line)) return;
          boundNodes.add(line);
          addedAny = true;
          gsap.fromTo(
            line,
            { scaleX: 0, transformOrigin: 'left center' },
            {
              scaleX: 1,
              duration: 0.9,
              ease: 'power3.out',
              clearProps: 'transform',
            }
          );
        });

        // B. Reveal halus saat elemen masuk viewport
        document.querySelectorAll('[data-gsap="reveal"]').forEach((el) => {
          if (boundNodes.has(el)) return;
          boundNodes.add(el);
          addedAny = true;
          const delay = parseFloat(el.getAttribute('data-gsap-delay') || '0') || 0;
          gsap.fromTo(
            el,
            { opacity: 0, y: 22 },
            {
              opacity: 1,
              y: 0,
              duration: 0.72,
              delay,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: el,
                start: 'top 90%',
                once: true,
              },
            }
          );
        });

        // C. Stagger cascade halus untuk kumpulan kartu
        document.querySelectorAll('[data-gsap="stagger-group"]').forEach((group) => {
          if (boundNodes.has(group)) return;
          const items = group.querySelectorAll('[data-gsap="stagger-item"]');
          if (!items || items.length === 0) return;
          boundNodes.add(group);
          addedAny = true;

          gsap.fromTo(
            items,
            { opacity: 0, y: 26, scale: 0.985 },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.68,
              stagger: 0.075,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: group,
                start: 'top 89%',
                once: true,
              },
            }
          );
        });

        // D. Parallax dekoratif super lembut pada elemen ornamen latar
        document.querySelectorAll('[data-gsap="parallax"]').forEach((el) => {
          if (boundNodes.has(el)) return;
          boundNodes.add(el);
          addedAny = true;
          gsap.fromTo(
            el,
            { yPercent: -8 },
            {
              yPercent: 14,
              ease: 'none',
              scrollTrigger: {
                trigger: el.parentElement || el,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.8,
              },
            }
          );
        });
      });

      if (addedAny) {
        ScrollTrigger.refresh();
      }
    };

    const initTimer = window.setTimeout(bindUnboundElements, 50);

    // Pantau perubahan DOM hasil Suspense streaming agar halaman async ikut teranimasi mulus
    let observer = null;
    const mainEl = document.querySelector('main') || document.body;
    if (typeof MutationObserver !== 'undefined' && mainEl) {
      observer = new MutationObserver(() => {
        window.clearTimeout(scanTimer);
        scanTimer = window.setTimeout(bindUnboundElements, 90);
      });
      observer.observe(mainEl, { childList: true, subtree: true });
    }

    const handleResize = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 160);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.clearTimeout(initTimer);
      window.clearTimeout(scanTimer);
      window.clearTimeout(refreshTimer);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', handleResize);
      ctx.revert();
    };
  }, [pathname]);

  return children;
}
