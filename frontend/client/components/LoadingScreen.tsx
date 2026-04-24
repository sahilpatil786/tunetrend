import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";

const loadingSteps = [
  "Analyzing Track...",
  "Extracting Features...",
  "Determining Popularity Score...",
  "Done!"
];

interface LoadingScreenProps {
  onComplete: () => void;
}

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (currentStep < loadingSteps.length - 1) {
      // 7 seconds total for 4 steps (3 transitions)
      // Dividing evenly: 7000 / 4 = 1750ms per step
      const timer = setTimeout(() => {
        setCurrentStep((prev) => prev + 1);
      }, 1750);
      return () => clearTimeout(timer);
    } else {
      // Wait a moment on "Done!" before transitioning to the statistics screen
      const timer = setTimeout(() => {
        onComplete();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [currentStep, onComplete]);

  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col items-start justify-start gap-12 px-64 py-36">
      <div className="w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
            className="text-3xl md:text-4xl text-black font-normal tracking-wide"
          >
            {loadingSteps[currentStep]}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
