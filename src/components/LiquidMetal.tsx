import { useEffect, useRef } from 'react';

const COBALT_STEEL_STOPS = [
  '#0B1324',
  '#1D4ED8',
  '#3B82F6',
  '#93C5FD',
  '#1E40AF',
  '#0B1324',
];

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface LiquidMetalTextProps {
  text: string;
  active?: boolean;
}

export function LiquidMetalText({ text, active = true }: LiquidMetalTextProps) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0.65;
    let width = 320;
    const height = 46;
    let disposed = false;

    const resize = () => {
      const rectWidth = Math.max(180, Math.round(wrap.clientWidth || 320));
      width = rectWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      const fontSize = Math.min(34, Math.max(24, Math.floor(width * 0.115)));
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0B1324';
      ctx.fillText(text, 0, height * 0.52);

      // Paint Cobalt Steel metallic base inside text alpha
      ctx.globalCompositeOperation = 'source-in';
      const sx = Math.cos(phase * 0.6) * width * 0.44 + width * 0.5;
      const grad = ctx.createLinearGradient(sx, 0, width - sx, height);
      COBALT_STEEL_STOPS.forEach((color, idx) => {
        grad.addColorStop(idx / (COBALT_STEEL_STOPS.length - 1), color);
      });
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Composite flowing specular sheen bands via source-atop so alpha is never erased
      ctx.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 3; i += 1) {
        const cx = ((Math.sin(phase * (0.9 + i * 0.25) + i * 2.1) + 1) * 0.5) * width;
        const cy = ((Math.cos(phase * 0.7 + i * 1.4) + 1) * 0.5) * height;
        const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, width * 0.34);
        rad.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
        rad.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
        rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    };

    const animate = active && !prefersReducedMotion();

    const loop = () => {
      if (disposed) return;
      drawFrame();
      phase += 0.025;
      if (animate) {
        rafId = requestAnimationFrame(loop);
      }
    };

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame();
    });
    ro.observe(wrap);

    const start = () => {
      if (disposed) return;
      resize();
      drawFrame();
      if (animate) {
        rafId = requestAnimationFrame(loop);
      }
    };

    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(start);
    } else {
      start();
    }

    return () => {
      disposed = true;
      ro.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [text, active]);

  return (
    <span ref={wrapRef} className="metal-text-wrap">
      <span className="sr-only">{text}</span>
      <canvas ref={canvasRef} id="metal-text-canvas" aria-hidden="true" />
    </span>
  );
}

interface LiquidMetalCrestProps {
  active?: boolean;
}

export function LiquidMetalCrest({ active = true }: LiquidMetalCrestProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 32;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let phase = 0.8;
    let disposed = false;

    const drawFrame = () => {
      ctx.clearRect(0, 0, size, size);
      const sx = Math.cos(phase * 0.6) * size * 0.45 + size * 0.5;
      const grad = ctx.createLinearGradient(sx, 0, size - sx, size);
      COBALT_STEEL_STOPS.forEach((color, idx) => {
        grad.addColorStop(idx / (COBALT_STEEL_STOPS.length - 1), color);
      });
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      for (let i = 0; i < 2; i += 1) {
        const cx = ((Math.sin(phase * (1.05 + i * 0.3) + i * 2.2) + 1) * 0.5) * size;
        const cy = ((Math.cos(phase * 0.8 + i * 1.6) + 1) * 0.5) * size;
        const rad = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.65);
        rad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
        rad.addColorStop(0.55, 'rgba(255, 255, 255, 0.08)');
        rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, size, size);
      }
    };

    const animate = active && !prefersReducedMotion();

    const loop = () => {
      if (disposed) return;
      drawFrame();
      phase += 0.028;
      if (animate) {
        rafId = requestAnimationFrame(loop);
      }
    };

    drawFrame();
    if (animate) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [active]);

  return <canvas ref={canvasRef} className="metal-crest-canvas" aria-hidden="true" />;
}
