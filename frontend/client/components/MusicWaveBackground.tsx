"use client";

import { useEffect, useMemo, useRef } from "react";

type MusicWaveBackgroundProps = {
  analyser: AnalyserNode | null;
  enabled: boolean;
};

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

export default function MusicWaveBackground({ analyser, enabled }: MusicWaveBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const reduceMotion = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return undefined;

    if (!enabled || reduceMotion) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return undefined;
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    const timeData = analyser ? new Uint8Array(analyser.fftSize) : null;

    let t = 0;
    const draw = () => {
      rafRef.current = window.requestAnimationFrame(draw);

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w <= 0 || h <= 0) return;

      // Subtle trail (lets the wave feel alive without flashing).
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.fillRect(0, 0, w, h);

      let bass = 0.25; // fallback baseline
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        const bins = Math.min(6, freqData.length);
        let sum = 0;
        for (let i = 0; i < bins; i++) sum += freqData[i];
        bass = clamp01(sum / (bins * 255));
      }

      const hue = 215 - bass * 120;
      const centerY = h * 0.55;
      const baseAmp = h * (0.08 + bass * 0.06);

      const lines = [
        { alpha: 0.11, width: 2, yOffset: -h * 0.06, ampMul: 1.0 },
        { alpha: 0.07, width: 1.5, yOffset: 0, ampMul: 0.75 },
        { alpha: 0.05, width: 1, yOffset: h * 0.06, ampMul: 0.55 },
      ];

      if (analyser && timeData) analyser.getByteTimeDomainData(timeData);

      for (let li = 0; li < lines.length; li++) {
        const { alpha, width, yOffset, ampMul } = lines[li];

        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, `hsla(${hue + 25}, 90%, 60%, ${alpha * 0.7})`);
        grad.addColorStop(0.5, `hsla(${hue}, 95%, 58%, ${alpha})`);
        grad.addColorStop(1, `hsla(${hue - 25}, 90%, 60%, ${alpha * 0.7})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = width;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        ctx.beginPath();

        const points = analyser && timeData ? timeData.length : 160;
        for (let i = 0; i < points; i++) {
          const x = (i / (points - 1)) * w;

          let y: number;
          if (analyser && timeData) {
            const v = (timeData[i] - 128) / 128; // -1..1
            y = centerY + yOffset + v * baseAmp * ampMul;
          } else {
            // Synthetic fallback (still looks musical if we can't read analyser data).
            const phase = (i / points) * Math.PI * 2;
            const wobble = Math.sin(t * 0.018 + li) * 0.4 + 0.6;
            y =
              centerY +
              yOffset +
              Math.sin(phase * (2.2 + li * 0.35) + t * 0.02) * baseAmp * ampMul * wobble;
          }

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.stroke();
      }

      t += 1 + bass * 2.5;
    };

    draw();

    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      window.removeEventListener("resize", resize);
    };
  }, [analyser, enabled, reduceMotion]);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none">
      <canvas ref={canvasRef} className="h-full w-full opacity-80" />
    </div>
  );
}

