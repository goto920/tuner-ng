// src/components/PitchHistory.tsx
import { useEffect, useRef } from 'react';
import type { HistoryPoint } from '../audio/noteMath';

interface PitchHistoryProps {
  history: HistoryPoint[];
  nowMs: number;
}

export function PitchHistory({ history, nowMs }: PitchHistoryProps) {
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

      const spanMs = 6000;
      const midY = h / 2;
      const ctToY = (ct: number) => {
        const clamped = Math.max(-50, Math.min(50, ct));
        return midY - (clamped / 50) * (h * 0.44);
      };

      // ±5 ct band
      const y5Top = ctToY(5);
      const y5Bot = ctToY(-5);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.1)';
      ctx.fillRect(0, y5Top, w, y5Bot - y5Top);

      // Horizontal reference lines
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      [-25, 25].forEach((ct) => {
        const y = ctToY(ct);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      });

      ctx.strokeStyle = 'rgba(34, 197, 94, 0.4)';
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();

      // Raw trace
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      let penDown = false;
      for (const p of history) {
        if (p.rawCt === null || Math.abs(p.rawCt) > 55) {
          penDown = false;
          continue;
        }
        const x = w * (1 - (nowMs - p.t) / spanMs);
        const y = ctToY(p.rawCt);
        if (!penDown) {
          ctx.moveTo(x, y);
          penDown = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      // Smoothed trace
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      penDown = false;
      for (const p of history) {
        if (p.smoothCt === null || Math.abs(p.smoothCt) > 55) {
          penDown = false;
          continue;
        }
        const x = w * (1 - (nowMs - p.t) / spanMs);
        const y = ctToY(p.smoothCt);
        if (!penDown) {
          ctx.moveTo(x, y);
          penDown = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [history, nowMs]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-36 block rounded-xl bg-slate-950 border border-slate-800"
    />
  );
}
