"use client";

import React, { useEffect, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { MeshDistortMaterial, ContactShadows } from "@react-three/drei";
import { motion, AnimatePresence } from "motion/react";
import * as THREE from "three";

// 3D Rhythm Ball Component
function RhythmBall() {
  const materialRef = React.useRef<any>(null!);
  const meshRef = React.useRef<THREE.Mesh>(null!);

  useFrame((state, delta) => {
    if (materialRef.current) {
      // Simulate a rhythmic pulse using a sine wave
      const rhythm = 1 + Math.sin(state.clock.elapsedTime * 4) * 0.5;
      materialRef.current.speed = rhythm * 3;
      materialRef.current.distort = 0.3 + rhythm * 0.15;
    }
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.6;
      meshRef.current.rotation.x += delta * 0.4;
    }
  });

  return (
    <>
      {/* Lighting for the gradient effect */}
      <ambientLight intensity={.3} />
      <directionalLight position={[5, 5, 5]} intensity={12} color="#833AB4" /> {/* Purple */}
      <directionalLight position={[-5, 5, -5]} intensity={12} color="#FD1D1D" /> {/* Pink */}
      <directionalLight position={[0, -5, 5]} intensity={12} color="#FCB045" /> {/* Blue */}

      <mesh ref={meshRef}>
        <sphereGeometry args={[1.8, 128, 128]} />
        <MeshDistortMaterial
          ref={materialRef}
          color="#f4f4f5"
          roughness={0.9} // High roughness for a softer, organic look
          metalness={0.1}
          wireframe={false}
        />
      </mesh>

      {/* Ground Shadow */}
      <ContactShadows
        position={[0, -2.5, 0]}
        opacity={0.2}
        scale={10}
        blur={2}
        far={4}
      />
    </>
  );
}

interface UploadStatisticsProps {
  introDuration?: number; // How long the Title + Basic Stats are shown combined
  featureDuration?: number; // How long each individual feature is shown
  analysisData?: any; // Data from backend
  onComplete?: () => void;
}

// --- SUB-COMPONENTS FOR CLEANER ABSTRACTION ---

// Renders the initial title and the basic stats (BPM, Genre, Key/Tier)
function TitleAndStats({ step, data }: { step: number; data?: any }) {
  const filename = data?.filename || "Untitled.wav";
  const bpm = data?.tempo_bpm ? Math.round(data.tempo_bpm) : "—";
  const genre = data?.genre ? data.genre.toUpperCase() : "—";
  const tier = data?.tier || "—";

  return (
    <motion.div
      key="intro-sequence"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, y: -20, filter: "blur(4px)" }}
      transition={{ duration: 1, ease: "easeInOut" }}
      className="absolute w-full"
    >
      {/* Title */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: step >= 1 ? 1 : 0, y: step >= 1 ? 0 : 20 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="mb-8"
      >
        <h2 className="text-3xl md:text-4xl font-light text-zinc-900 tracking-wide">{filename}</h2>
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
          <span className="text-2xl font-normal text-zinc-900">{bpm}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] tracking-widest text-zinc-400 uppercase">GENRE</span>
          <span className="text-2xl font-normal text-zinc-900">{genre}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] tracking-widest text-zinc-400 uppercase">TIER</span>
          <span className="text-xl md:text-2xl font-normal text-zinc-900 leading-tight">{tier}</span>
        </div>
      </motion.div>
    </motion.div>
  );
}

// Renders the single fading feature (e.g. Danceability, Energy, Loudness)
function FadingFeature({ label, value, step }: { label: string; value: string; step: number }) {
  return (
    <motion.div
      key={`feature-${step}`}
      initial={{ opacity: 0, y: 15, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: -15, filter: "blur(8px)" }}
      transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
      className="absolute w-full flex flex-col gap-2"
    >
      <span className="text-[10px] md:text-xs tracking-widest text-zinc-500 uppercase font-light text-2xl">
        {label}
      </span>
      <span className="text-6xl md:text-7xl font-light text-zinc-900 text-24">
        {value}
      </span>
    </motion.div>
  );
}

// --- MAIN EXPORT ---

export default function UploadStatistics({
  introDuration = 4000,
  featureDuration = 3000,
  analysisData,
  onComplete
}: UploadStatisticsProps) {
  const [step, setStep] = useState(0);

  const subscores = analysisData?.subscores || {};
  const features = analysisData ? [
    { label: "Overall Score", value: `${analysisData.score || 0}%` },
    { label: "Danceability", value: `${subscores.danceability || 0}%` },
    { label: "Energy", value: `${subscores.energy || 0}%` },
  ] : [
    { label: "Danceability", value: "85%" },
    { label: "Energy", value: "92%" },
    { label: "Loudness", value: "-4.2 dB" }
  ];

  useEffect(() => {
    // Phase 1 & 2: Show title at 25% of intro, then stats at 50% of intro
    const timer1 = setTimeout(() => setStep(1), introDuration * 0.25);
    const timer2 = setTimeout(() => setStep(2), introDuration * 0.50);

    // Phase 3: Fade out intro, show Feature 1 (Danceability)
    const timer3 = setTimeout(() => setStep(3), introDuration);

    // Phase 4: Show Feature 2 (Energy)
    const timer4 = setTimeout(() => setStep(4), introDuration + featureDuration);

    // Phase 5: Show Feature 3 (Loudness)
    const timer5 = setTimeout(() => setStep(5), introDuration + featureDuration * 2);

    // Phase 6: Transition to final ResultPage
    const timer6 = setTimeout(() => {
      if (onComplete) onComplete();
    }, introDuration + featureDuration * 3);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
      clearTimeout(timer5);
      clearTimeout(timer6);
    };
  }, [introDuration, featureDuration, onComplete]);

  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col items-center justify-between px-64 py-12">

      {/* Top spacer to balance the bottom content and perfectly center the grid ball */}
      <div className="w-full h-48 pointer-events-none shrink-0"></div>

      {/* ========================================================================= */}
      {/* 1. WHERE THE GRID BALL OVERLAYS (CENTERED)                                */}
      {/* ========================================================================= */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1 }}
        className="w-64 h-64 md:w-80 md:h-116 shrink-0"
      >
        <Canvas camera={{ position: [0, 0, 5], fov: 80 }}>
          <RhythmBall />
        </Canvas>
      </motion.div>

      {/* ========================================================================= */}
      {/* 2. WHERE THE FEATURES OVERLAY (BOTTOM LEFT CORNER ALIGNMENT)              */}
      {/* ========================================================================= */}
      <div className="w-full h-48 relative shrink-0">
        <AnimatePresence>

          {/* Phase 1 & 2: Initial Sequence */}
          {step < 3 && <TitleAndStats step={step} data={analysisData} />}

          {/* Phase 3, 4, & 5: Fading Features */}
          {step >= 3 && step <= 5 && (
            <FadingFeature
              step={step}
              label={features[step - 3].label}
              value={features[step - 3].value}
            />
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
