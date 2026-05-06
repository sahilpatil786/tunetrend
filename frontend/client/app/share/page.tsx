"use client";

import { useEffect, useState, Suspense, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { KeyboardMusic, Download } from "lucide-react";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, ResponsiveContainer } from 'recharts';
import html2canvas from 'html2canvas';

function ShareCard() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<any>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = searchParams.get("d");
    if (d) {
      try {
        const parsed = JSON.parse(atob(d));
        setData(parsed);
      } catch (e) {
        console.error("Failed to parse share data", e);
      }
    }
  }, [searchParams]);

  if (!data) return <div className="h-screen w-full flex items-center justify-center bg-black text-white font-light tracking-widest uppercase">Loading Card...</div>;

  const chartData = data.sub ? Object.entries(data.sub).map(([k, v]) => ({
    feature: k.replace(/_/g, " ").toUpperCase(),
    importance: Math.round(v as number)
  })) : [];

  const handleDownload = async () => {
    if (!cardRef.current) return;
    const canvas = await html2canvas(cardRef.current, {
      backgroundColor: null,
      scale: 3, // High-res
      useCORS: true,
      logging: false
    });
    
    const image = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = image;
    link.download = `TuneTrend-Result-${data.s}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-4 md:p-8 select-none font-sans">
      <div 
        ref={cardRef}
        className="relative w-full max-w-sm aspect-[9/16] bg-white dark:bg-zinc-900 rounded-[2rem] border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col items-center justify-center px-6"
      >
        {/* Header */}
        <div className="absolute top-8 flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
          <KeyboardMusic size={18} />
          <span className="text-xs tracking-[0.3em] uppercase font-light">TuneTrend</span>
        </div>

        {/* Score Section */}
        <div className="flex flex-col items-center gap-1 mt-12 z-10">
          <span className="text-[10px] tracking-[0.3em] uppercase font-light text-zinc-500 dark:text-zinc-400">
            Mainstream Probability
          </span>
          <div className="flex items-end leading-none my-2">
            <span className="text-[6rem] font-extralight text-zinc-900 dark:text-zinc-100 leading-none">
              {data.s}
            </span>
            <span className="text-2xl text-zinc-400 dark:text-zinc-500 mb-3 ml-1 font-extralight">%</span>
          </div>
          <span className="text-[11px] tracking-widest uppercase font-medium px-4 py-1.5 rounded-full border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-950/50">
            {data.t}
          </span>
        </div>

        {/* Radar Chart */}
        {chartData.length > 0 && (
          <div className="w-full h-64 mt-12 z-10">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="65%" data={chartData}>
                <PolarGrid stroke="#a1a1aa" opacity={0.2} />
                <PolarAngleAxis 
                  dataKey="feature" 
                  tick={{ fill: '#71717a', fontSize: 8, fontWeight: 300, letterSpacing: '0.05em' }} 
                />
                <Radar
                  name="Importance"
                  dataKey="importance"
                  stroke={data.c}
                  strokeWidth={1.5}
                  fill={data.c}
                  fillOpacity={0.2}
                  isAnimationActive={false} /* Disabled animation so the screenshot works instantly */
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <button 
        onClick={handleDownload}
        className="mt-8 flex items-center justify-center gap-2 px-6 py-3 bg-zinc-900 dark:bg-white text-white dark:text-black rounded-full font-medium tracking-wider uppercase text-xs hover:scale-105 transition-transform shadow-sm"
      >
        <Download size={14} /> Save to Camera Roll
      </button>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div className="h-screen w-full bg-black"></div>}>
      <ShareCard />
    </Suspense>
  );
}
