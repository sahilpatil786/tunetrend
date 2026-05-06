"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { animate } from "motion/react";
import GenreSelection from "@/components/GenreSelection";
import { HomePage } from "@/components/HomePage";
import { LoadingScreen } from "@/components/LoadingScreen";

import ResultPage from "@/components/ResultPage";
import UploadStatistics, { RhythmBubble } from "@/components/UploadStatistics";
import { ThemeToggle } from "@/components/ThemeToggle";

type AppState = "home" | "genre" | "loading" | "stats" | "result";

type ClosestMatch = {
  name?: string;
  artist?: string;
  track_id?: string | null;
  track_url?: string | null;
  audio_url?: string | null;
  listens_per_day?: number;
  similarity?: number;
};

type AnalysisData = {
  filename?: string;
  genre?: string;
  score?: number;
  tier?: string;
  tier_desc?: string;
  tier_color?: string;
  tempo_bpm?: number;
  subscores?: Record<string, number>;
  strengths?: string[];
  improvements?: string[];
  top_features?: Array<{ feature: string; importance: number }>;
  closest_match?: ClosestMatch | null;
};

type AudioPreviewState = {
  available: boolean;
  message: string | null;
};

function getAudioMimeCandidates(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase();
  const candidates = new Set<string>();

  if (file.type) candidates.add(file.type);
  if (extension === "m4a") candidates.add("audio/mp4");
  if (extension === "mp3") candidates.add("audio/mpeg");
  if (extension === "wav") candidates.add("audio/wav");
  if (extension === "ogg") candidates.add("audio/ogg");
  if (extension === "flac") candidates.add("audio/flac");

  return [...candidates];
}

function browserCanPlayFile(file: File) {
  const probe = document.createElement("audio");
  const mimeCandidates = getAudioMimeCandidates(file);

  if (mimeCandidates.length === 0) {
    return true;
  }

  return mimeCandidates.some((mime) => probe.canPlayType(mime) !== "");
}

function createAudioElement(file: File, url: string) {
  return new Promise<HTMLAudioElement>((resolve, reject) => {
    const audio = new Audio();

    const cleanup = () => {
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("error", handleError);
    };

    const handleLoadedMetadata = () => {
      cleanup();
      resolve(audio);
    };

    const handleError = () => {
      cleanup();
      reject(new Error("Unsupported audio source"));
    };

    audio.preload = "metadata";
    audio.crossOrigin = "anonymous";
    audio.loop = true;
    audio.volume = 0;
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("error", handleError);
    audio.src = url;
    audio.load();
  });
}

function fadeOutAudio(audio: HTMLAudioElement, duration = 1200, onDone?: () => void) {
  const startVol = audio.volume;
  const startTime = performance.now();

  const tick = () => {
    const progress = Math.min((performance.now() - startTime) / duration, 1);
    // ease-out-cubic: drops quickly then tapers to silence naturally
    const eased = 1 - Math.pow(1 - progress, 3);
    audio.volume = startVol * (1 - eased);

    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      audio.volume = 0;
      audio.pause();
      onDone?.();
    }
  };

  requestAnimationFrame(tick);
}

// ── GLOBAL 3D RIG ──
// Orchestrates the Dolly Zoom camera effect
function DollyZoomRig({ appState }: { appState: string }) {
  const { camera } = useThree();

  useEffect(() => {
    if (appState === "result") {
      // Start zoomed in, slowly pull back to z=5.5 over 1.8s (matching entryBlobScale)
      camera.position.z = 5.0;
      const camControls = animate(5.0, 5.5, {
        duration: 1.8,
        ease: [0.22, 1, 0.36, 1],
        onUpdate: (v) => { camera.position.z = v; }
      });
      return () => camControls.stop();
    } else {
      // For home, genre, loading, and stats, remain static
      camera.position.z = 5.0;
    }
  }, [appState, camera]);

  return null;
}

