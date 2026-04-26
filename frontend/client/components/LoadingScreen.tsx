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
    <div className="min-h-screen bg-white text-black font-sans flex flex-col items-center justify-center relative overflow-hidden">
      
      {/* 3D VISUAL MUSICAL BUBBLE */}
      <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none">
        <Canvas camera={{ position: [0, 0, 5] }}>
          <ambientLight intensity={1.2} />
          <directionalLight position={[5, 10, 5]} intensity={2} color="#ffffff" />
          <directionalLight position={[-5, -10, -5]} intensity={1} color="#a1a1aa" />
          
          <Sphere args={[1, 64, 64]} scale={1.8}>
            <MeshDistortMaterial
              color="#18181b" // zinc-900
              attach="material"
              distort={0.4}
              speed={4}
              roughness={0.2}
              metalness={0.8}
            />
          </Sphere>
        </Canvas>
      </div>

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
