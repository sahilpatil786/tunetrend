"use client";

import React, { useEffect, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { motion } from "motion/react";
import * as THREE from "three";

// 3D Grid Ball Component
function GridBall() {
  const meshRef = React.useRef<THREE.Mesh>(null!);

  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.x += delta * 0.1;
      meshRef.current.rotation.y += delta * 0.15;
      
      // Subtle pulse simulating an audio visualizer
      const scale = 1 + Math.sin(state.clock.elapsedTime * 2) * 0.05;
      meshRef.current.scale.set(scale, scale, scale);
    }
  });

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[2, 24, 24]} />
      <meshBasicMaterial color="#a1a1aa" wireframe={true} transparent opacity={0.6} />
    </mesh>
  );
}

interface UploadStatisticsProps {
  totalDuration?: number; // Configurable duration in ms for the full sequence
}

export function UploadStatistics({ totalDuration = 10000 }: UploadStatisticsProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    // Split the duration into 3 phases:
    // 0: Initial Grid Ball
    // 1: Show Title
    // 2: Show Stats
    const stepDuration = totalDuration / 3;

    const timer1 = setTimeout(() => setStep(1), stepDuration);
    const timer2 = setTimeout(() => setStep(2), stepDuration * 2);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [totalDuration]);

  return (
    <div className="min-h-screen bg-white text-black font-sans relative flex flex-col items-center justify-center p-8">
      
      {/* 3D Grid Ball */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1 }}
        className="w-64 h-64 md:w-80 md:h-80"
      >
        <Canvas camera={{ position: [0, 0, 5] }}>
          <GridBall />
        </Canvas>
      </motion.div>

      {/* Content Container (placed to match image layout) */}
      <div className="w-full max-w-2xl mt-16 md:mt-24 pl-4">
        
        {/* Title */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: step >= 1 ? 1 : 0, y: step >= 1 ? 0 : 20 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="mb-8"
        >
          <h2 className="text-3xl md:text-4xl font-light text-zinc-900 tracking-wide">Untitled.wav</h2>
        </motion.div>

        {/* Statistics Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: step >= 2 ? 1 : 0, y: step >= 2 ? 0 : 20 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="grid grid-cols-3 gap-8"
        >
          <div className="flex flex-col gap-1">
            <span className="text-[10px] tracking-widest text-zinc-400 uppercase">BPM</span>
            <span className="text-2xl font-normal text-zinc-900">128</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] tracking-widest text-zinc-400 uppercase">GENRE</span>
            <span className="text-2xl font-normal text-zinc-900">RnB</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] tracking-widest text-zinc-400 uppercase">KEY</span>
            <span className="text-2xl font-normal text-zinc-900">Fmaj</span>
          </div>
        </motion.div>

      </div>
    </div>
  );
}
