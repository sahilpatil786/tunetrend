"use client";

import React, { useEffect, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshDistortMaterial, ContactShadows } from "@react-three/drei";
import { motion, AnimatePresence } from "motion/react";
import * as THREE from "three";

// 3D Rhythm Ball Component removed

// Real-time audio visualizer bubble
export function RhythmBubble({ analyser }: { analyser: AnalyserNode | null }) {
  const meshRef = React.useRef<THREE.Mesh>(null!);
  type DistortMaterial = THREE.MeshPhysicalMaterial & {
    distort: number;
    speed?: number;
  };
  const materialRef = React.useRef<any>(null);

  const dataArray = React.useMemo(
    () => (analyser ? new Uint8Array(analyser.frequencyBinCount) : null),
    [analyser]
  );

  useFrame(() => {
    if (analyser && dataArray && meshRef.current && materialRef.current) {
      const material = materialRef.current;

      analyser.getByteFrequencyData(dataArray);

      // --- FREQUENCY ANALYSIS ---
      let bass = 0, mids = 0, highs = 0;
      const bassCount = 6;
      const midCount = 12;
      const highCount = 20;

      for (let i = 0; i < bassCount; i++) bass += dataArray[i];
      bass = bass / (bassCount * 255);

      for (let i = bassCount; i < bassCount + midCount; i++) mids += dataArray[i];
      mids = mids / (midCount * 255);

      for (let i = bassCount + midCount; i < bassCount + midCount + highCount; i++) highs += dataArray[i];
      highs = highs / (highCount * 255);

      // Make transients punchier by raising to a power, and clamp to prevent explosion
      bass = Math.pow(Math.min(1, bass), 1.5);
      highs = Math.pow(Math.min(1, highs), 1.5);

      // --- SCALE (driven heavily by Bass) ---
      // Returned base scale back to normal (0.8) since we reverted the geometry radius to 1
      const targetScale = 0.8 + bass * 0.2;
      meshRef.current.scale.lerp(
        new THREE.Vector3(targetScale, targetScale, targetScale),
        0.3
      );

      // --- DISTORTION (Creates the "spikes", driven by Bass + Highs) ---
      // Tamed target distort significantly to prevent vertex shooting limits
      const targetDistort = 0.15 + (bass * 0.3) + (highs * 0.3);
      material.distort = THREE.MathUtils.lerp(
        material.distort,
        targetDistort,
        0.3
      );

      // --- SPEED (Noise movement) ---
      // Subtle base speed to allow the material noise to swirl (rotating in place smoothly),
      // but spikes instantly on high frequencies to create a jitter effect.
      material.speed = THREE.MathUtils.lerp(
        material.speed ?? 0.1,
        0.3 + highs * 3.0,
        0.2
      );

      // =========================
      // 🎨 COLOR REACTIVITY
      // =========================

      // Base Hue driven by overall energy
      const hue = 220 - (bass * 100 + mids * 100);
      const baseColor = new THREE.Color(`hsl(${hue}, 100%, 60%)`);

      // Subtle shimmer using time
      const time = performance.now() * 0.001;
      const shimmer = new THREE.Color().setRGB(
        0.5 + 0.5 * Math.sin(time + highs * 5),
        0.5 + 0.5 * Math.sin(time + 2 + mids * 5),
        0.5 + 0.5 * Math.sin(time + 4 + bass * 5)
      );

      // Blend base + shimmer
      const finalColor = baseColor.clone().lerp(shimmer, 0.25);

      material.color.lerp(finalColor, 0.15);

      // =========================
      // ✨ GLOW (EMISSIVE)
      // =========================

      material.emissive.lerp(finalColor, 0.1);

      material.emissiveIntensity = THREE.MathUtils.lerp(
        material.emissiveIntensity,
        0.2 + bass * 1.0 + highs * 0.5,
        0.2
      );
    }
  });

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={1.2} />
      <directionalLight position={[5, 10, 5]} intensity={2} color="#ffffff" />
      <directionalLight position={[-5, -10, -5]} intensity={1} color="#a1a1aa" />

      {/* Bubble */}
      <mesh ref={meshRef} position={[0, 0, 0]}>
        {/* Returned geometry back to default radius 1, keeping high resolution for spikes */}
        <sphereGeometry args={[1, 128, 128]} />
        <MeshDistortMaterial
          ref={materialRef}
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={0.2}
          roughness={0.2}
          metalness={0.5}
          distort={0.15}
          speed={0.2}
        />
      </mesh>

      {/* Shadow */}
      <ContactShadows
        position={[0, -2.0, 0]}
        opacity={0.3}
        scale={4}
        blur={2.5}
        far={4}
      />
    </>
  );
}

interface UploadStatisticsProps {
  duration?: number;
  analysisData?: {
    filename?: string;
    tempo_bpm?: number;
    genre?: string;
    tier?: string;
    subscores?: Record<string, number>;
  } | null;
  analyser?: AnalyserNode | null;
  blobGroupRef?: React.RefObject<THREE.Group | null>;
  audioPreviewMessage?: string | null;
  onComplete?: () => void;
}

// --- SUB-COMPONENTS FOR CLEANER ABSTRACTION ---

