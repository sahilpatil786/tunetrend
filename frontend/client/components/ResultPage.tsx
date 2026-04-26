import React from "react";
import { KeyboardMusic, ArrowLeft } from "lucide-react";
import { motion } from "motion/react";

function GithubIcon() {
  return (
    <a
      href="https://github.com/AI-Mentorship-S26/tunetrend/tree/main"
      target="_blank"
      rel="noreferrer"
      className="text-zinc-800 hover:text-zinc-500 transition-colors mt-2"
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
  analysisData: any;
  onBack: () => void;
}

export default function ResultPage({ analysisData, onBack }: ResultPageProps) {
  // Safe fallbacks in case analysisData is missing
  const score = analysisData?.score ?? 0;
  const tierDesc = analysisData?.tier_desc ?? "Analysis complete.";
  const subscores = analysisData?.subscores ?? {};
  const topFeatures = analysisData?.top_features ?? [];

  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col items-center justify-start gap-8 px-8 md:px-32 lg:px-64 py-12 relative z-10">
      <header className="w-full flex justify-between items-center text-zinc-800/90 shrink-0">
        <div className="flex flex-row gap-3 items-center">
          <h1 className="text-3xl md:text-4xl font-extralight">TUNETREND</h1>
          <KeyboardMusic size={32} />
        </div>
        <GithubIcon />
      </header>

      <div className="w-full flex justify-start items-center -my-2">
        <button 
          onClick={onBack}
          className="h-[44px] w-[44px] bg-black text-white rounded-[14px] hover:bg-zinc-800 transition-colors flex items-center justify-center shrink-0"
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
        <div className="flex flex-col items-center justify-center border border-zinc-200 rounded-3xl p-12 bg-zinc-50/50 shadow-sm relative overflow-hidden">
          <span className="text-sm tracking-widest text-zinc-500 uppercase font-light">Mainstream Probability</span>
          <span className="text-8xl md:text-9xl font-extralight text-zinc-900 my-4">
            {score}<span className="text-4xl text-zinc-400 ml-2">%</span>
          </span>
          <span className="text-zinc-600 font-light tracking-wide text-center max-w-lg">{tierDesc}</span>
        </div>

        {/* METRICS TABLE */}
        <div className="flex flex-col gap-6">
          <h2 className="text-xl md:text-2xl font-light text-zinc-800 tracking-wide uppercase">Song Metrics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(subscores).map(([key, value]) => {
              // Convert keys like 'vocal_presence' to 'Vocal Presence'
              const label = key.replace(/_/g, ' ');
              const val = Math.round(value as number);
              return (
                <div key={key} className="bg-white border border-zinc-200 p-6 rounded-2xl flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow">
                  <span className="text-xs tracking-widest text-zinc-400 uppercase">{label}</span>
                  <div className="flex items-end gap-1">
                    <span className="text-3xl font-light text-zinc-800 leading-none">
                      {val}
                    </span>
                    <span className="text-sm text-zinc-400 mb-0.5">/100</span>
                  </div>
                  {/* Minimalist Progress Bar */}
                  <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden mt-2">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${val}%` }}
                      transition={{ duration: 1.5, delay: 0.2, ease: "easeOut" }}
                      className="h-full bg-zinc-800 rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* HIGHLIGHTS */}
        <div className="flex flex-col gap-6">
          <h2 className="text-xl md:text-2xl font-light text-zinc-800 tracking-wide uppercase">Analysis Highlights</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-zinc-200 p-6 rounded-2xl flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow">
              <span className="text-xs tracking-widest text-zinc-400 uppercase">Strengths</span>
              <ul className="flex flex-col gap-3">
                {analysisData?.strengths?.map((item: string, i: number) => (
                  <li key={i} className="text-zinc-800 font-light flex items-start gap-3">
                    <span className="text-zinc-300 font-medium mt-0.5">+</span>
                    {item}
                  </li>
                ))}
                {(!analysisData?.strengths || analysisData.strengths.length === 0) && (
                  <li className="text-zinc-400 font-light italic">No particular strengths identified.</li>
                )}
              </ul>
            </div>
            
            <div className="bg-white border border-zinc-200 p-6 rounded-2xl flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow">
              <span className="text-xs tracking-widest text-zinc-400 uppercase">Room for Improvement</span>
              <ul className="flex flex-col gap-3">
                {analysisData?.improvements?.map((item: string, i: number) => (
                  <li key={i} className="text-zinc-800 font-light flex items-start gap-3">
                    <span className="text-zinc-300 font-medium mt-0.5">-</span>
                    {item}
                  </li>
                ))}
                {(!analysisData?.improvements || analysisData.improvements.length === 0) && (
                  <li className="text-zinc-400 font-light italic">No major improvements needed.</li>
                )}
              </ul>
            </div>
          </div>
        </div>

        {/* DRIVERS TABLE */}
        <div className="flex flex-col gap-6 mb-12">
          <h2 className="text-xl md:text-2xl font-light text-zinc-800 tracking-wide uppercase">Key Drivers</h2>
          <div className="overflow-hidden border border-zinc-200 rounded-2xl shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200">
                  <th className="p-4 text-xs tracking-widest text-zinc-500 uppercase font-medium">Feature</th>
                  <th className="p-4 text-xs tracking-widest text-zinc-500 uppercase font-medium text-right">Importance</th>
                </tr>
              </thead>
              <tbody className="bg-white">
                {topFeatures.map((feature: any, idx: number) => (
                  <tr key={idx} className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50 transition-colors">
                    <td className="p-4 text-sm text-zinc-800 font-light capitalize">{feature.feature.replace(/_/g, ' ')}</td>
                    <td className="p-4 text-sm text-zinc-600 font-medium text-right">
                      <span className="inline-block bg-zinc-100 px-2 py-1 rounded text-xs text-zinc-700">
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
    </div>
  );
}
