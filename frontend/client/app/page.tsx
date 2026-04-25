"use client";

import { useState } from "react";
import { HomePage } from "../components/HomePage";
import { LoadingScreen } from "../components/LoadingScreen";
import UploadStatistics from "@/components/UploadStatistics";
import GenreSelection from "@/components/GenreSelection";

export default function Home() {
  const [appState, setAppState] = useState<"home" | "genre" | "loading" | "stats">("home");

  if (appState === "loading") {
    return <LoadingScreen onComplete={() => setAppState("stats")} />;
  }

  if (appState === "stats") {
    return <UploadStatistics introDuration={4000} featureDuration={3000} />;
  }

  if (appState === "genre") {
    return <GenreSelection onComplete={() => setAppState("loading")} />;
  }

  return <HomePage onUpload={() => setAppState("genre")} />;
}
