"use client";

import { useState } from "react";
import { HomePage } from "../components/HomePage";
import { LoadingScreen } from "../components/LoadingScreen";
import UploadStatistics from "@/components/UploadStatistics";
import GenreSelection from "@/components/GenreSelection";

export default function Home() {
  const [appState, setAppState] = useState<"home" | "genre" | "loading" | "stats">("home");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysisData, setAnalysisData] = useState<any>(null);

  if (appState === "loading") {
    return <LoadingScreen onComplete={() => setAppState("stats")} />;
  }

  if (appState === "stats") {
    return <UploadStatistics introDuration={4000} featureDuration={3000} analysisData={analysisData} />;
  }

  if (appState === "genre") {
    return (
      <GenreSelection 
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
