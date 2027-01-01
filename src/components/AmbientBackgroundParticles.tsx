'use client';

import { useEffect, useRef } from 'react';

interface PageParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  tone: 'light' | 'crimson' | 'emerald';
  phase: number;
}

/**
 * Full-viewport subtle constellation particle network rendered over the obsidian canvas.
 * Automatically pauses when the browser tab is hidden or prefers-reduced-motion is enabled.
 */
export function AmbientBackgroundParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles: PageParticle[] = [];
    const pointer = { x: -9999, y: -9999, active: false };

    const seedParticles = (w: number, h: number) => {
      const targetCount = Math.min(70, Math.max(28, Math.floor((w * h) / 24_000)));
      const next: PageParticle[] = [];
      for (let i = 0; i < targetCount; i++) {
        const tone: PageParticle['tone'] =
          i % 9 === 0 ? 'crimson' : i % 13 === 0 ? 'emerald' : 'light';
        next.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.45,
          vy: (Math.random() - 0.5) * 0.45,
          r: 1.2 + Math.random() * 1.8,
          alpha: 0.16 + Math.random() * 0.34,
          tone,
          phase: Math.random() * Math.PI * 2,
        });
      }
      particles = next;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) {
        seedParticles(width, height);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onMouseLeave = () => {
      pointer.active = false;
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', onMouseLeave, { passive: true });

    let frame = 0;
    const tick = () => {
      if (document.hidden) {
        animId = 0;
        return;
      }

      frame += 0.02;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]!;
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -12) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;

        // Delicate luminous constellation links
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j]!;
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 145 * 145) {
            const opacity = (1 - Math.sqrt(distSq) / 145) * 0.11;
            ctx.strokeStyle = `rgba(255, 255, 255, ${opacity.toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        // Subtle interactive cursor bridges
        if (pointer.active) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - p.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 165 * 165) {
            const dist = Math.sqrt(distSq);
            const opacity = (1 - dist / 165) * 0.22;
            ctx.strokeStyle =
              p.tone === 'crimson'
                ? `rgba(244, 63, 94, ${opacity.toFixed(3)})`
                : p.tone === 'emerald'
                  ? `rgba(16, 185, 129, ${opacity.toFixed(3)})`
                  : `rgba(255, 255, 255, ${opacity.toFixed(3)})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }

        const twinkle = 0.8 + Math.sin(frame + p.phase) * 0.2;
        const fillAlpha = Math.min(0.65, p.alpha * twinkle);

        if (p.tone === 'crimson') {
          ctx.fillStyle = `rgba(244, 63, 94, ${fillAlpha.toFixed(3)})`;
        } else if (p.tone === 'emerald') {
          ctx.fillStyle = `rgba(16, 185, 129, ${fillAlpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(228, 228, 231, ${fillAlpha.toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (animId) {
          window.cancelAnimationFrame(animId);
          animId = 0;
        }
      } else if (!animId) {
        animId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!document.hidden) {
      animId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (animId) window.cancelAnimationFrame(animId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 w-full h-full pointer-events-none"
    />
  );
}