function TitleAndStats({ step, data }: { step: number; data?: UploadStatisticsProps["analysisData"] }) {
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
      className="absolute w-full px-8 md:px-32 lg:px-64"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: step >= 1 ? 1 : 0, y: step >= 1 ? 0 : 20 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="mb-8"
      >
        <h2 className="text-3xl md:text-5xl font-light text-zinc-900 dark:text-zinc-100 tracking-wide">{filename}</h2>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: step >= 2 ? 1 : 0, y: step >= 2 ? 0 : 20 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="grid grid-cols-3 gap-8"
      >
        <div className="flex flex-col gap-1">
          <span className="text-[10px] tracking-widest text-zinc-500 uppercase">BPM</span>
          <span className="text-2xl font-normal text-zinc-900 dark:text-zinc-100">{bpm}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] tracking-widest text-zinc-500 uppercase">GENRE</span>
          <span className="text-2xl font-normal text-zinc-900 dark:text-zinc-100">{genre}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] tracking-widest text-zinc-500 uppercase">TIER</span>
          <span className="text-xl md:text-2xl font-normal text-zinc-900 dark:text-zinc-100 leading-tight">{tier}</span>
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
      className="absolute w-full px-8 md:px-32 lg:px-64 flex flex-col gap-2"
    >
      <span className="text-[10px] md:text-xs tracking-widest text-zinc-500 uppercase font-light text-2xl">
        {label}
      </span>
      <span className="text-6xl md:text-8xl font-light text-zinc-900 dark:text-zinc-100 text-24">
        {value}
      </span>
    </motion.div>
  );
}

const gradients = [
  // Low intensity
  "from-blue-300/10 via-purple-200/5",
  "from-pink-300/10 via-rose-200/5",
  "from-purple-300/10 via-fuchsia-200/5",
  "from-red-300/10 via-orange-200/5",
  "from-orange-300/10 via-amber-200/5",

  // Medium intensity
  "from-blue-400/20 via-indigo-300/10",
  "from-pink-400/20 via-fuchsia-300/10",
  "from-purple-400/20 via-violet-300/10",
  "from-red-400/20 via-rose-300/10",
  "from-orange-400/20 via-red-300/10",

  // High intensity (but much more subtle now)
  "from-blue-500/30 via-purple-400/15",
  "from-pink-500/30 via-purple-400/15",
  "from-purple-500/30 via-fuchsia-400/15",
  "from-red-500/30 via-orange-400/15",
  "from-orange-500/30 via-amber-400/15"
];

export default function UploadStatistics({
  duration = 8000,
  analysisData,
  analyser,
  blobGroupRef,
  audioPreviewMessage,
  onComplete
}: UploadStatisticsProps) {
  const [step, setStep] = useState(0);
  const [colorIndex, setColorIndex] = useState(() => Math.floor(Math.random() * gradients.length));

  // Cycle through colors to create a pulsing intensity/hue change
  useEffect(() => {
    if (step >= 1) {
      const interval = setInterval(() => {
        setColorIndex((prev) => (prev + 1) % gradients.length);
      }, 3000); // Crossfade every 3 seconds
      return () => clearInterval(interval);
    }
  }, [step]);

  const subscores = analysisData?.subscores || {};
  const features = analysisData ? [
    { label: "Vocal Presence", value: `${Math.round(subscores.vocal_presence || 0)}%` },
    { label: "Danceability", value: `${Math.round(subscores.danceability || 0)}%` },
    { label: "Energy", value: `${Math.round(subscores.energy || 0)}%` },
  ] : [
    { label: "Vocal Presence", value: "78%" },
    { label: "Danceability", value: "85%" },
    { label: "Energy", value: "92%" }
  ];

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
    <div className="relative w-full h-screen overflow-hidden font-sans text-zinc-900 dark:text-zinc-100">

      {/* 2. BASE BLUR (Always there, just blurs) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: step >= 1 ? 1 : 0 }}
        transition={{ duration: 1, ease: "easeOut" }}
        className="absolute bottom-0 w-full h-[60vh] backdrop-blur-md z-0 pointer-events-none"
        style={{ WebkitMaskImage: "linear-gradient(to top, black 40%, transparent)", maskImage: "linear-gradient(to top, black 40%, transparent)" }}
      />

      {/* 2.5 COLOR OVERLAYS (Crossfading colors/intensities) */}
      <div className="absolute bottom-0 w-full h-[60vh] z-0 pointer-events-none">
        {gradients.map((gradientStr, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0 }}
            animate={{ opacity: step >= 1 && colorIndex === i ? 1 : 0 }}
            transition={{ duration: 2, ease: "easeInOut" }}
            className={`absolute inset-0 bg-gradient-to-t ${gradientStr} to-transparent`}
            style={{ WebkitMaskImage: "linear-gradient(to top, black 40%, transparent)", maskImage: "linear-gradient(to top, black 40%, transparent)" }}
          />
        ))}
      </div>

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
        {audioPreviewMessage && (
          <div className="px-8 md:px-32 lg:px-64 pt-6">
            <p className="max-w-2xl text-xs font-light uppercase tracking-[0.2em] text-zinc-500">
              {audioPreviewMessage}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
