import React, { useState } from "react";
import { KeyboardMusic, ArrowLeft } from "lucide-react";
import { motion } from "motion/react";
import { TuneTrendInfo } from "@/components/TuneTrendInfo";
import MusicWaveBackground from "@/components/MusicWaveBackground";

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
    tier_desc?: string;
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
  onExitStart?: () => void;
  onBack: () => void;
}

export default function ResultPage({ analysisData, analyser, onExitStart, onBack }: ResultPageProps) {
  const [exiting, setExiting] = useState(false);
  const score = analysisData?.score ?? 0;
  const tierDesc = analysisData?.tier_desc ?? "Analysis complete.";
  const subscores = analysisData?.subscores ?? {};
  const topFeatures = analysisData?.top_features ?? [];
  const closestMatch = analysisData?.closest_match;

  const handleBack = () => {
    onExitStart?.();
    setExiting(true);
  };

  return (
    <>
      <MusicWaveBackground analyser={analyser ?? null} enabled={true} />
      <motion.div
        animate={{ opacity: exiting ? 0 : 1 }}
        transition={{ duration: 0.45, ease: "easeInOut" }}
        onAnimationComplete={() => { if (exiting) onBack(); }}
        className="min-h-screen text-black dark:text-white font-sans flex flex-col items-center justify-start gap-8 px-8 py-12 md:px-32 lg:px-64 relative z-10"
      >
        <header className="w-full flex justify-between items-center text-zinc-800/90 dark:text-zinc-100/90 shrink-0">
          <div className="flex flex-row gap-3 items-center">
            <h1 className="text-3xl md:text-4xl font-extralight">TUNETREND</h1>
            <KeyboardMusic size={32} />
            <TuneTrendInfo />
          </div>
          <GithubIcon />
        </header>

        <div className="w-full flex justify-start items-center -my-2">
          <button
            onClick={handleBack}
            className="h-[44px] w-[44px] bg-black text-white rounded-[14px] hover:bg-zinc-800 transition-all hover:shadow-[0_0_26px_-10px_rgba(24,24,27,0.45)] flex items-center justify-center shrink-0"
          >
            <ArrowLeft size={18} />
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="w-full flex flex-col gap-12"
        >
          {/* SCORE SECTION */}
          <div className="flex flex-col items-center justify-center border border-zinc-200 dark:border-zinc-800 rounded-3xl p-12 bg-zinc-50/50 dark:bg-zinc-900/50 shadow-sm relative overflow-hidden">
            <span className="text-sm tracking-widest text-zinc-500 dark:text-zinc-400 uppercase font-light">Mainstream Probability</span>
            <span className="text-8xl md:text-9xl font-extralight text-zinc-900 dark:text-zinc-100 my-4">
              {score}<span className="text-4xl text-zinc-400 dark:text-zinc-500 ml-2">%</span>
            </span>
            <span className="text-zinc-600 dark:text-zinc-400 font-light tracking-wide text-center max-w-lg">{tierDesc}</span>
          </div>

          {/* METRICS TABLE */}
          <div className="flex flex-col gap-6">
            <h2 className="text-xl md:text-2xl font-light text-zinc-800 dark:text-zinc-100 tracking-wide uppercase">Song Metrics</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(subscores).map(([key, value]) => {
                const label = key.replace(/_/g, " ");
                const val = Math.round(value as number);
                return (
                  <div key={key} className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow">
                    <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">{label}</span>
                    <div className="flex items-end gap-1">
                      <span className="text-3xl font-light text-zinc-800 dark:text-zinc-100 leading-none">{val}</span>
                      <span className="text-sm text-zinc-400 dark:text-zinc-500 mb-0.5">/100</span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden mt-2">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${val}%` }}
                        transition={{ duration: 1.5, delay: 0.2, ease: "easeOut" }}
                        className="h-full bg-zinc-800 dark:bg-zinc-300 rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* HIGHLIGHTS */}
          <div className="flex flex-col gap-6">
            <h2 className="text-xl md:text-2xl font-light text-zinc-800 dark:text-zinc-100 tracking-wide uppercase">Analysis Highlights</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow">
                <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">Strengths</span>
                <ul className="flex flex-col gap-3">
                  {analysisData?.strengths?.map((item: string, i: number) => (
                    <li key={i} className="text-zinc-800 dark:text-zinc-200 font-light flex items-start gap-3">
                      <span className="text-zinc-300 dark:text-zinc-600 font-medium mt-0.5">+</span>
                      {item}
                    </li>
                  ))}
                  {(!analysisData?.strengths || analysisData.strengths.length === 0) && (
                    <li className="text-zinc-400 dark:text-zinc-500 font-light italic">No particular strengths identified.</li>
                  )}
                </ul>
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow">
                <span className="text-xs tracking-widest text-zinc-400 dark:text-zinc-500 uppercase">Room for Improvement</span>
                <ul className="flex flex-col gap-3">
                  {analysisData?.improvements?.map((item: string, i: number) => (
                    <li key={i} className="text-zinc-800 dark:text-zinc-200 font-light flex items-start gap-3">
                      <span className="text-zinc-300 dark:text-zinc-600 font-medium mt-0.5">-</span>
                      {item}
                    </li>
                  ))}
                  {(!analysisData?.improvements || analysisData.improvements.length === 0) && (
                    <li className="text-zinc-400 dark:text-zinc-500 font-light italic">No major improvements needed.</li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          {/* CLOSEST MATCH */}
          <div className="flex flex-col gap-6">
            <h2 className="text-xl md:text-2xl font-light text-zinc-800 dark:text-zinc-100 tracking-wide uppercase">Closest Match</h2>
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl flex flex-col gap-4 shadow-sm">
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
          </div>

          {/* DRIVERS TABLE */}
          <div className="flex flex-col gap-6 mb-12">
            <h2 className="text-xl md:text-2xl font-light text-zinc-800 dark:text-zinc-100 tracking-wide uppercase">Key Drivers</h2>
            <div className="overflow-hidden border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
                    <th className="p-4 text-xs tracking-widest text-zinc-500 dark:text-zinc-400 uppercase font-medium">Feature</th>
                    <th className="p-4 text-xs tracking-widest text-zinc-500 dark:text-zinc-400 uppercase font-medium text-right">Importance</th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-zinc-950">
                  {topFeatures.map((feature, idx: number) => (
                    <tr key={idx} className="border-b border-zinc-100 dark:border-zinc-800 last:border-0 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors">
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
          </div>
        </motion.div>
      </motion.div>
    </>
  );
}