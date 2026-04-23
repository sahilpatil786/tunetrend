"use client";

import { useState } from "react";
import { HomePage } from "../components/HomePage";
import { LoadingScreen } from "../components/LoadingScreen";
import UploadStatistics from "@/components/UploadStatistics";

export default function Home() {
  const [appState, setAppState] = useState<"home" | "loading" | "stats">("home");

  if (appState === "loading") {
    return <LoadingScreen onComplete={() => setAppState("stats")} />;
  }

  if (appState === "stats") {
    return <UploadStatistics introDuration={4000} featureDuration={3000} />;
  }

  return <HomePage onUpload={() => setAppState("loading")} />;
}
