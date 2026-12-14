'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * SmoothScrollProvider
 * Mengintegrasikan Lenis Smooth Scroll dengan GSAP + ScrollTrigger secara presisi & anti-blank:
 * - Sinkronisasi frame tunggal via gsap.ticker (lagSmoothing(0)).
 * - Otomatis menghormati container scroll internal (modal, panel scroll diagram, tabel overflow).
 * - TIDAK PERNAH menyembunyikan konten pada opacity: 0 menunggu scroll:
 *   - Elemen di dalam viewport langsung tampil & bergerak halus seketika saat halaman terbuka.
 *   - Elemen di bawah layar (below the fold) menggunakan ScrollTrigger onEnter tanpa pre-hide opacity: 0,
 *     sehingga setiap perpindahan halaman selalu tampil instan dan tidak pernah kosong.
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
      lerp: 0.09,
      duration: 1.05,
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
        }, 140);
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

  // 2. Choreografi GSAP + ScrollTrigger ringan setiap perpindahan halaman (anti-stuck, langsung tampil)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      return undefined;
    }

    // Reset posisi gulir seketika ke atas saat pindah halaman (kecuali ada #hash)
    if (!window.location.hash) {
      window.scrollTo(0, 0);
      if (lenisRef.current) {
        lenisRef.current.scrollTo(0, { immediate: true, force: true });
      }
    }

    const boundNodes = new Set();
    const ctx = gsap.context(() => {});
    let refreshTimer = null;
    let scanTimer = null;

    const bindUnboundElements = () => {
      let addedAny = false;
      const vh = window.innerHeight || 800;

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
              duration: 0.75,
              ease: 'power3.out',
              clearProps: 'transform',
            }
          );
        });

        // B. Reveal halus — elemen di viewport langsung animasi seketika,
        //    elemen di bawah layar animasi saat masuk (tanpa pernah membeku di opacity: 0)
        document.querySelectorAll('[data-gsap="reveal"]').forEach((el) => {
          if (boundNodes.has(el)) return;
          boundNodes.add(el);
          addedAny = true;
          const delay = parseFloat(el.getAttribute('data-gsap-delay') || '0') || 0;
          const rect = el.getBoundingClientRect();

          if (rect.top < vh * 0.96) {
            gsap.fromTo(
              el,
              { y: 12, opacity: 0.45 },
              {
                y: 0,
                opacity: 1,
                duration: 0.42,
                delay,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
              }
            );
          } else {
            ScrollTrigger.create({
              trigger: el,
              start: 'top 95%',
              once: true,
              onEnter: () => {
                gsap.fromTo(
                  el,
                  { y: 20, opacity: 0.25 },
                  {
                    y: 0,
                    opacity: 1,
                    duration: 0.55,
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
          addedAny = true;
          const rect = group.getBoundingClientRect();

          if (rect.top < vh * 0.96) {
            gsap.fromTo(
              items,
              { y: 16, opacity: 0.4, scale: 0.99 },
              {
                y: 0,
                opacity: 1,
                scale: 1,
                duration: 0.48,
                stagger: 0.055,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              }
            );
          } else {
            ScrollTrigger.create({
              trigger: group,
              start: 'top 94%',
              once: true,
              onEnter: () => {
                gsap.fromTo(
                  items,
                  { y: 22, opacity: 0.25, scale: 0.985 },
                  {
                    y: 0,
                    opacity: 1,
                    scale: 1,
                    duration: 0.55,
                    stagger: 0.06,
                    ease: 'power3.out',
                    clearProps: 'transform,opacity',
                  }
                );
              },
            });
          }
        });

        // D. Parallax dekoratif lembut pada ornamen latar (tidak menggeser teks)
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
        if (lenisRef.current) lenisRef.current.resize();
        ScrollTrigger.refresh();
      }
    };

    // Jalankan seketika pada frame berikutnya tanpa jeda lama
    const rafId = window.requestAnimationFrame(bindUnboundElements);

    // Pantau streaming Suspense selama 3 detik pertama pasca navigasi
    let observer = null;
    const mainEl = document.querySelector('main') || document.body;
    if (typeof MutationObserver !== 'undefined' && mainEl) {
      observer = new MutationObserver(() => {
        window.clearTimeout(scanTimer);
        scanTimer = window.setTimeout(bindUnboundElements, 40);
      });
      observer.observe(mainEl, { childList: true, subtree: true });
    }
    const stopObserveTimer = window.setTimeout(() => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    }, 3000);

    const handleResize = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 160);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(scanTimer);
      window.clearTimeout(stopObserveTimer);
      window.clearTimeout(refreshTimer);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', handleResize);
      ctx.revert();
    };
  }, [pathname]);

  return children;
}
