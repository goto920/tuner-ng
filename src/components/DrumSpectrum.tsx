// src/components/DrumSpectrum.tsx
import { useEffect, useRef } from 'react';
import type { DrumAnalysisResult } from '../audio/drumAnalyzer';

interface Props {
  analysis: DrumAnalysisResult | null;
  minFreq: number;
  maxFreq: number;
  capturing: boolean;
}

export function DrumSpectrum({ analysis, minFreq, maxFreq, capturing }: Props) {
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

      const viewMaxHz = analysis?.viewMaxHz ?? Math.max(maxFreq * 1.15, 700);
      const hzToX = (hz: number) => Math.max(0, Math.min(w, (hz / viewMaxHz) * w));
      const padBottom = 20;
      const plotH = h - padBottom - 8;

      const xMin = hzToX(minFreq);
      const xMax = hzToX(maxFreq);
      ctx.fillStyle = 'rgba(99, 102, 241, 0.08)';
      ctx.fillRect(xMin, 6, Math.max(1, xMax - xMin), plotH);

      ctx.strokeStyle = 'rgba(99, 102, 241, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      [xMin, xMax].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(x, 6);
        ctx.lineTo(x, h - padBottom);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      ctx.font = '10px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const stepHz = viewMaxHz > 1100 ? 200 : viewMaxHz > 650 ? 100 : 50;
      for (let hz = stepHz; hz < viewMaxHz; hz += stepHz) {
        const x = hzToX(hz);
        ctx.strokeStyle = '#1e293b';
        ctx.beginPath();
        ctx.moveTo(x, 6);
        ctx.lineTo(x, h - padBottom);
        ctx.stroke();
        ctx.fillStyle = '#64748b';
        ctx.fillText(`${hz}`, x, h - 5);
      }

      if (capturing) {
        ctx.fillStyle = 'rgba(99, 102, 241, 0.85)';
        ctx.font = 'bold 12px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Capturing...', w / 2, h / 2 - 4);
        return;
      }

      if (!analysis) {
        ctx.fillStyle = '#475569';
        ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Hit a drum to analyze spectrum', w / 2, h / 2 - 4);
        return;
      }

      const cX1 = hzToX(analysis.coreLowHz);
      const cX2 = hzToX(analysis.coreHighHz);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
      ctx.fillRect(cX1, 6, Math.max(1, cX2 - cX1), plotH);

      const { spectrumBins, binHz } = analysis;
      const dbToY = (db: number) => 6 + ((-db) / 60) * plotH;

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let k = 1; k < spectrumBins.length; k++) {
        const hz = k * binHz;
        if (hz > viewMaxHz) break;
        const x = hzToX(hz);
        const y = dbToY(spectrumBins[k]);
        if (k === 1) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
      analysis.peaks.slice(1).forEach((p) => {
        const px = hzToX(p.freq);
        ctx.beginPath();
        ctx.arc(px, dbToY(p.dbRel), 3.5, 0, Math.PI * 2);
        ctx.fill();
      });

      const peakX = hzToX(analysis.peakFreq);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(peakX, 6);
      ctx.lineTo(peakX, h - padBottom);
      ctx.stroke();

      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = peakX > w - 65 ? 'right' : peakX < 65 ? 'left' : 'center';
      ctx.fillText(`${analysis.peakFreq.toFixed(1)} Hz`, peakX, 18);
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [analysis, minFreq, maxFreq, capturing]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-40 block rounded-xl bg-slate-950 border border-slate-800"
    />
  );
}
