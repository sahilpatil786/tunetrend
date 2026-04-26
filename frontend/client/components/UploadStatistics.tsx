"use client";

import React, { useEffect, useState, Suspense } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { MeshDistortMaterial, ContactShadows, useGLTF, useAnimations } from "@react-three/drei";
import { motion, AnimatePresence } from "motion/react";
import * as THREE from "three";

// 3D Rhythm Ball Component removed

// Dynamically fetched 3D Genre Model from S3
function GenreModel({ url }: { url: string }) {
  const { scene, animations } = useGLTF(url);
  const { actions, names } = useAnimations(animations, scene);
  const meshRef = React.useRef<THREE.Group>(null!);

  useEffect(() => {
    // Automatically play all embedded animations the 3D model comes with
    names.forEach((name) => {
      actions[name]?.reset().fadeIn(0.5).play();
    });
  }, [actions, names]);

  // Rotation removed as requested

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 5, 5]} intensity={10} color="#ffffff" />
      <directionalLight position={[-5, 5, -5]} intensity={5} color="#FD1D1D" />

      <group ref={meshRef}>
        {/* Scaled down significantly from 2.5 to 0.8 so it doesn't overwhelm the screen */}
        <primitive object={scene} scale={4.5} position={[0, -1.5, 0]} />
      </group>

      <ContactShadows position={[0, -2.5, 0]} opacity={0.3} scale={10} blur={2.5} far={4} />
    </>
  );
}

interface UploadStatisticsProps {
  duration?: number;
  analysisData?: any;
  onComplete?: () => void;
}

// --- SUB-COMPONENTS FOR CLEANER ABSTRACTION ---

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
      className="absolute w-full px-64"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: step >= 1 ? 1 : 0, y: step >= 1 ? 0 : 20 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="mb-8"
      >
        <h2 className="text-3xl md:text-5xl font-light text-zinc-900 tracking-wide">{filename}</h2>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: step >= 2 ? 1 : 0, y: step >= 2 ? 0 : 20 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="grid grid-cols-3 gap-8"
      >
        <div className="flex flex-col gap-1">
          <span className="text-[10px] tracking-widest text-zinc-500 uppercase">BPM</span>
          <span className="text-2xl font-normal text-zinc-900">{bpm}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] tracking-widest text-zinc-500 uppercase">GENRE</span>
          <span className="text-2xl font-normal text-zinc-900">{genre}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] tracking-widest text-zinc-500 uppercase">TIER</span>
          <span className="text-xl md:text-2xl font-normal text-zinc-900 leading-tight">{tier}</span>
        </div>
      </motion.div>
    </motion.div>
  );
}

function FadingFeature({ label, value, step }: { label: string; value: string; step: number }) {
  return (
    <motion.div
      key={`feature-${step}`}
      initial={{ opacity: 0, y: 15, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: -15, filter: "blur(8px)" }}
      transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
      className="absolute w-full px-64 flex flex-col gap-2"
    >
      <span className="text-[10px] md:text-xs tracking-widest text-zinc-500 uppercase font-light text-2xl">
        {label}
      </span>
      <span className="text-6xl md:text-8xl font-light text-zinc-900 text-24">
        {value}
      </span>
    </motion.div>
  );
}

// --- MAIN EXPORT ---

export default function UploadStatistics({
  duration = 8000,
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

  const genreStr = (analysisData?.genre || "electronic").toLowerCase().replace(" ", "");
  const baseUrl = process.env.NEXT_PUBLIC_S3_BASE_URL || "https://your-bucket-name.s3.amazonaws.com";
  const modelUrl = `${baseUrl}/${genreStr}/${genreStr}4.glb`;

  useEffect(() => {
    const introDuration = duration * 0.4;
    const featureDuration = (duration * 0.6) / 3;

    const timer1 = setTimeout(() => setStep(1), introDuration * 0.25);
    const timer2 = setTimeout(() => setStep(2), introDuration * 0.50);
    const timer3 = setTimeout(() => setStep(3), introDuration);
    const timer4 = setTimeout(() => setStep(4), introDuration + featureDuration);
    const timer5 = setTimeout(() => setStep(5), introDuration + featureDuration * 2);

    const timer6 = setTimeout(() => {
      if (onComplete) onComplete();
    }, duration);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
      clearTimeout(timer5);
      clearTimeout(timer6);
    };
  }, [duration, onComplete]);

  return (
    <div className="relative w-full h-screen bg-white text-white font-sans overflow-hidden">

      {/* 1. FULL SCREEN CANVAS (BACKGROUND) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.5 }}
        className="absolute inset-0 z-0"
      >
        <Canvas camera={{ position: [0, 0, 5], fov: 60 }}>
          <Suspense fallback={null}>
            <GenreModel url={modelUrl} />
          </Suspense>
        </Canvas>
      </motion.div>

      {/* 2. SUBTLE BLUR OVERLAY FOR TEXT CONTRAST */}
      <div
        className="absolute bottom-0 w-full h-[60vh] bg-white/30 backdrop-blur-md z-0 pointer-events-none"
        style={{ WebkitMaskImage: "linear-gradient(to top, black 40%, transparent)", maskImage: "linear-gradient(to top, black 40%, transparent)" }}
      />

      {/* 3. EXACT OVERLAY (FOREGROUND) */}
      <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-end pb-24">
        <div className="w-full relative h-48">
          <AnimatePresence>
            {step < 3 && <TitleAndStats step={step} data={analysisData} />}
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
    </div>
  );
}
