// src/components/CentsMeter.tsx
import { useEffect, useRef } from 'react';

interface CentsMeterProps {
  smoothCents: number | null;
  rawCents: number | null;
}

export function CentsMeter({ smoothCents, rawCents }: CentsMeterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      if (w <= 0 || h <= 0) return;

      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const padX = 28;
      const usableW = w - padX * 2;
      const midX = w / 2;
      const ctToX = (ct: number) => {
        const clamped = Math.max(-50, Math.min(50, ct));
        return midX + (clamped / 50) * (usableW / 2);
      };

      // ±5 cents target band
      const xL = ctToX(-5);
      const xR = ctToX(5);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
      ctx.fillRect(xL, 10, xR - xL, h - 34);

      // Scale ticks (-50..+50)
      ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (let ct = -50; ct <= 50; ct += 5) {
        const x = ctToX(ct);
        const isMajor = ct % 10 === 0;
        const isCenter = ct === 0;
        ctx.strokeStyle = isCenter ? '#22c55e' : isMajor ? '#64748b' : '#334155';
        ctx.lineWidth = isCenter ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(x, isMajor ? 16 : 26);
        ctx.lineTo(x, h - 26);
        ctx.stroke();

        if (isMajor) {
          ctx.fillStyle = isCenter ? '#22c55e' : '#94a3b8';
          ctx.fillText(ct > 0 ? `+${ct}` : `${ct}`, x, h - 8);
        }
      }

      // Raw pitch ghost marker (vibrato indicator)
      if (rawCents !== null && Math.abs(rawCents) <= 55) {
        const rx = ctToX(rawCents);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.beginPath();
        ctx.arc(rx, 24, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Smoothed needle
      if (smoothCents !== null) {
        const sx = ctToX(smoothCents);
        const inTune = Math.abs(smoothCents) <= 5;
        const color = inTune
          ? '#22c55e'
          : smoothCents < 0
            ? '#38bdf8'
            : '#f59e0b';

        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx, 12);
        ctx.lineTo(sx, h - 24);
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx, 14);
        ctx.lineTo(sx - 6, 4);
        ctx.lineTo(sx + 6, 4);
        ctx.closePath();
        ctx.fill();
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [smoothCents, rawCents]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-28 block rounded-xl bg-slate-950 border border-slate-800"
    />
  );
}
