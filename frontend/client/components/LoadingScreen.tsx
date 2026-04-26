import React, { useEffect } from "react";
import { motion } from "motion/react";
import { Canvas } from "@react-three/fiber";
import { Sphere, MeshDistortMaterial } from "@react-three/drei";

interface LoadingScreenProps {
  onComplete: () => void;
  duration?: number;
}

export function LoadingScreen({ onComplete, duration = 4000 }: LoadingScreenProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, duration);
    return () => clearTimeout(timer);
  }, [onComplete, duration]);

  return (
    <div className="min-h-screen text-black font-sans flex flex-col items-center justify-center relative overflow-hidden">


      {/* SUBTLE TEXT */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        className="z-10 absolute bottom-32 text-xs md:text-sm text-zinc-500 font-light tracking-[0.3em] text-center uppercase"
      >
        ANALYZING TRACK
      </motion.div>
    </div>
  );
}
