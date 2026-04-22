import React from "react";

interface HomePageProps {
  onUpload: () => void;
}

export function HomePage({ onUpload }: HomePageProps) {
  return (
    <div className="min-h-screen bg-white text-black font-sans relative">
      {/* Header */}
      <header className="p-8 md:p-12 flex justify-between items-start">
        <div>
          <div className="flex items-center gap-4 mb-5">
            <h1 className="text-4xl md:text-5xl font-light tracking-wide text-zinc-800">TUNETREND</h1>
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-zinc-800"
            >
              <rect x="2" y="6" width="20" height="12" rx="2" />
              <path d="M6 12v6" />
              <path d="M10 12v6" />
              <path d="M14 12v6" />
              <path d="M18 12v6" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M6 8h.01" />
              <path d="M10 8h.01" />
              <path d="M14 8h.01" />
              <path d="M18 8h.01" />
            </svg>
          </div>
          <div className="text-[10px] md:text-xs tracking-[0.15em] text-zinc-500 flex flex-col gap-1.5 font-light">
            <p>AUDIO ANALYSIS &amp; FEATURE EXTRACTION</p>
            <p>AUDIO ANALYSIS &amp; FEATURE EXTRACTION</p>
            <p>AUDIO ANALYSIS &amp; FEATURE EXTRACTION</p>
          </div>
        </div>

        {/* Github icon */}
        <a
          href="#"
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
      </header>

      {/* Main Content */}
      <main className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full px-4">
        <div className="flex justify-center">
          <button 
            onClick={onUpload}
            className="flex items-center justify-center gap-3 w-64 py-3.5 rounded-full border border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300 transition-all text-sm font-medium tracking-widest text-zinc-800 bg-white shadow-[0_2px_8px_-4px_rgba(0,0,0,0.05)]"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v14" />
              <path d="M7 8l5-5 5 5" />
              <path d="M5 21h14" />
            </svg>
            UPLOAD
          </button>
        </div>
      </main>
    </div>
  );
}
