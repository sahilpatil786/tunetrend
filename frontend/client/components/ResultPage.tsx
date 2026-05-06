"use client";

import React, { useEffect, useRef, useState } from "react";
import { KeyboardMusic, ArrowLeft } from "lucide-react";
import { motion, useScroll, useTransform, useSpring, useMotionValueEvent, useMotionValue, animate } from "motion/react";
import * as THREE from "three";
import { TuneTrendInfo } from "@/components/TuneTrendInfo";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';

function GithubIcon() {
  return (
    <a
      href="https://github.com/AI-Mentorship-S26/tunetrend/tree/main"
      target="_blank"
      rel="noreferrer"
      className="mt-2 text-zinc-800 dark:text-zinc-200 hover:text-zinc-500 dark:hover:text-zinc-400 transition-all hover:drop-shadow-[0_0_18px_rgba(24,24,27,0.28)]"
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path>
      </svg>
    </a>
  );
}

interface ResultPageProps {
  analysisData: {
    score?: number;
    tier?: string;
    tier_desc?: string;
    tier_color?: string;
    subscores?: Record<string, number>;
    strengths?: string[];
    improvements?: string[];
    top_features?: Array<{ feature: string; importance: number }>;
    closest_match?: {
      name?: string;
      artist?: string;
      track_id?: string | null;
      track_url?: string | null;
      audio_url?: string | null;
      listens_per_day?: number;
      similarity?: number;
    } | null;
  } | null;
  analyser?: AnalyserNode | null;
  blobGroupRef: React.RefObject<THREE.Group | null>;
  canvasContainerRef: React.RefObject<HTMLDivElement | null>;
  onExitStart?: () => void;
  onBack: () => void;
}