export default function Home() {
  const [appState, setAppState] = useState<AppState>("home");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null);
  const [uiDuration, setUiDuration] = useState(12000);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [audioPreview, setAudioPreview] = useState<AudioPreviewState>({ available: true, message: null });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  
  const blobGroupRef = useRef<THREE.Group>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  // Dedicated effect: fade out and clean up audio when returning to home or genre
  useEffect(() => {
    if (appState === "home" || appState === "genre") {
      if (audioRef.current && !audioRef.current.paused) {
        fadeOutAudio(audioRef.current, 1200, () => {
          if (audioRef.current) {
            audioRef.current.src = "";
            audioRef.current = null;
          }
          if (audioContextRef.current) {
            audioContextRef.current.close().catch(() => undefined);
            audioContextRef.current = null;
          }
          if (objectUrlRef.current) {
            URL.revokeObjectURL(objectUrlRef.current);
            objectUrlRef.current = null;
          }
          setAnalyser(null);
        });
      }
      setAudioPreview({ available: true, message: null });
    }
  }, [appState]);

  useEffect(() => {
    let isActive = true;

    if (appState === "loading" && selectedFile) {
      const startAudio = async () => {
        const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

        let detectedHookTime = 0;
        let targetUiDurationSeconds = 12;

        try {
          if (AudioContextClass) {
            const offlineCtx = new AudioContextClass();
            try {
              const arrayBuffer = await selectedFile.arrayBuffer();
              const audioBuffer = await offlineCtx.decodeAudioData(arrayBuffer.slice(0));

              const channelData = audioBuffer.getChannelData(0);
              const sampleRate = audioBuffer.sampleRate;
              const windowSize = Math.floor(sampleRate * 0.5);
              const energies: number[] = [];

              let maxEnergy = 0;
              for (let i = 0; i < channelData.length; i += windowSize) {
                let sum = 0;
                const end = Math.min(i + windowSize, channelData.length);
                for (let j = i; j < end; j++) {
                  sum += channelData[j] * channelData[j];
                }
                const rms = Math.sqrt(sum / (end - i));
                energies.push(rms);
                if (rms > maxEnergy) maxEnergy = rms;
              }

              let hookIndex = 0;
              const blockLength = 6;
              for (let i = 10; i < energies.length - blockLength; i++) {
                let blockSum = 0;
                for (let j = 0; j < blockLength; j++) {
                  blockSum += energies[i + j];
                }
                const blockAvg = blockSum / blockLength;

                let prevSum = 0;
                for (let j = 1; j <= blockLength; j++) {
                  prevSum += energies[i - j];
                }
                const prevAvg = prevSum / blockLength;

                if (blockAvg > maxEnergy * 0.5 && blockAvg > prevAvg * 1.4) {
                  hookIndex = i;
                  break;
                }
              }

              if (hookIndex === 0) {
                let loudestBlockAvg = 0;
                for (let i = 0; i < energies.length - blockLength; i++) {
                  let blockSum = 0;
                  for (let j = 0; j < blockLength; j++) {
                    blockSum += energies[i + j];
                  }
                  if (blockSum > loudestBlockAvg) {
                    loudestBlockAvg = blockSum;
                    hookIndex = i;
                  }
                }
              }

              detectedHookTime = hookIndex * 0.5;
              targetUiDurationSeconds = Math.min(12, Math.max(3, detectedHookTime || 12));
            } catch {
              setAudioPreview({
                available: true,
                message: "We could not decode this file for hook detection, so the preview will start from the beginning.",
              });
            } finally {
              offlineCtx.close().catch(() => undefined);
            }
          }
        } catch {
          setAudioPreview({
            available: true,
            message: "Audio preview is available, but hook detection could not be initialized in this browser.",
          });
        }

        setUiDuration(targetUiDurationSeconds * 1000);

        if (!isActive) return;

        if (!browserCanPlayFile(selectedFile)) {
          setAudioPreview({
            available: false,
            message: "This browser cannot preview this file format locally, but the backend analysis will still run.",
          });
          return;
        }

        try {
          const url = URL.createObjectURL(selectedFile);
          objectUrlRef.current = url;

          const audio = await createAudioElement(selectedFile, url);

          if (!isActive) {
            audio.src = "";
            URL.revokeObjectURL(url);
            objectUrlRef.current = null;
            return;
          }

          const statsDurationSeconds = targetUiDurationSeconds * 0.667;
          audio.currentTime = Math.max(0, detectedHookTime - statsDurationSeconds);

          if (AudioContextClass) {
            const activeCtx = new AudioContextClass();
            audioContextRef.current = activeCtx;
            const source = activeCtx.createMediaElementSource(audio);
            const nextAnalyser = activeCtx.createAnalyser();
            nextAnalyser.fftSize = 256;
            source.connect(nextAnalyser);
            nextAnalyser.connect(activeCtx.destination);
            setAnalyser(nextAnalyser);
          }

          audioRef.current = audio;
          setAudioPreview((current) => ({
            available: true,
            message: current.available ? current.message : null,
          }));
        } catch {
          setAudioPreview({
            available: false,
            message: "This upload analyzed successfully, but local preview playback is not supported by this browser.",
          });
        }
      };

      void startAudio();
    }

    return () => {
      isActive = false;
    };
  }, [appState, selectedFile]);

  useEffect(() => {
    if ((appState === "loading" || appState === "stats") && audioPreview.available && audioRef.current) {
      if (audioContextRef.current?.state === "suspended") {
        void audioContextRef.current.resume();
      }

      if (audioRef.current.paused) {
        audioRef.current.volume = 0;
        audioRef.current.play().catch(() => {
          setAudioPreview({
            available: false,
            message: "This upload cannot be previewed locally in your browser, but the analysis is still complete.",
          });
          if (audioRef.current) {
            audioRef.current.pause();
          }
        });

        let vol = 0;
        const fadeInterval = setInterval(() => {
          if (vol < 0.4) {
            vol += 0.03;
            if (audioRef.current) audioRef.current.volume = Math.min(vol, 0.4);
          } else {
            clearInterval(fadeInterval);
          }
        }, 50);

        return () => clearInterval(fadeInterval);
      }
    }

    return undefined;
  }, [appState, audioPreview.available]);

  const showBlob = appState === "loading" || appState === "stats" || appState === "result";

  return (
    <main className="min-h-screen relative bg-white dark:bg-zinc-950 font-sans text-zinc-900 dark:text-zinc-100 selection:bg-zinc-200 dark:selection:bg-zinc-700">
      <ThemeToggle />
      {showBlob && (
        <div ref={canvasContainerRef} className="fixed inset-0 z-[1] pointer-events-none transition-opacity duration-300">
          <Canvas camera={{ position: [0, 0, 5.0], fov: 60 }}>
            <DollyZoomRig appState={appState} />
            <ambientLight intensity={1.2} />
            <directionalLight position={[5, 10, 5]} intensity={2} color="#ffffff" />
            <directionalLight position={[-5, -10, -5]} intensity={1} color="#a1a1aa" />
            <group ref={blobGroupRef}>
              <RhythmBubble analyser={analyser} />
            </group>
          </Canvas>
        </div>
      )}

      <div className="relative z-10 w-full min-h-screen">
        {appState === "loading" && <LoadingScreen duration={uiDuration * 0.333} onComplete={() => setAppState("stats")} />}
        {appState === "stats" && (
          <UploadStatistics
            duration={uiDuration * 0.667}
            analysisData={analysisData}
            analyser={analyser}
            blobGroupRef={blobGroupRef}
            audioPreviewMessage={audioPreview.message}
            onComplete={() => setAppState("result")}
          />
        )}
        {appState === "result" && (
          <ResultPage
            analysisData={analysisData}
            analyser={analyser}
            blobGroupRef={blobGroupRef}
            canvasContainerRef={canvasContainerRef}
            onExitStart={() => {
              if (audioRef.current && !audioRef.current.paused) {
                fadeOutAudio(audioRef.current, 1200);
              }
            }}
            onBack={() => setAppState("home")}
          />
        )}
        {appState === "genre" && (
          <GenreSelection
            onBack={() => setAppState("home")}
            onComplete={(genre) => {
              setAppState("loading");

              const formData = new FormData();
              if (selectedFile) formData.append("file", selectedFile);
              formData.append("genre", genre);

              const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5001";

              fetch(`${backendUrl}/analyze`, {
                method: "POST",
                body: formData,
              })
                .then((res) => res.json())
                .then((data: AnalysisData) => {
                  setAnalysisData(data);
                })
                .catch(() => {
                  setAnalysisData({
                    tier_desc: "Analysis failed to complete. Please try again.",
                  });
                });
            }}
          />
        )}
        {appState === "home" && (
          <HomePage
            onUpload={(file: File) => {
              setSelectedFile(file);
              setAnalysisData(null);
              setAudioPreview({ available: true, message: null });
              setAppState("genre");
            }}
          />
        )}
      </div>
    </main>
  );
}