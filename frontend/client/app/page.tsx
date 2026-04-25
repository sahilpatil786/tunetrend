"use client";

import { useState, useRef, useEffect } from "react";
import { HomePage } from "../components/HomePage";
import { LoadingScreen } from "../components/LoadingScreen";
import UploadStatistics from "@/components/UploadStatistics";
import GenreSelection from "@/components/GenreSelection";

export default function Home() {
  const [appState, setAppState] = useState<"home" | "genre" | "loading" | "stats">("home");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysisData, setAnalysisData] = useState<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (appState === "loading" && selectedFile && !audioRef.current) {
      const url = URL.createObjectURL(selectedFile);
      const audio = new Audio(url);
      audio.volume = 0;
      audio.loop = true;
      audio.play().catch(e => console.error("Audio play failed:", e));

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

    if (appState === "home" && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  }, [appState, selectedFile]);

  if (appState === "loading") {
    return <LoadingScreen onComplete={() => setAppState("stats")} />;
  }

  if (appState === "stats") {
    return <UploadStatistics introDuration={4000} featureDuration={3000} analysisData={analysisData} />;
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
