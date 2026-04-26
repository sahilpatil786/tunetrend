"use client";

import { useState, useRef, useEffect } from "react";
import { HomePage } from "../components/HomePage";
import { LoadingScreen } from "../components/LoadingScreen";
import UploadStatistics, { RhythmBubble } from "@/components/UploadStatistics";
import GenreSelection from "@/components/GenreSelection";
import ResultPage from "@/components/ResultPage";
import { Canvas } from "@react-three/fiber";

export default function Home() {
  const [appState, setAppState] = useState<"home" | "genre" | "loading" | "stats" | "result">("home");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysisData, setAnalysisData] = useState<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hookTimeRef = useRef<number | null>(null);
  const hasJumpedRef = useRef(false);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const [uiDuration, setUiDuration] = useState(12000);

  // Initialize audio when entering loading state
  useEffect(() => {
    let isActive = true;

    if (appState === "loading" && selectedFile && !audioRef.current) {
      const startAudio = async () => {
        try {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          const offlineCtx = new AudioContextClass();
          const arrayBuffer = await selectedFile.arrayBuffer();
          const audioBuffer = await offlineCtx.decodeAudioData(arrayBuffer);
          
          const channelData = audioBuffer.getChannelData(0);
          const sampleRate = audioBuffer.sampleRate;
          const windowSize = Math.floor(sampleRate * 0.5);
          const energies = [];
          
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
          
          offlineCtx.close();
          const detectedHookTime = hookIndex * 0.5;
          hookTimeRef.current = detectedHookTime;
          console.log(`Detected hook at ${detectedHookTime}s.`);

          const targetUiDurationSeconds = Math.min(12, Math.max(3, detectedHookTime));
          setUiDuration(targetUiDurationSeconds * 1000);
          
          if (!isActive) return;

          const url = URL.createObjectURL(selectedFile);
          const audio = new Audio(url);
          audio.crossOrigin = "anonymous";
          
          // Setup real-time analyzer!
          const activeCtx = new AudioContextClass();
          audioContextRef.current = activeCtx;
          const source = activeCtx.createMediaElementSource(audio);
          const analyser = activeCtx.createAnalyser();
          analyser.fftSize = 64; // Small size for fast bass detection
          source.connect(analyser);
          analyser.connect(activeCtx.destination);
          analyserRef.current = analyser;

          // We only play during UploadStatistics (which is 66.7% of the total UI duration)
          const statsDurationSeconds = targetUiDurationSeconds * 0.667;
          audio.currentTime = Math.max(0, detectedHookTime - statsDurationSeconds);
          audio.volume = 0;
          audio.loop = true;
          
          // WE DO NOT CALL audio.play() HERE. WE WAIT FOR STATS PAGE!
          audioRef.current = audio;
        } catch (err) {
          console.error("Audio hook detection failed:", err);
          if (!isActive) return;
          
          const url = URL.createObjectURL(selectedFile);
          const audio = new Audio(url);
          audio.volume = 0;
          audio.loop = true;
          audioRef.current = audio;
        }
      };

      startAudio();
    }

    return () => {
      if (appState === "home") {
        isActive = false;
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
          hookTimeRef.current = null;
          hasJumpedRef.current = false;
        }
        if (audioContextRef.current) {
          audioContextRef.current.close();
          audioContextRef.current = null;
          analyserRef.current = null;
        }
      }
    };
  }, [appState, selectedFile]);

  // Give it a volume boost when the hook drops on ResultPage
  // And start playing when we hit loading!
  useEffect(() => {
    if ((appState === "loading" || appState === "stats") && audioRef.current) {
      if (audioContextRef.current?.state === "suspended") {
        audioContextRef.current.resume();
      }
      
      if (audioRef.current.paused) {
        audioRef.current.volume = 0;
        audioRef.current.play().catch(e => console.error("Playback failed:", e));
        
        // Fade in quickly but smoothly (~600ms)
        let vol = 0;
        const fadeInterval = setInterval(() => {
          if (vol < 0.4) {
            vol += 0.03;
            if (audioRef.current) audioRef.current.volume = Math.min(vol, 0.4);
          } else {
            clearInterval(fadeInterval);
          }
        }, 50);
      }
    }
    
    if (appState === "result" && audioRef.current) {
      audioRef.current.volume = 0.5;
    }
  }, [appState]);

  const showBlob = appState === "loading" || appState === "stats";

  return (
    <main className="min-h-screen relative font-sans text-zinc-900 bg-white selection:bg-zinc-200">
      {showBlob && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <Canvas camera={{ position: [0, 0, 5], fov: 60 }}>
            <ambientLight intensity={1.2} />
            <directionalLight position={[5, 10, 5]} intensity={2} color="#ffffff" />
            <directionalLight position={[-5, -10, -5]} intensity={1} color="#a1a1aa" />
            <RhythmBubble analyser={analyserRef.current} />
          </Canvas>
        </div>
      )}

      <div className="relative z-10 w-full min-h-screen">
        {appState === "loading" && <LoadingScreen duration={uiDuration * 0.333} onComplete={() => setAppState("stats")} />}
        {appState === "stats" && <UploadStatistics duration={uiDuration * 0.667} analysisData={analysisData} analyser={analyserRef.current} onComplete={() => setAppState("result")} />}
        {appState === "result" && <ResultPage analysisData={analysisData} onBack={() => setAppState("home")} />}
        {appState === "genre" && (
          <GenreSelection
            onBack={() => setAppState("home")}
            onComplete={(genre) => {
              setAppState("loading");

              const formData = new FormData();
              if (selectedFile) formData.append("file", selectedFile);
              formData.append("genre", genre.toLowerCase());

              const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5001";

              fetch(`${backendUrl}/analyze`, {
                method: "POST",
                body: formData,
              })
                .then(res => res.json())
                .then(data => {
                  console.log("Analysis Data:", data);
                  setAnalysisData(data);
                })
                .catch(err => {
                  console.error("Analysis Failed:", err);
                });
            }}
          />
        )}
        {appState === "home" && (
          <HomePage
            onUpload={(file) => {
              setSelectedFile(file);
              setAppState("genre");
            }}
          />
        )}
      </div>
    </main>
  );
}
