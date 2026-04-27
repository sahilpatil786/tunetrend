"use client";

import { CircleHelp, KeyboardMusic, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { createPortal } from "react-dom";

export function TuneTrendInfo() {
  const [isOpen, setIsOpen] = useState(false);

  const modal = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 px-4 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            onClick={(event) => event.stopPropagation()}
            className="relative z-[10000] w-full max-w-2xl rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-2xl"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100">
                  <KeyboardMusic size={20} />
                </div>
                <div>
                  <h2 className="text-xl font-light tracking-wide text-zinc-900 dark:text-zinc-100">What Is TuneTrend?</h2>
                  <p className="text-sm font-light text-zinc-500 dark:text-zinc-400">
                    A genre-aware audio analysis tool that estimates how strongly a track resembles high-performing songs in a trained dataset.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 transition-all hover:border-zinc-300 dark:hover:border-zinc-600 hover:text-zinc-900 dark:hover:text-zinc-100 hover:shadow-[0_0_24px_-12px_rgba(24,24,27,0.35)]"
                aria-label="Close FAQ"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800 p-4">
                <h3 className="mb-2 text-sm font-medium uppercase tracking-[0.18em] text-zinc-900 dark:text-zinc-100">How it works</h3>
                <p className="text-sm font-light leading-6 text-zinc-600 dark:text-zinc-400">
                  TuneTrend extracts audio features like tempo, energy, timbre, harmony, and dynamics from your upload, then compares them against a genre-specific model.
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800 p-4">
                <h3 className="mb-2 text-sm font-medium uppercase tracking-[0.18em] text-zinc-900 dark:text-zinc-100">What the score means</h3>
                <p className="text-sm font-light leading-6 text-zinc-600 dark:text-zinc-400">
                  The score is a percentile-style estimate of how your track’s audio profile compares with tracks used to train that genre model. It is not measuring artistic quality or guaranteed future success.
                </p>
              </div>

              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800 p-4">
                <h3 className="mb-2 text-sm font-medium uppercase tracking-[0.18em] text-zinc-900 dark:text-zinc-100">Closest match</h3>
                <p className="text-sm font-light leading-6 text-zinc-600 dark:text-zinc-400">
                  When the trained model includes reference track metadata, TuneTrend also surfaces the dataset song whose feature profile is most similar to your upload.
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-700 p-4 text-sm font-light leading-6 text-zinc-500 dark:text-zinc-400">
              Genre options only appear after a model has been trained for them. If you do not see a genre, its model is not ready yet.
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.2em] text-zinc-600 dark:text-zinc-400 transition-all hover:border-zinc-300 dark:hover:border-zinc-600 hover:text-zinc-900 dark:hover:text-zinc-100 hover:shadow-[0_0_26px_-12px_rgba(24,24,27,0.38)]"
      >
        <CircleHelp size={14} />
        FAQ
      </button>
      {typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}
