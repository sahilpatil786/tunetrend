"use client";

import { useState, useRef, useEffect } from "react";
import { HomePage } from "../components/HomePage";
import { LoadingScreen } from "../components/LoadingScreen";
import UploadStatistics from "@/components/UploadStatistics";
import GenreSelection from "@/components/GenreSelection";
import ResultPage from "@/components/ResultPage";

export default function Home() {
  const [appState, setAppState] = useState<"home" | "genre" | "loading" | "stats" | "result">("home");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysisData, setAnalysisData] = useState<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hookTimeRef = useRef<number | null>(null);
  const hasJumpedRef = useRef(false);

  // Initialize audio when entering loading state
  useEffect(() => {
    let isActive = true;

    if (appState === "loading" && selectedFile && !audioRef.current) {
      const startAudio = async () => {
        try {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          const audioContext = new AudioContextClass();
          const arrayBuffer = await selectedFile.arrayBuffer();
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          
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
          const blockLength = 6; // 3 seconds
          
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
          
          audioContext.close();
          hookTimeRef.current = hookIndex * 0.5;
          console.log(`Detected hook at ${hookTimeRef.current}s.`);
          
          if (!isActive) return;

          const url = URL.createObjectURL(selectedFile);
          const audio = new Audio(url);
          audio.currentTime = 0; // Start playing from the very beginning
          audio.volume = 0;
          audio.loop = true;
          
          await audio.play();
          
          if (!isActive) {
            audio.pause();
            return;
          }

          let vol = 0;
          const fadeInterval = setInterval(() => {
            if (vol < 0.4) {
              vol += 0.02;
              audio.volume = Math.min(vol, 0.4);
            } else {
              clearInterval(fadeInterval);
            }
          }, 100);

          audioRef.current = audio;
        } catch (err) {
          console.error("Audio hook detection failed:", err);
          if (!isActive) return;
          
          const url = URL.createObjectURL(selectedFile);
          const audio = new Audio(url);
          audio.volume = 0;
          audio.loop = true;
          audio.play().catch(e => console.error(e));
          
          let vol = 0;
          setInterval(() => {
            if (vol < 0.4) {
              vol += 0.02;
              audio.volume = Math.min(vol, 0.4);
            }
          }, 100);
          audioRef.current = audio;
        }
      };

      startAudio();
    }

    return () => {
      // We only want to clean up if leaving the whole analysis flow
      if (appState === "home") {
        isActive = false;
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
          hookTimeRef.current = null;
          hasJumpedRef.current = false;
        }
      }
    };
  }, [appState, selectedFile]);

  // Handle state-based audio jumps/fades
  useEffect(() => {
    // When stats starts, we know we have exactly 13 seconds until ResultPage.
    // We jump to (hookTime - 13) so the drop hits exactly when ResultPage renders.
    if (appState === "stats" && audioRef.current && hookTimeRef.current !== null && !hasJumpedRef.current) {
      hasJumpedRef.current = true;
      const audio = audioRef.current;
      
      // We want to jump to 13 seconds before the hook, but if the hook is very early in the song
      // (e.g. at 5 seconds), this would result in a negative time and force it back to 0:00 (a restart).
      const targetTime = Math.max(0, hookTimeRef.current - 13);
      
      // Prevent ugly rewinding: If the target time is actually *behind* where we currently are
      // (meaning the user has already listened past the target buildup point), just let it keep playing naturally.
      if (targetTime <= audio.currentTime) {
         return; 
      }
      
      // Quick crossfade to mask the forward jump
      let vol = audio.volume;
      const fadeOut = setInterval(() => {
        vol -= 0.05;
        if (vol <= 0) {
          clearInterval(fadeOut);
          audio.currentTime = targetTime;
          
          // Fade back in
          const fadeIn = setInterval(() => {
            vol += 0.05;
            if (vol >= 0.4) {
              clearInterval(fadeIn);
              audio.volume = 0.4;
            } else {
              audio.volume = vol;
            }
          }, 50);
        } else {
          audio.volume = Math.max(0, vol);
        }
      }, 30);
    }

    // Give it a little volume boost when the hook drops on ResultPage
    if (appState === "result" && audioRef.current) {
      audioRef.current.volume = 0.5;
    }
  }, [appState]);

  if (appState === "loading") {
    return <LoadingScreen onComplete={() => setAppState("stats")} />;
  }

  if (appState === "stats") {
    return <UploadStatistics introDuration={4000} featureDuration={3000} analysisData={analysisData} onComplete={() => setAppState("result")} />;
  }

  if (appState === "result") {
    return <ResultPage analysisData={analysisData} onBack={() => setAppState("home")} />;
  }

  if (appState === "genre") {
    return (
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
    );
  }

  return (
    <HomePage
      onUpload={(file) => {
        setSelectedFile(file);
        setAppState("genre");
      }}
    />
  );
}
