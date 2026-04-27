"use client";

import React, { useState, useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowUpFromLine, KeyboardMusic, Check } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { TuneTrendInfo } from "@/components/TuneTrendInfo";


interface HomePageProps {
  onUpload: (file: File) => void;
}

function ActionBtn({ onClick, text, icon: Icon, variant = "outline" }: { onClick: () => void; text: string; icon?: LucideIcon; variant?: "outline" | "primary" }) {
  const baseStyle = "flex items-center justify-center gap-3 w-64 py-3 rounded-full transition-all font-medium tracking-widest text-sm shadow-[0_2px_8px_-4px_rgba(0,0,0,0.05)] hover:shadow-[0_0_30px_-12px_rgba(24,24,27,0.42)]";
  const variants = {
    outline: "border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-600",
    primary: "border border-zinc-800 dark:border-zinc-200 bg-zinc-800 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-200 hover:border-zinc-700 dark:hover:border-zinc-300"
  };

  return (
    <button
      onClick={onClick}
      className={`${baseStyle} ${variants[variant]}`}
    >
      {Icon && <Icon size={16} />}
      {text}
    </button>
  );
}

function GithubIcon() {
  return <a
    href="https://github.com/AI-Mentorship-S26/tunetrend/tree/main"
    target="_blank"
    className="mt-2 text-zinc-800 dark:text-zinc-200 transition-all hover:text-zinc-500 dark:hover:text-zinc-400 hover:drop-shadow-[0_0_18px_rgba(24,24,27,0.28)]"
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
}

const POPUP_MESSAGES = [
  "AUDIO ANALYSIS & FEATURE EXTRACTION",
  "PREDICTING MAINSTREAM POTENTIAL",
  "CALCULATING POPULARITY SCORE",
  "IDENTIFYING GENRE TRENDS",
  "MEASURING DANCEABILITY & ENERGY",
  "DEEP AUDIO METRICS",
  "ALGORITHMIC HIT DETECTION",
  "RHYTHM & TEMPO TRACKING"
];

const SUPPORTED_AUDIO_FORMATS = ".wav,.mp3,.flac,.ogg,.m4a";

function PopUpText({ x, y, message, opacity }: { x: number; y: number; message: string; opacity: number }) {
  return (
    <div
      className="absolute pointer-events-none"
      style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)' }}
    >
      <motion.div
        initial={{ opacity: 0, filter: "blur(4px)", y: 10 }}
        animate={{ opacity: opacity, filter: "blur(0px)", y: 0 }}
        exit={{ opacity: 0, filter: "blur(4px)", y: -10 }}
        transition={{ duration: 1, ease: "easeInOut" }}
        className="flex flex-col gap-1 whitespace-nowrap text-center text-[8px] font-light tracking-[0.2em] text-zinc-800 dark:text-zinc-200 md:text-[10px]"
      >
        <p>{message}</p>
        <p>{message}</p>
        <p>{message}</p>
      </motion.div>
    </div>
  );
}

function Spacer({
  isActive,
  popupData
}: {
  isActive: boolean;
  popupData: { x: number; y: number; message: string; opacity: number; isImage?: boolean };
}) {
  return (
    <div className="w-full h-full grow relative pointer-events-none z-0">
      <AnimatePresence>
        {isActive && (
          popupData.isImage ? (
            <div
              className="absolute pointer-events-none"
              style={{ left: `${popupData.x}%`, top: `${popupData.y}%`, transform: 'translate(-50%, -50%)' }}
            >
              <motion.img
                src="/bongo-cat-cat.gif"
                alt="bongo cat"
                initial={{ opacity: 0, filter: "blur(4px)", y: 10 }}
                animate={{ opacity: popupData.opacity, filter: "blur(0px)", y: 0 }}
                exit={{ opacity: 0, filter: "blur(4px)", y: -10 }}
                transition={{ duration: 1, ease: "easeInOut" }}
                className="w-16 h-16 md:w-24 md:h-24 object-contain mix-blend-multiply"
              />
            </div>
          ) : (
            <PopUpText
              x={popupData.x}
              y={popupData.y}
              message={popupData.message}
              opacity={popupData.opacity}
            />
          )
        )}
      </AnimatePresence>
    </div>
  );
}

export function HomePage({ onUpload }: HomePageProps) {
  const [activeSpacer, setActiveSpacer] = useState<"top" | "bottom" | null>(null);
  const [popupData, setPopupData] = useState({ x: 50, y: 50, message: "", opacity: 0.5, isImage: false });
  const [hasUploaded, setHasUploaded] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setHasUploaded(true);
      setError(null);
    }
  };

  const handleConfirmUpload = () => {
    if (selectedFile) {
      onUpload(selectedFile);
    }
  };

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const frequencyMs = 3000;
    const minOpacity = 0.3;
    const maxOpacity = 0.8;

    const triggerPopup = () => {
      // Pick random message
      const randomMsg = POPUP_MESSAGES[Math.floor(Math.random() * POPUP_MESSAGES.length)];
      // Random opacity within the configurable range
      const randomOpacity = minOpacity + Math.random() * (maxOpacity - minOpacity);

      const isImage = Math.random() < 0.15; // 15% chance to show the cat

      setPopupData({
        x: 15 + Math.random() * 70,
        y: 15 + Math.random() * 70,
        message: randomMsg,
        opacity: randomOpacity,
        isImage
      });

      // Pick randomly whether to show in the top or bottom spacer
      setActiveSpacer(Math.random() > 0.5 ? "top" : "bottom");

      // Hide after 2 seconds
      setTimeout(() => {
        setActiveSpacer(null);
      }, 2000);

      // Schedule next trigger
      timeoutId = setTimeout(triggerPopup, frequencyMs + Math.random() * frequencyMs);
    };

    // Start initial loop
    timeoutId = setTimeout(triggerPopup, 1000 + Math.random() * 2000);

    return () => clearTimeout(timeoutId);
  }, []);

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-black dark:text-white font-sans flex flex-col items-center justify-center gap-12 px-8 py-12 md:px-32 lg:px-64">
      <header className="relative z-10 flex w-full items-center justify-between text-zinc-800/90 dark:text-zinc-100/90">
        <div className="flex flex-row gap-3 items-center">
          <h1 className="text-3xl md:text-4xl font-extralight">TUNETREND</h1>
          <KeyboardMusic size={32} />
          <TuneTrendInfo />
        </div>
        <GithubIcon />
      </header>
      <Spacer isActive={activeSpacer === "top"} popupData={popupData} />

      <div className="flex flex-col gap-4 z-10 relative items-center">
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          accept={SUPPORTED_AUDIO_FORMATS}
          className="hidden" 
        />
        {!hasUploaded ? (
          <ActionBtn onClick={handleFileClick} text="UPLOAD" icon={ArrowUpFromLine} />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col gap-4 items-center"
          >
            {selectedFile && <p className="text-sm font-light text-zinc-600">{selectedFile.name}</p>}
            <ActionBtn onClick={handleFileClick} text="REUPLOAD" icon={ArrowUpFromLine} />
            <ActionBtn 
              onClick={handleConfirmUpload} 
              text="CONFIRM" 
              icon={Check} 
              variant="primary" 
            />
            {error && <p className="text-red-500 text-xs">{error}</p>}
          </motion.div>
        )}
      </div>

      <Spacer isActive={activeSpacer === "bottom"} popupData={popupData} />
    </div>
  );
}
