import React, { useMemo, useState } from "react";
import { KeyboardMusic, ArrowLeft, Search, Command, X, Shield, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { TuneTrendInfo } from "@/components/TuneTrendInfo";

function GithubIcon() {
  return (
    <a
      href="https://github.com/AI-Mentorship-S26/tunetrend/tree/main"
      target="_blank"
      className="mt-2 text-zinc-800 dark:text-zinc-200 hover:text-zinc-500 dark:hover:text-zinc-400 transition-colors"
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path>
      </svg>
    </a>
  );
}

type GenreOption = {
  slug: string;
  name: string;
  image: string;
  isCustom?: boolean;
};

const GENRE_IMAGE_MAP: Record<string, string> = {
  electronic: "/genre_images/electronic.jpg",
  hip_hop: "/genre_images/hip_hop.jpg",
  hiphop: "/genre_images/hip_hop.jpg",
  pop: "/genre_images/pop.jpg",
  r_b: "/genre_images/rnb.jpg",
  rb: "/genre_images/rnb.jpg",
  rnb: "/genre_images/rnb.jpg",
  rock: "/genre_images/rock_image.jpg",
  rap: "/genre_images/rap.jpg",
  custom: "/genre_images/custom.jpg",
};

const ADMIN_PASSWORD = "movement";

function formatGenreLabel(slug: string) {
  const normalized = slug.toLowerCase();
  if (normalized === "r_b" || normalized === "rb" || normalized === "rnb") {
    return "R&B";
  }
  if (normalized === "hip_hop" || normalized === "hiphop") {
    return "Hip Hop";
  }
  return normalized
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getGenreImage(slug: string) {
  return GENRE_IMAGE_MAP[slug.toLowerCase()] || "/genre_images/custom.jpg";
}

interface GenreSelectionProps {
  onComplete: (genre: string) => void;
  onBack: () => void;
}

export default function GenreSelection({ onComplete, onBack }: GenreSelectionProps) {
  const [selectedGenre, setSelectedGenre] = useState<GenreOption | null>(null);
  const [customGenreName, setCustomGenreName] = useState("");
  const [customCsvFile, setCustomCsvFile] = useState<File | null>(null);
  const [isTraining, setIsTraining] = useState(false);
  const [trainError, setTrainError] = useState("");
  const [trainedGenres, setTrainedGenres] = useState<GenreOption[]>([]);
  const [genresError, setGenresError] = useState("");

  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [passwordMode, setPasswordMode] = useState<"custom" | "admin">("custom");
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [deletingGenre, setDeletingGenre] = useState<string | null>(null);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  React.useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchOpen]);

  React.useEffect(() => {
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5001";

    fetch(`${backendUrl}/genres`)
      .then((res) => res.json())
      .then((data: string[]) => {
        if (!Array.isArray(data)) {
          setGenresError("Could not load trained genres.");
          return;
        }
        setTrainedGenres(
          data
            .map((slug) => ({
              slug,
              name: formatGenreLabel(slug),
              image: getGenreImage(slug),
            }))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      })
      .catch(() => {
        setGenresError("Failed to connect to backend.");
      });
  }, []);

  const visibleGenres = useMemo<GenreOption[]>(
    () => [
      ...trainedGenres,
      { slug: "custom", name: "Custom", image: getGenreImage("custom"), isCustom: true },
    ],
    [trainedGenres]
  );

  const filteredGenres = useMemo(
    () => visibleGenres.filter((genre) => genre.name.toLowerCase().includes(searchQuery.toLowerCase())),
    [searchQuery, visibleGenres]
  );

  const openPasswordPrompt = (mode: "custom" | "admin") => {
    setPasswordMode(mode);
    setPasswordInput("");
    setPasswordError("");
    setShowPasswordPrompt(true);
  };

  const handlePasswordSubmit = () => {
    if (passwordInput === ADMIN_PASSWORD) {
      setShowPasswordPrompt(false);
      if (passwordMode === "custom") {
        setSelectedGenre({ slug: "custom", name: "Custom", image: getGenreImage("custom"), isCustom: true });
      } else {
        setShowAdminPanel(true);
      }
    } else {
      setPasswordError("Incorrect password");
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-black dark:text-white font-sans flex flex-col items-center justify-start gap-12 px-8 py-12 md:px-32 lg:px-64">
      <header className="w-full flex justify-between items-center text-zinc-800/90 dark:text-zinc-100/90 shrink-0">
        <div className="flex flex-row gap-3 items-center">
          <h1 className="text-3xl md:text-4xl font-extralight">TUNETREND</h1>
          <KeyboardMusic size={32} />
          <TuneTrendInfo />
        </div>
        <GithubIcon />
      </header>

      <div className="w-full flex justify-between items-center -my-4 gap-4">
        <button
          onClick={onBack}
          className="h-[44px] w-[44px] bg-black text-white rounded-[14px] hover:bg-zinc-800 transition-all hover:shadow-[0_0_26px_-10px_rgba(24,24,27,0.45)] flex items-center justify-center shrink-0"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="flex items-center gap-3 ml-auto">
          <button
            type="button"
            onClick={() => openPasswordPrompt("admin")}
            className="flex h-[44px] items-center gap-2 rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-4 text-sm font-medium tracking-[0.16em] text-zinc-600 dark:text-zinc-300 transition-all hover:border-zinc-300 dark:hover:border-zinc-600 hover:text-zinc-900 dark:hover:text-zinc-100 hover:shadow-[0_0_28px_-12px_rgba(24,24,27,0.4)]"
          >
            <Shield size={16} />
            ADMIN
          </button>
          <button
            onClick={() => setIsSearchOpen(true)}
            className="h-[44px] w-64 px-4 bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-700 rounded-full shadow-sm hover:shadow-[0_0_30px_-14px_rgba(24,24,27,0.4)] hover:border-zinc-300 dark:hover:border-zinc-600 transition-all flex items-center justify-between text-zinc-500 dark:text-zinc-400 shrink-0 group"
          >
            <div className="flex items-center gap-2">
              <Search size={16} className="text-zinc-400 group-hover:text-zinc-500 transition-colors" />
              <span className="text-sm font-light">Search genre...</span>
            </div>
            <div className="bg-black text-white text-[10px] font-medium px-1.5 py-0.5 rounded-md flex items-center gap-1">
              <Command size={10} />
              <span>K</span>
            </div>
          </button>
        </div>
      </div>

      <div className="w-full flex flex-col gap-8">
        <h2 className="text-2xl md:text-3xl font-light text-zinc-800 dark:text-zinc-100 tracking-wide uppercase">Select Genre</h2>

        <div className="flex flex-col md:grid md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 w-full">
          {visibleGenres.map((genre) => (
            <motion.div
              key={genre.slug}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                if (genre.isCustom) {
                  openPasswordPrompt("custom");
                } else {
                  setSelectedGenre(genre);
                }
              }}
              className="relative w-full h-32 md:h-auto md:aspect-square rounded-2xl overflow-hidden cursor-pointer group shadow-sm hover:shadow-[0_0_38px_-14px_rgba(24,24,27,0.45)] transition-shadow bg-zinc-100"
            >
              <img
                src={genre.image}
                alt={genre.name}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              {/* Subtle gradient overlay to ensure text readability */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-90 transition-opacity duration-500 group-hover:opacity-100" />
              <div className="absolute bottom-6 left-6">
                <span className="text-white text-2xl font-light tracking-widest uppercase">
                  {genre.name}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
        {trainedGenres.length === 0 && (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-5 py-4 text-sm font-light text-zinc-600 dark:text-zinc-400">
            No trained genres are available yet. Train one with the Custom option to make it appear here.
          </div>
        )}
        {genresError && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-light text-red-600">
            {genresError}
          </div>
        )}
      </div>

      <AnimatePresence>
        {showPasswordPrompt ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-zinc-900 p-8 md:p-12 rounded-3xl shadow-2xl flex flex-col items-center gap-6 max-w-sm w-full mx-4"
            >
              <h3 className="text-2xl font-light text-zinc-800 dark:text-zinc-100 tracking-wide text-center">
                Admin Access
              </h3>
              <div className="w-full flex flex-col gap-2">
                <input
                  type="password"
                  placeholder="Enter password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors placeholder:font-light dark:placeholder:text-zinc-500"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handlePasswordSubmit();
                    }
                  }}
                />
                {passwordError && <p className="text-red-500 text-xs text-center mt-1">{passwordError}</p>}
              </div>
              <div className="flex w-full gap-4 mt-2">
                <button
                  onClick={() => setShowPasswordPrompt(false)}
                  className="flex-1 py-3 rounded-full border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all hover:shadow-[0_0_24px_-12px_rgba(24,24,27,0.3)] tracking-widest text-sm font-medium"
                >
                  CANCEL
                </button>
                <button
                  onClick={handlePasswordSubmit}
                  className="flex-1 py-3 rounded-full bg-zinc-800 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-200 transition-all hover:shadow-[0_0_28px_-10px_rgba(24,24,27,0.42)] tracking-widest text-sm font-medium"
                >
                  SUBMIT
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : showAdminPanel ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-zinc-900 p-8 md:p-10 rounded-3xl shadow-2xl flex flex-col gap-6 max-w-2xl w-full mx-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-2xl font-light text-zinc-800 dark:text-zinc-100 tracking-wide">
                    Admin Mode
                  </h3>
                  <p className="mt-2 text-sm font-light text-zinc-500 dark:text-zinc-400">
                    Delete trained genre models from the current app state.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowAdminPanel(false);
                    setAdminError("");
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 transition hover:border-zinc-300 dark:hover:border-zinc-600 hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex flex-col gap-3 max-h-[52vh] overflow-y-auto">
                {trainedGenres.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-5 py-4 text-sm font-light text-zinc-600 dark:text-zinc-400">
                    There are no trained models to delete yet.
                  </div>
                ) : (
                  trainedGenres.map((genre) => (
                    <div
                      key={genre.slug}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <p className="text-base font-medium text-zinc-900 dark:text-zinc-100">{genre.name}</p>
                        <p className="text-xs uppercase tracking-[0.18em] text-zinc-400 dark:text-zinc-500">{genre.slug}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5001";
                          setDeletingGenre(genre.slug);
                          setAdminError("");
                          fetch(`${backendUrl}/admin/delete/${genre.slug}`, {
                            method: "POST",
                            headers: {
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({ password: ADMIN_PASSWORD }),
                          })
                            .then((res) => res.json())
                            .then((data) => {
                              setDeletingGenre(null);
                              if (data.error) {
                                setAdminError(data.error);
                                return;
                              }
                              setTrainedGenres((current) => current.filter((item) => item.slug !== genre.slug));
                            })
                            .catch(() => {
                              setDeletingGenre(null);
                              setAdminError("Failed to connect to backend.");
                            });
                        }}
                        disabled={deletingGenre === genre.slug}
                        className="flex items-center gap-2 rounded-full border border-red-200 bg-white px-4 py-2 text-xs font-medium tracking-[0.18em] text-red-600 transition-all hover:border-red-300 hover:bg-red-50 hover:shadow-[0_0_26px_-12px_rgba(220,38,38,0.45)] disabled:opacity-50"
                      >
                        <Trash2 size={14} />
                        {deletingGenre === genre.slug ? "DELETING..." : "DELETE"}
                      </button>
                    </div>
                  ))
                )}
              </div>

              {adminError && (
                <p className="text-sm font-light text-red-500">{adminError}</p>
              )}
            </motion.div>
          </motion.div>
        ) : selectedGenre?.isCustom ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-zinc-900 p-8 md:p-12 rounded-3xl shadow-2xl flex flex-col items-center gap-6 max-w-md w-full mx-4"
            >
              <h3 className="text-2xl font-light text-zinc-800 dark:text-zinc-100 tracking-wide text-center">
                Train <span className="font-medium">Custom Genre</span>
              </h3>

              <div className="w-full flex flex-col gap-4 mt-2">
                <input
                  type="text"
                  placeholder="Enter genre name (e.g., synthwave)"
                  value={customGenreName}
                  onChange={(e) => setCustomGenreName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors placeholder:font-light dark:placeholder:text-zinc-500"
                />

                <div className="relative w-full h-32 border-2 border-dashed border-zinc-200 dark:border-zinc-700 rounded-xl flex flex-col items-center justify-center bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors overflow-hidden">
                  <input
                    type="file"
                    accept=".csv"
                    onChange={(e) => setCustomCsvFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  {customCsvFile ? (
                    <div className="text-center px-4">
                      <p className="text-zinc-800 dark:text-zinc-100 font-medium truncate w-full">{customCsvFile.name}</p>
                      <p className="text-zinc-400 dark:text-zinc-500 text-xs mt-1 font-light">{(customCsvFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                  ) : (
                    <div className="text-center px-4 pointer-events-none">
                      <p className="text-zinc-600 dark:text-zinc-300 font-medium">Click or drag CSV dataset</p>
                      <p className="text-zinc-400 dark:text-zinc-500 text-xs mt-1 font-light">Must contain extracted audio features</p>
                    </div>
                  )}
                </div>
                {trainError && <p className="text-red-500 text-xs text-center">{trainError}</p>}
              </div>

              <div className="flex w-full gap-4 mt-2">
                <button
                  onClick={() => {
                    setSelectedGenre(null);
                    setCustomGenreName("");
                    setCustomCsvFile(null);
                    setTrainError("");
                  }}
                  className="flex-1 py-3 rounded-full border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all hover:shadow-[0_0_24px_-12px_rgba(24,24,27,0.3)] tracking-widest text-sm font-medium"
                >
                  CANCEL
                </button>
                <button
                  onClick={() => {
                    if (!customGenreName || !customCsvFile) return;
                    setIsTraining(true);
                    setTrainError("");
                    const formData = new FormData();
                    formData.append("genre", customGenreName);
                    formData.append("file", customCsvFile);

                    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://127.0.0.1:5001";
                    fetch(`${backendUrl}/admin/train`, {
                      method: "POST",
                      body: formData
                    })
                      .then(res => res.json())
                      .then(data => {
                        setIsTraining(false);
                        if (data.error) {
                          setTrainError(data.error);
                        } else {
                          setTrainedGenres((current) => {
                            const nextGenre = {
                              slug: data.genre,
                              name: formatGenreLabel(data.genre),
                              image: getGenreImage(data.genre),
                            };
                            const withoutDuplicate = current.filter((genre) => genre.slug !== data.genre);
                            return [...withoutDuplicate, nextGenre].sort((a, b) => a.name.localeCompare(b.name));
                          });
                          // Success! Transition to analysis with the new genre
                          onComplete(data.genre);
                        }
                      })
                      .catch(() => {
                        setIsTraining(false);
                        setTrainError("Failed to connect to backend.");
                      });
                  }}
                  disabled={!customGenreName || !customCsvFile || isTraining}
                  className="flex-1 py-3 rounded-full bg-zinc-800 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-200 disabled:bg-zinc-300 dark:disabled:bg-zinc-700 disabled:cursor-not-allowed transition-all hover:shadow-[0_0_28px_-10px_rgba(24,24,27,0.42)] tracking-widest text-sm font-medium"
                >
                  {isTraining ? "TRAINING..." : "TRAIN MODEL"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : selectedGenre ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-zinc-900 p-8 md:p-12 rounded-3xl shadow-2xl flex flex-col items-center gap-6 max-w-sm w-full mx-4"
            >
              <h3 className="text-2xl font-light text-zinc-800 dark:text-zinc-100 tracking-wide text-center">
                Confirm <span className="font-medium">{selectedGenre.name}</span>?
              </h3>
              <p className="text-zinc-500 dark:text-zinc-400 text-center font-light text-sm">
                Are you sure you want to proceed with this genre for analysis?
              </p>
              <div className="flex w-full gap-4 mt-2">
                <button
                  onClick={() => setSelectedGenre(null)}
                  className="flex-1 py-3 rounded-full border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-all hover:shadow-[0_0_24px_-12px_rgba(24,24,27,0.3)] tracking-widest text-sm font-medium"
                >
                  CANCEL
                </button>
                <button
                  onClick={() => onComplete(selectedGenre.slug)}
                  className="flex-1 py-3 rounded-full bg-zinc-800 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-700 dark:hover:bg-zinc-200 transition-all hover:shadow-[0_0_28px_-10px_rgba(24,24,27,0.42)] tracking-widest text-sm font-medium"
                >
                  CONFIRM
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
        {isSearchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh] bg-black/40 backdrop-blur-sm"
            onClick={() => setIsSearchOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl flex flex-col w-full max-w-lg mx-4 overflow-hidden"
            >
              <div className="flex items-center border-b border-zinc-100 dark:border-zinc-800 p-4">
                <Search size={20} className="text-zinc-400 mr-3" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Type a genre..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 outline-none text-lg bg-transparent text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-300 dark:placeholder:text-zinc-600"
                />
                <button onClick={() => setIsSearchOpen(false)} className="text-zinc-400 hover:text-zinc-800 transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="max-h-[60vh] overflow-y-auto p-2">
                {filteredGenres.length === 0 ? (
                  <div className="p-8 text-center text-zinc-400 dark:text-zinc-500 text-sm">No genres found.</div>
                ) : (
                  filteredGenres.map((genre) => (
                    <button
                      key={genre.slug}
                      onClick={() => {
                        setIsSearchOpen(false);
                        if (genre.isCustom) {
                          openPasswordPrompt("custom");
                        } else {
                          setSelectedGenre(genre);
                        }
                      }}
                      className="w-full flex items-center gap-4 p-3 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-2xl transition-all hover:shadow-[0_0_24px_-14px_rgba(24,24,27,0.3)] text-left"
                    >
                      <img src={genre.image} alt={genre.name} className="w-10 h-10 rounded-xl object-cover" />
                      <span className="text-zinc-800 dark:text-zinc-100 font-medium">{genre.name}</span>
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