// A single metric card that fades/unblurs seamlessly when it enters the viewport
function MetricCard({
  children,
  delay = 0,
}: {
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, filter: "blur(24px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.8, delay: delay / 1000, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export default function ResultPage({ analysisData, analyser, blobGroupRef, canvasContainerRef, onExitStart, onBack }: ResultPageProps) {
  const [exiting, setExiting] = useState(false);
  const [scoreVisible, setScoreVisible] = useState(false);
  const [metricsView, setMetricsView] = useState<'grid' | 'radial'>('grid');
  const containerRef = useRef<HTMLDivElement>(null);

  const score = analysisData?.score ?? 0;
  const tierDesc = analysisData?.tier_desc ?? "Analysis complete.";
  const tierColorStr = analysisData?.tier_color || "#34d399";
  const subscores = analysisData?.subscores ?? {};
  const topFeatures = analysisData?.top_features ?? [];
  
  const subscorerEntries = Object.entries(subscores);
  const metricsChartData = subscorerEntries.map(([k, v]) => ({
    feature: k.replace(/_/g, " ").toUpperCase(),
    value: Math.round(v as number)
  }));

  const closestMatch = analysisData?.closest_match;



  const { scrollYProgress } = useScroll({ container: containerRef });

  // Parallax transforms for the hero blob section
  const heroOpacity = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.6], [1, 0.75]);
  const heroMelt = useTransform(scrollYProgress, [0, 0.6], [1, 0.3]); // Squashes vertically

  const metricsYRaw = useTransform(scrollYProgress, [0, 1], [150, -150]);
  const smoothMetricsY = useSpring(metricsYRaw, { stiffness: 60, damping: 20 });

  const smoothHeroOpacity = useSpring(heroOpacity, { stiffness: 120, damping: 24 });
  const smoothHeroScale = useSpring(heroScale, { stiffness: 120, damping: 24 });
  const smoothHeroMelt = useSpring(heroMelt, { stiffness: 120, damping: 24 });

  // Animated entry scale for the dolly-zoom effect (starts strictly at 1.0)
  const entryBlobScale = useMotionValue(1.0);

  const update3DPhysics = () => {
    if (blobGroupRef?.current) {
      const scrollS = smoothHeroScale.get();
      const melt = smoothHeroMelt.get();
      const entry = entryBlobScale.get();

      const finalScale = scrollS * entry * (0.6 + melt * 0.4);
      blobGroupRef.current.scale.set(finalScale, finalScale, finalScale);
      blobGroupRef.current.position.set(0, -(1 - melt) * 2.5, 0);
    }
  };

  useMotionValueEvent(smoothHeroScale, "change", update3DPhysics);
  useMotionValueEvent(smoothHeroMelt, "change", update3DPhysics);
  useMotionValueEvent(entryBlobScale, "change", update3DPhysics);

  useMotionValueEvent(smoothHeroOpacity, "change", (latest) => {
    if (canvasContainerRef?.current) {
      canvasContainerRef.current.style.opacity = latest.toString();
    }
  });

  // Score text blur effect: starts blurry, clears as blob loads
  useEffect(() => {
    // Ensure the global canvas is fully visible and scaled initially
    if (canvasContainerRef?.current) canvasContainerRef.current.style.opacity = "1";
    if (blobGroupRef?.current) {
      blobGroupRef.current.scale.set(1, 1, 1);
      blobGroupRef.current.position.set(0, 0, 0);
    }

    // Trigger the dolly zoom expansion on the blob (expand further to 1.4 for inner padding)
    const controls = animate(entryBlobScale, 1.4, {
      duration: 1.8,
      ease: [0.22, 1, 0.36, 1]
    });

    const timer = setTimeout(() => setScoreVisible(true), 600);



    return () => {
      clearTimeout(timer);
      controls.stop();
      if (canvasContainerRef?.current) canvasContainerRef.current.style.opacity = "1";
      if (blobGroupRef?.current) {
        blobGroupRef.current.scale.set(1, 1, 1);
        blobGroupRef.current.position.set(0, 0, 0);
      }
    };
  }, [blobGroupRef, canvasContainerRef, entryBlobScale, analysisData]);

  const handleBack = () => {
    onExitStart?.();
    setExiting(true);
  };

  return (
    <motion.div
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: 0.45, ease: "easeInOut" }}
      onAnimationComplete={() => { if (exiting) onBack(); }}
      ref={containerRef}
      className="relative h-screen overflow-y-scroll overflow-x-hidden text-black dark:text-white font-sans"
      style={{ scrollBehavior: "smooth" }}
    >

      {/* ── STICKY HEADER & ACTION BAR ── */}
      <div className="fixed top-0 left-0 right-0 z-50 flex flex-col pointer-events-none">
        <header className="flex justify-between items-center px-8 md:px-16 py-5 text-zinc-800/90 dark:text-zinc-100/90 backdrop-blur-md bg-white/70 dark:bg-zinc-950/70 border-b border-zinc-200/50 dark:border-zinc-800/50 pointer-events-auto">
          <div className="flex flex-row gap-3 items-center">
            <h1 className="text-2xl md:text-3xl font-extralight tracking-widest">TUNETREND</h1>
            <KeyboardMusic size={26} />
            <TuneTrendInfo />
          </div>
          <div className="flex items-center gap-4 mr-16">
            <GithubIcon />
          </div>
        </header>

        <div className="flex justify-start px-8 md:px-16 py-3 backdrop-blur-md bg-white/50 dark:bg-zinc-950/50 border-b border-zinc-200/30 dark:border-zinc-800/30 pointer-events-auto shadow-sm">
          <button
            onClick={handleBack}
            className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
          >
            <ArrowLeft size={18} />
            <span className="text-sm font-medium uppercase tracking-widest">Back to Upload</span>
          </button>
        </div>
      </div>

      {/* ── TOP SCROLL BLUR ── */}
      <motion.div
        style={{ opacity: useTransform(scrollYProgress, [0, 0.05], [0, 1]) }}
        className="fixed top-0 left-0 right-0 h-48 pointer-events-none z-40"
      >
        <div
          className="absolute inset-0 backdrop-blur-lg"
          style={{
            maskImage: "linear-gradient(to bottom, black 30%, transparent)",
            WebkitMaskImage: "linear-gradient(to bottom, black 30%, transparent)"
          }}
        />
      </motion.div>

      {/* ── BOTTOM BLUR HINT ── */}
      <motion.div
        style={{ opacity: useTransform(scrollYProgress, [0, 0.05], [1, 0]) }}
        className="fixed bottom-0 left-0 right-0 h-48 pointer-events-none z-0"
      >
        <div
          className="absolute inset-0 backdrop-blur-lg bg-white/20 dark:bg-black/60"
          style={{
            maskImage: "linear-gradient(to top, black 10%, transparent)",
            WebkitMaskImage: "linear-gradient(to top, black 10%, transparent)"
          }}
        />
      </motion.div>

      {/* ══════════════════════════════════════════
          FOREGROUND SCROLL CONTENT
      ══════════════════════════════════════════ */}

      {/* 
        Transparent 100vh placeholder that sits exactly over the Canvas. 
        When scrolled, this moves UP naturally into the document flow.
      */}
      <section className="relative h-screen w-full z-10 select-none">

        {/* Score overlaid exactly at the center of the screen */}
        <motion.div
          initial={{ opacity: 0, filter: "blur(32px)", scale: 1.15 }}
          animate={{
            opacity: scoreVisible ? 1 : 0,
            filter: scoreVisible ? "blur(0px)" : "blur(32px)",
            scale: scoreVisible ? 1 : 1.15,
          }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          className="absolute top-[50%] left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-2"
        >
          {/* Tight radial blur hugging the text perfectly. Adds a soft dark tint in dark mode so white text pops over the white blob */}
          <div
            className="absolute inset-[-1rem] md:inset-[-2rem] backdrop-blur-xl bg-transparent dark:bg-black/30 z-[-1] pointer-events-none rounded-full"
            style={{
              maskImage: "radial-gradient(ellipse at center, black 25%, transparent 80%)",
              WebkitMaskImage: "radial-gradient(ellipse at center, black 35%, transparent 90%)"
            }}
          />

          <div className="flex flex-col items-center gap-2 z-10">
            <span className="text-[7px] md:text-[8px] tracking-[0.35em] uppercase font-light text-zinc-900/60 dark:text-zinc-100/80 drop-shadow-md">
              Mainstream Probability
            </span>
            <div className="flex items-end leading-none">
              <span className="text-[3.5rem] md:text-[5rem] font-extralight text-zinc-900 dark:text-zinc-100 drop-shadow-2xl leading-none">
                {score}
              </span>
              <span className="text-lg md:text-xl text-zinc-900/50 dark:text-zinc-100/70 mb-2 ml-1 font-extralight">%</span>
            </div>
            <span className="text-[8px] md:text-[9px] tracking-widest uppercase font-light text-zinc-900/80 dark:text-zinc-100 text-center max-w-xs drop-shadow-md leading-relaxed mt-1">
              {tierDesc}
            </span>

          </div>
        </motion.div>

        {/* Scroll hint at bottom */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: scoreVisible ? 1 : 0 }}
          transition={{ delay: 1.8, duration: 1 }}
          className="absolute bottom-12 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-zinc-900/40 dark:text-zinc-100/40"
        >
          <span className="text-[10px] tracking-[0.25em] uppercase">Scroll to explore</span>
          <svg width="16" height="24" viewBox="0 0 16 24" fill="none" className="animate-bounce">
            <rect x="5.5" y="0.5" width="5" height="9" rx="2.5" stroke="currentColor" strokeWidth="1" />
            <line x1="8" y1="4" x2="8" y2="6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M2 16L8 22L14 16" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.div>
      </section>

      {/* ══════════════════════════════════════════
          SECTION 2 — METRICS (Parallax reveal)
      ══════════════════════════════════════════ */}
      {/* 
        This section is placed naturally after the sticky hero, so it starts at 100vh down.
        As the user scrolls, it elegantly slides upwards, covering the hero section below it.
      */}
      <motion.section
        className="relative z-10 bg-white/95 dark:bg-black/95 backdrop-blur-xl"
        style={{
          y: smoothMetricsY,
          maskImage: "linear-gradient(to bottom, transparent, black 150px)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent, black 150px)"
        }}
      >
        <div className="px-8 md:px-32 lg:px-64 pt-40 pb-32 flex flex-col gap-20">

          {/* SONG METRICS */}
          {subscorerEntries.length > 0 && (
            <div className="flex flex-col gap-8">
              <MetricCard delay={0}>
                <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
                  <h2 className="text-xl md:text-2xl font-light text-zinc-400 dark:text-zinc-500 tracking-[0.2em] uppercase">
                    Song Metrics
                  </h2>
                  <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl self-start md:self-auto">
                    <button onClick={() => setMetricsView('grid')} className={`px-4 py-1.5 rounded-lg text-xs tracking-wider uppercase transition-all ${metricsView === 'grid' ? 'bg-white dark:bg-zinc-700 shadow-sm text-zinc-900 dark:text-zinc-100 font-medium' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}>Table</button>
                    <button onClick={() => setMetricsView('radial')} className={`px-4 py-1.5 rounded-lg text-xs tracking-wider uppercase transition-all ${metricsView === 'radial' ? 'bg-white dark:bg-zinc-700 shadow-sm text-zinc-900 dark:text-zinc-100 font-medium' : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'}`}>Radial</button>
                  </div>
                </div>
              </MetricCard>
              
              {metricsView === 'grid' ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {subscorerEntries.map(([key, value], idx) => {
                  const label = key.replace(/_/g, " ");
                  const val = Math.round(value as number);
                  return (
                    <MetricCard
                      key={key}
                      delay={idx * 60}
                    >
                      <div className="bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 p-6 rounded-2xl flex flex-col gap-3 shadow-sm hover:shadow-lg transition-shadow">
                        <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">{label}</span>
                        <div className="flex items-end gap-1">
                          <span className="text-3xl font-light text-zinc-800 dark:text-zinc-100 leading-none">{val}</span>
                          <span className="text-sm text-zinc-400 dark:text-zinc-500 mb-0.5">/100</span>
                        </div>
                        <div className="w-full h-1 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden mt-1">
                          <motion.div
                            initial={{ width: 0 }}
                            whileInView={{ width: `${val}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 1.4, delay: idx * 0.1 + 0.3, ease: "easeOut" }}
                            className="h-full bg-zinc-800 dark:bg-zinc-300 rounded-full"
                          />
                        </div>
                      </div>
                    </MetricCard>
                  );
                })}
              </div>
              ) : (
                <MetricCard delay={0}>
                  <div className="overflow-hidden border border-zinc-100 dark:border-zinc-800 rounded-2xl shadow-sm bg-white dark:bg-zinc-900 p-6 flex flex-col items-center justify-center h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart cx="50%" cy="50%" outerRadius="70%" data={metricsChartData}>
                        <PolarGrid stroke="#a1a1aa" opacity={0.2} />
                        <PolarAngleAxis 
                          dataKey="feature" 
                          tick={{ fill: '#71717a', fontSize: 11, fontWeight: 300, letterSpacing: '0.05em' }} 
                        />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                        <RechartsTooltip 
                          contentStyle={{ backgroundColor: 'rgba(24, 24, 27, 0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#fff', fontSize: '12px', letterSpacing: '0.05em', fontWeight: 300 }}
                          itemStyle={{ color: tierColorStr, fontWeight: 400 }}
                          formatter={(value: any) => [`${value}/100`, 'Score']}
                        />
                        <Radar
                          name="Score"
                          dataKey="value"
                          stroke={tierColorStr}
                          strokeWidth={1.5}
                          fill={tierColorStr}
                          fillOpacity={0.15}
                          isAnimationActive={true}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </MetricCard>
              )}
            </div>
          )}

          {/* ANALYSIS HIGHLIGHTS */}
          <div className="flex flex-col gap-8">
            <MetricCard delay={0}>
              <h2 className="text-xl md:text-2xl font-light text-zinc-400 dark:text-zinc-500 tracking-[0.2em] uppercase">
                Analysis Highlights
              </h2>
            </MetricCard>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <MetricCard delay={0}>
                <div className="bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 p-6 rounded-2xl flex flex-col gap-4 shadow-sm hover:shadow-lg transition-shadow h-full">
                  <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">Strengths</span>
                  <ul className="flex flex-col gap-3">
                    {analysisData?.strengths?.map((item: string, i: number) => (
                      <li key={i} className="text-zinc-800 dark:text-zinc-200 font-light flex items-start gap-3">
                        <span className="text-emerald-400 font-medium mt-0.5">+</span>
                        {item}
                      </li>
                    ))}
                    {(!analysisData?.strengths || analysisData.strengths.length === 0) && (
                      <li className="text-zinc-400 dark:text-zinc-500 font-light italic">No particular strengths identified.</li>
                    )}
                  </ul>
                </div>
              </MetricCard>

              <MetricCard delay={80}>
                <div className="bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 p-6 rounded-2xl flex flex-col gap-4 shadow-sm hover:shadow-lg transition-shadow h-full">
                  <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">Room for Improvement</span>
                  <ul className="flex flex-col gap-3">
                    {analysisData?.improvements?.map((item: string, i: number) => (
                      <li key={i} className="text-zinc-800 dark:text-zinc-200 font-light flex items-start gap-3">
                        <span className="text-rose-400 font-medium mt-0.5">−</span>
                        {item}
                      </li>
                    ))}
                    {(!analysisData?.improvements || analysisData.improvements.length === 0) && (
                      <li className="text-zinc-400 dark:text-zinc-500 font-light italic">No major improvements needed.</li>
                    )}
                  </ul>
                </div>
              </MetricCard>
            </div>
          </div>

          {/* CLOSEST MATCH */}
          <div className="flex flex-col gap-8">
            <MetricCard delay={0}>
              <h2 className="text-xl md:text-2xl font-light text-zinc-400 dark:text-zinc-500 tracking-[0.2em] uppercase">
                Closest Match
              </h2>
            </MetricCard>
            <MetricCard delay={0}>
              <div className="bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 p-6 rounded-2xl flex flex-col gap-4 shadow-sm">
                {closestMatch ? (
                  <>
                    <div className="flex flex-col gap-1">
                      <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">Most similar track in this genre dataset</span>
                      <span className="text-2xl font-light text-zinc-900 dark:text-zinc-100">{closestMatch.name}</span>
                      <span className="text-sm font-light text-zinc-500 dark:text-zinc-400">{closestMatch.artist}</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-4 py-4">
                        <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">Similarity</span>
                        <div className="mt-2 text-3xl font-light text-zinc-900 dark:text-zinc-100">{closestMatch.similarity}%</div>
                      </div>
                      <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-4 py-4">
                        <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">Track ID</span>
                        <div className="mt-2 text-lg font-light text-zinc-900 dark:text-zinc-100 break-all">{closestMatch.track_id || "Unavailable"}</div>
                      </div>
                      <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-4 py-4">
                        <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">Listens / Day</span>
                        <div className="mt-2 text-3xl font-light text-zinc-900 dark:text-zinc-100">{closestMatch.listens_per_day}</div>
                      </div>
                    </div>
                    {(closestMatch.track_url || closestMatch.audio_url) && (
                      <a
                        href={closestMatch.track_url || closestMatch.audio_url || "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-light text-zinc-700 dark:text-zinc-300 underline underline-offset-4 hover:text-zinc-900 dark:hover:text-zinc-100"
                      >
                        Open matched track
                      </a>
                    )}
                  </>
                ) : (
                  <p className="text-zinc-500 dark:text-zinc-400 font-light">
                    Closest-match data is not available for this model yet. Retrain the genre model to enable track matching.
                  </p>
                )}
              </div>
            </MetricCard>
          </div>

          {/* KEY DRIVERS */}
          {topFeatures.length > 0 && (
            <div className="flex flex-col gap-8">
              <MetricCard delay={0}>
                <h2 className="text-xl md:text-2xl font-light text-zinc-400 dark:text-zinc-500 tracking-[0.2em] uppercase">
                  Key Drivers
                </h2>
              </MetricCard>
              <MetricCard delay={0}>
                <div className="overflow-hidden border border-zinc-100 dark:border-zinc-800 rounded-2xl shadow-sm">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-100 dark:border-zinc-800">
                        <th className="p-4 text-xs tracking-widest text-zinc-500 dark:text-zinc-400 uppercase font-medium">Feature</th>
                        <th className="p-4 text-xs tracking-widest text-zinc-500 dark:text-zinc-400 uppercase font-medium text-right">Importance</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-black">
                      {topFeatures.map((feature, idx: number) => (
                        <tr key={idx} className="border-b border-zinc-50 dark:border-zinc-800 last:border-0 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors">
                          <td className="p-4 text-sm text-zinc-800 dark:text-zinc-200 font-light capitalize">{feature.feature.replace(/_/g, " ")}</td>
                          <td className="p-4 text-sm text-zinc-600 dark:text-zinc-400 font-medium text-right">
                            <span className="inline-block bg-zinc-100 dark:bg-zinc-800 px-2 py-1 rounded text-xs text-zinc-700 dark:text-zinc-300">
                              {(feature.importance * 100).toFixed(2)}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </MetricCard>
            </div>
          )}

          {/* Bottom spacer to prevent parallax clipping */}
          <div className="h-48" />
        </div>
      </motion.section>
    </motion.div>
  );
}