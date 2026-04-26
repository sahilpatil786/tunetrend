import React, { useState } from "react";
import { KeyboardMusic, ArrowLeft, Search, Command, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

function GithubIcon() {
  return (
    <a
      href="https://github.com/AI-Mentorship-S26/tunetrend/tree/main"
      target="_blank"
      className="text-zinc-800 hover:text-zinc-500 transition-colors mt-2"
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

const genres = [
  { name: "Electronic", image: "/genre_images/electronic.jpg" },
  { name: "Hip Hop", image: "/genre_images/hip_hop.jpg" },
  { name: "Pop", image: "/genre_images/pop.jpg" },
  { name: "R&B", image: "/genre_images/rnb.jpg" },
  { name: "Custom", image: "/genre_images/custom.jpg" }
];

interface GenreSelectionProps {
  onComplete: (genre: string) => void;
  onBack: () => void;
}

export default function GenreSelection({ onComplete, onBack }: GenreSelectionProps) {
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);
  const [customGenreName, setCustomGenreName] = useState("");
  const [customCsvFile, setCustomCsvFile] = useState<File | null>(null);
  const [isTraining, setIsTraining] = useState(false);
  const [trainError, setTrainError] = useState("");

  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");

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

  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col items-center justify-start gap-12 px-8 md:px-32 lg:px-64 py-12">
      <header className="w-full flex justify-between items-center text-zinc-800/90 shrink-0">
        <div className="flex flex-row gap-3 items-center">
          <h1 className="text-3xl md:text-4xl font-extralight">TUNETREND</h1>
          <KeyboardMusic size={32} />
        </div>
        <GithubIcon />
      </header>

      <div className="w-full flex justify-between items-center -my-4">
        <button
          onClick={onBack}
          className="h-[44px] w-[44px] bg-black text-white rounded-[14px] hover:bg-zinc-800 transition-colors flex items-center justify-center shrink-0"
        >
          <ArrowLeft size={18} />
        </button>
        <button
          onClick={() => setIsSearchOpen(true)}
          className="h-[44px] w-64 px-4 bg-white border border-zinc-200/80 rounded-full shadow-sm hover:shadow-md hover:border-zinc-300 transition-all flex items-center justify-between text-zinc-500 shrink-0 group"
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

      <div className="w-full flex flex-col gap-8">
        <h2 className="text-2xl md:text-3xl font-light text-zinc-800 tracking-wide uppercase">Select Genre</h2>

        <div className="flex flex-col md:grid md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 w-full">
          {genres.map((genre) => (
            <motion.div
              key={genre.name}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                if (genre.name === "Custom") {
                  setShowPasswordPrompt(true);
                  setPasswordInput("");
                  setPasswordError("");
                } else {
                  setSelectedGenre(genre.name);
                }
              }}
              className="relative w-full h-32 md:h-auto md:aspect-square rounded-2xl overflow-hidden cursor-pointer group shadow-sm hover:shadow-md transition-shadow bg-zinc-100"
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
              className="bg-white p-8 md:p-12 rounded-3xl shadow-2xl flex flex-col items-center gap-6 max-w-sm w-full mx-4"
            >
              <h3 className="text-2xl font-light text-zinc-800 tracking-wide text-center">
                Admin Access
              </h3>
              <div className="w-full flex flex-col gap-2">
                <input
                  type="password"
                  placeholder="Enter password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-800 outline-none focus:border-zinc-400 transition-colors placeholder:font-light"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      if (passwordInput === "123") {
                        setShowPasswordPrompt(false);
                        setSelectedGenre("Custom");
                      } else {
                        setPasswordError("Incorrect password");
                      }
                    }
                  }}
                />
                {passwordError && <p className="text-red-500 text-xs text-center mt-1">{passwordError}</p>}
              </div>
              <div className="flex w-full gap-4 mt-2">
                <button
                  onClick={() => setShowPasswordPrompt(false)}
                  className="flex-1 py-3 rounded-full border border-zinc-200 text-zinc-800 hover:bg-zinc-50 transition-colors tracking-widest text-sm font-medium"
                >
                  CANCEL
                </button>
                <button
                  onClick={() => {
                    if (passwordInput === "123") {
                      setShowPasswordPrompt(false);
                      setSelectedGenre("Custom");
                    } else {
                      setPasswordError("Incorrect password");
                    }
                  }}
                  className="flex-1 py-3 rounded-full bg-zinc-800 text-white hover:bg-zinc-700 transition-colors tracking-widest text-sm font-medium"
                >
                  SUBMIT
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : selectedGenre === "Custom" ? (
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
              className="bg-white p-8 md:p-12 rounded-3xl shadow-2xl flex flex-col items-center gap-6 max-w-md w-full mx-4"
            >
              <h3 className="text-2xl font-light text-zinc-800 tracking-wide text-center">
                Train <span className="font-medium">Custom Genre</span>
              </h3>

              <div className="w-full flex flex-col gap-4 mt-2">
                <input
                  type="text"
                  placeholder="Enter genre name (e.g., synthwave)"
                  value={customGenreName}
                  onChange={(e) => setCustomGenreName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-800 outline-none focus:border-zinc-400 transition-colors placeholder:font-light"
                />

                <div className="relative w-full h-32 border-2 border-dashed border-zinc-200 rounded-xl flex flex-col items-center justify-center bg-zinc-50 hover:bg-zinc-100 transition-colors overflow-hidden">
                  <input
                    type="file"
                    accept=".csv"
                    onChange={(e) => setCustomCsvFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  {customCsvFile ? (
                    <div className="text-center px-4">
                      <p className="text-zinc-800 font-medium truncate w-full">{customCsvFile.name}</p>
                      <p className="text-zinc-400 text-xs mt-1 font-light">{(customCsvFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                  ) : (
                    <div className="text-center px-4 pointer-events-none">
                      <p className="text-zinc-600 font-medium">Click or drag CSV dataset</p>
                      <p className="text-zinc-400 text-xs mt-1 font-light">Must contain extracted audio features</p>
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
                  className="flex-1 py-3 rounded-full border border-zinc-200 text-zinc-800 hover:bg-zinc-50 transition-colors tracking-widest text-sm font-medium"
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
                          // Success! Transition to analysis with the new genre
                          onComplete(data.genre);
                        }
                      })
                      .catch(err => {
                        setIsTraining(false);
                        setTrainError("Failed to connect to backend.");
                      });
                  }}
                  disabled={!customGenreName || !customCsvFile || isTraining}
                  className="flex-1 py-3 rounded-full bg-zinc-800 text-white hover:bg-zinc-700 disabled:bg-zinc-300 disabled:cursor-not-allowed transition-colors tracking-widest text-sm font-medium"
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
              className="bg-white p-8 md:p-12 rounded-3xl shadow-2xl flex flex-col items-center gap-6 max-w-sm w-full mx-4"
            >
              <h3 className="text-2xl font-light text-zinc-800 tracking-wide text-center">
                Confirm <span className="font-medium">{selectedGenre}</span>?
              </h3>
              <p className="text-zinc-500 text-center font-light text-sm">
                Are you sure you want to proceed with this genre for analysis?
              </p>
              <div className="flex w-full gap-4 mt-2">
                <button
                  onClick={() => setSelectedGenre(null)}
                  className="flex-1 py-3 rounded-full border border-zinc-200 text-zinc-800 hover:bg-zinc-50 transition-colors tracking-widest text-sm font-medium"
                >
                  CANCEL
                </button>
                <button
                  onClick={() => onComplete(selectedGenre)}
                  className="flex-1 py-3 rounded-full bg-zinc-800 text-white hover:bg-zinc-700 transition-colors tracking-widest text-sm font-medium"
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
              className="bg-white rounded-3xl shadow-2xl flex flex-col w-full max-w-lg mx-4 overflow-hidden"
            >
              <div className="flex items-center border-b border-zinc-100 p-4">
                <Search size={20} className="text-zinc-400 mr-3" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Type a genre..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 outline-none text-lg bg-transparent text-zinc-800 placeholder:text-zinc-300"
                />
                <button onClick={() => setIsSearchOpen(false)} className="text-zinc-400 hover:text-zinc-800 transition-colors">
                  <X size={20} />
                </button>
              </div>
              <div className="max-h-[60vh] overflow-y-auto p-2">
                {genres.filter(g => g.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
                  <div className="p-8 text-center text-zinc-400 text-sm">No genres found.</div>
                ) : (
                  genres.filter(g => g.name.toLowerCase().includes(searchQuery.toLowerCase())).map(genre => (
                    <button
                      key={genre.name}
                      onClick={() => {
                        setIsSearchOpen(false);
                        setSelectedGenre(genre.name);
                      }}
                      className="w-full flex items-center gap-4 p-3 hover:bg-zinc-50 rounded-2xl transition-colors text-left"
                    >
                      <img src={genre.image} alt={genre.name} className="w-10 h-10 rounded-xl object-cover" />
                      <span className="text-zinc-800 font-medium">{genre.name}</span>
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