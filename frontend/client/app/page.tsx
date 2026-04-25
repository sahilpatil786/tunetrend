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

  useEffect(() => {
    let isActive = true;

    if (appState === "loading" && selectedFile && !audioRef.current) {
      const startAudio = async () => {
        try {
          // 1. Decode audio to find the hook
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          const audioContext = new AudioContextClass();
          const arrayBuffer = await selectedFile.arrayBuffer();
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          
          const channelData = audioBuffer.getChannelData(0);
          const sampleRate = audioBuffer.sampleRate;
          const windowSize = Math.floor(sampleRate * 0.5); // 0.5 second windows
          const energies = [];
          
          // Calculate RMS energy for each window
          for (let i = 0; i < channelData.length; i += windowSize) {
            let sum = 0;
            const end = Math.min(i + windowSize, channelData.length);
            for (let j = i; j < end; j++) {
              sum += channelData[j] * channelData[j];
            }
            energies.push(Math.sqrt(sum / (end - i)));
          }
          
          let movingAvg = energies[0] || 0;
          let hookIndex = 0;
          
          // 2. Scan for a significant energy spike (the drop)
          for (let i = 10; i < energies.length; i++) {
            if (energies[i] > movingAvg * 1.8 && energies[i] > 0.05) {
              hookIndex = i;
              break;
            }
            movingAvg = 0.9 * movingAvg + 0.1 * energies[i];
          }
          
          // Fallback to absolute peak if no spike found
          if (hookIndex === 0) {
            let maxEnergy = 0;
            for (let i = 0; i < energies.length; i++) {
              if (energies[i] > maxEnergy) {
                maxEnergy = energies[i];
                hookIndex = i;
              }
            }
          }
          
          // Cleanup audio context
          audioContext.close();
          
          // 3. Calculate start time (5 seconds before hook)
          const hookTime = hookIndex * 0.5;
          const startTime = Math.max(0, hookTime - 5);
          console.log(`Detected hook at ${hookTime}s. Starting playback at ${startTime}s.`);
          
          if (!isActive) return;

          // 4. Play the audio
          const url = URL.createObjectURL(selectedFile);
          const audio = new Audio(url);
          audio.currentTime = startTime;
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
          console.error("Audio hook detection failed, falling back to standard playback:", err);
          if (!isActive) return;
          
          // Fallback
          const url = URL.createObjectURL(selectedFile);
          const audio = new Audio(url);
          audio.volume = 0;
          audio.loop = true;
          audio.play().catch(e => console.error(e));
          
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
        }
      };

      startAudio();
    }

    if (appState === "home" && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    return () => {
      isActive = false;
    };
  }, [appState, selectedFile]);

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

          fetch("/api/analyze", {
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
