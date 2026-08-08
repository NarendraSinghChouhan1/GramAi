// Import React hooks for state and lifecycle management
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import { API_URL } from "../api";
import "../assets/styles/pronounciationTrainer.css";

// ===== Gamification profile stored in localStorage =====
const PROFILE_KEY = "gramai_pronunciation_profile";

const defaultProfile = () => ({
  totalPoints: 0,
  streak: 0,
  bestScore: {},
  attempts: [],
  badges: [],
});

const loadProfile = () => {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return { ...defaultProfile(), ...JSON.parse(raw) };
  } catch (e) {
    console.error("Failed to load profile:", e);
  }
  return defaultProfile();
};

const saveProfile = (profile) => {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (e) {
    console.error("Failed to save profile:", e);
  }
};

// ===== Badges =====
const BADGES = {
  first: { icon: "fa-feather-pointed", label: "First Steps", desc: "Complete your first attempt" },
  steady: { icon: "fa-shoe-prints", label: "Steady Learner", desc: "Complete 5 attempts" },
  dedicated: { icon: "fa-medal", label: "Dedicated", desc: "Complete 15 attempts" },
  "on-fire": { icon: "fa-fire", label: "On Fire", desc: "Reach a 3-attempt streak" },
  rising: { icon: "fa-star", label: "Rising Star", desc: "Score 70+ on any level" },
  pro: { icon: "fa-trophy", label: "Pronunciation Pro", desc: "Score 90+ on any level" },
  perfect: { icon: "fa-crown", label: "Perfect Score", desc: "Score 100 on any level" },
};

const checkBadges = (profile) => {
  const earned = [];
  const has = (b) => profile.badges.includes(b);
  if (profile.attempts.length >= 1 && !has("first")) earned.push("first");
  if (profile.attempts.length >= 5 && !has("steady")) earned.push("steady");
  if (profile.attempts.length >= 15 && !has("dedicated")) earned.push("dedicated");
  if (profile.streak >= 3 && !has("on-fire")) earned.push("on-fire");
  const bests = Object.values(profile.bestScore || {});
  if (bests.some((s) => s >= 70) && !has("rising")) earned.push("rising");
  if (bests.some((s) => s >= 90) && !has("pro")) earned.push("pro");
  if (bests.some((s) => s >= 100) && !has("perfect")) earned.push("perfect");
  return earned;
};

// ===== Utility helpers =====
const cleanWord = (w) => w.toLowerCase().replace(/[^a-z']/g, "");

function levenshteinDistance(a, b) {
  const matrix = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

const wordMatches = (target, spoken) => {
  if (!target || !spoken) return false;
  if (target === spoken) return true;
  if (target.startsWith(spoken) && spoken.length >= 3) return true;
  if (spoken.startsWith(target) && target.length >= 3) return true;
  return levenshteinDistance(target, spoken) <= 1;
};

// Compute which target words have been spoken (live matching)
const computeMatchedIndices = (transcript, words) => {
  const spoken = transcript
    .toLowerCase()
    .split(/\s+/)
    .map(cleanWord)
    .filter(Boolean);
  const matched = new Set();
  spoken.forEach((sw) => {
    if (!sw) return;
    words.forEach((w, i) => {
      if (matched.has(i)) return;
      if (wordMatches(cleanWord(w), sw)) matched.add(i);
    });
  });
  return [...matched];
};

// Compute per-word status for the final breakdown
const getFinalStatuses = (targetWords, spokenText) => {
  const spoken = spokenText
    .toLowerCase()
    .split(/\s+/)
    .map(cleanWord)
    .filter(Boolean);
  return targetWords.map((w) => {
    const tw = cleanWord(w);
    if (spoken.includes(tw)) return "correct";
    const partial = spoken.some(
      (sw) =>
        levenshteinDistance(tw, sw) <= Math.max(1, Math.floor(tw.length * 0.3)) ||
        (tw.includes(sw) && sw.length >= 3) ||
        (sw.includes(tw) && tw.length >= 3)
    );
    return partial ? "partial" : "missed";
  });
};

// Offline scoring fallback so the feature works even if the AI server is down
const computeLocalScore = (target, spoken) => {
  const targetWords = target.split(/\s+/).map(cleanWord).filter(Boolean);
  const statuses = getFinalStatuses(targetWords, spoken);
  const correctCount = statuses.filter((s) => s === "correct").length;
  const partialCount = statuses.filter((s) => s === "partial").length;
  const total = targetWords.length || 1;
  const accuracy = Math.round((correctCount / total) * 100);
  const fluency = Math.max(
    0,
    Math.round(((correctCount + partialCount * 0.5) / total) * 100)
  );
  const overall = Math.round(0.6 * accuracy + 0.4 * fluency);

  const mispronounced = [];
  statuses.forEach((s, i) => {
    if (s !== "correct") {
      mispronounced.push({
        word: targetWords[i],
        suggestion: `Say "${targetWords[i]}" slowly, syllable by syllable.`,
      });
    }
  });

  const feedback =
    overall >= 80
      ? "Nice job! Your pronunciation is clear and accurate. Keep it up."
      : overall >= 60
      ? "Good effort! A few words need a little more attention. Focus on the words marked below."
      : "Keep going! Pronunciation takes practice. Try again slowly and focus on each word.";

  const tips = [
    "Speak slowly and clearly, word by word.",
    "Tap the speaker icon to hear the sentence, then repeat it out loud.",
    "Take a deep breath before you start speaking.",
  ];

  return {
    overall_score: overall,
    accuracy_score: accuracy,
    fluency_score: fluency,
    spoken_text: spoken,
    target_text: target,
    mispronounced_words: mispronounced,
    feedback,
    tips,
  };
};

// Browser text-to-speech helper
// ===== Clear, learner-friendly text-to-speech voice =====
// High-quality voices preferred in order. These are clear, natural-sounding
// voices available across macOS, Windows, and Chrome (Google voices).
const PREFERRED_VOICES = [
  "Google US English",
  "Google UK English Female",
  "Microsoft Aria",
  "Microsoft Jenny",
  "Microsoft Zira",
  "Samantha",
  "Allison",
  "Ava",
  "Joanna",
  "Karen",
  "Moira",
  "Tessa",
  "Veena",
];

let ttsVoices = [];

const loadTtsVoices = () => {
  if ("speechSynthesis" in window) {
    ttsVoices = window.speechSynthesis.getVoices() || [];
  }
};

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  loadTtsVoices();
  window.speechSynthesis.onvoiceschanged = loadTtsVoices;
}

const pickClearVoice = () => {
  if (!ttsVoices.length) loadTtsVoices();
  const lower = (s) => (s || "").toLowerCase();
  // 1. Prefer explicitly listed clear voices by name
  for (const name of PREFERRED_VOICES) {
    const voice = ttsVoices.find((v) => lower(v.name).includes(lower(name)));
    if (voice) return voice;
  }
  // 2. Any natural-sounding en-US voice
  const femaleEnUS = ttsVoices.find(
    (v) =>
      /en[-_]us/i.test(v.lang) &&
      /samantha|allison|ava|jenny|aria|zira|michelle|natasha|google|susan|karen|tessa|veena/i.test(
        v.name
      )
  );
  if (femaleEnUS) return femaleEnUS;
  // 3. Any en-US voice
  const enUS = ttsVoices.find((v) => /en[-_]us/i.test(v.lang));
  if (enUS) return enUS;
  // 4. Any English voice
  return ttsVoices.find((v) => /^en/i.test(v.lang));
};

const speakText = (text, rate = 1) => {
  if (!("speechSynthesis" in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    utterance.pitch = 1.05;
    const voice = pickClearVoice();
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  } catch (e) {
    console.error("Text-to-speech failed:", e);
  }
};

// Speak a list of words one by one, with a pause between each word
const speakSequential = (words, rate = 0.8) => {
  if (!("speechSynthesis" in window) || !words || !words.length) return;
  try {
    window.speechSynthesis.cancel();
    words.forEach((w) => {
      if (!w) return;
      const utterance = new SpeechSynthesisUtterance(w);
      utterance.lang = "en-US";
      utterance.rate = rate;
      utterance.pitch = 1.05;
      const voice = pickClearVoice();
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
    });
  } catch (e) {
    console.error("Text-to-speech failed:", e);
  }
};

// Single shared AudioContext used to analyze the user's recording
let ttsAudioContext = null;
const getAudioContext = () => {
  if (!ttsAudioContext) {
    ttsAudioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return ttsAudioContext;
};

// Estimate a start/end time for each spoken word by detecting speech
// segments (energy-based) and distributing the words across that speech.
const computeWordTimings = async (audioUrl, words) => {
  if (!audioUrl || !words || !words.length) return null;
  try {
    const ctx = getAudioContext();
    if (ctx.state === "suspended") await ctx.resume();
    const response = await fetch(audioUrl);
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const data = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    const duration = audioBuffer.duration;

    // RMS envelope with 10ms steps / 30ms windows
    const stepSize = Math.floor(sampleRate * 0.01);
    const winSize = Math.floor(sampleRate * 0.03);
    const stepDur = stepSize / sampleRate;
    const rms = [];
    for (let i = 0; i < data.length; i += stepSize) {
      const end = Math.min(i + winSize, data.length);
      let sum = 0;
      for (let j = i; j < end; j++) {
        const s = data[j];
        sum += s * s;
      }
      rms.push(Math.sqrt(sum / (end - i)));
    }

    let maxRms = 0;
    for (const v of rms) if (v > maxRms) maxRms = v;
    const threshold = Math.max(maxRms * 0.08, 0.005);

    // Find speech segments (frames above threshold)
    const minSpeech = Math.floor(0.05 / stepDur);
    const minGap = Math.floor(0.09 / stepDur);
    const rawSegs = [];
    let start = -1;
    for (let i = 0; i <= rms.length; i++) {
      const on = i < rms.length && rms[i] >= threshold;
      if (on && start === -1) start = i;
      if ((!on || i === rms.length) && start !== -1) {
        if (i - start >= minSpeech) rawSegs.push([start, i]);
        start = -1;
      }
    }
    // Merge segments separated by very short gaps
    const merged = [];
    for (const [s, e] of rawSegs) {
      if (merged.length && s - merged[merged.length - 1][1] < minGap) {
        merged[merged.length - 1][1] = e;
      } else {
        merged.push([s, e]);
      }
    }

    const segTimes = merged.map(([s, e]) => [s * stepDur, e * stepDur]);
    if (!segTimes.length) segTimes.push([0, duration]);

    const totalSpeech = segTimes.reduce((acc, [s, e]) => acc + (e - s), 0);
    const perWord = totalSpeech / words.length;

    // Walk cumulative speech time across segments, giving each word equal share
    const timings = [];
    let segIdx = 0;
    let segPos = segTimes[0][0];
    for (let k = 0; k < words.length; k++) {
      const wordStart = segPos;
      let remaining = perWord;
      while (remaining > 0 && segIdx < segTimes.length) {
        const [, e] = segTimes[segIdx];
        const avail = e - segPos;
        if (remaining <= avail) {
          segPos += remaining;
          remaining = 0;
        } else {
          remaining -= avail;
          segIdx++;
          segPos = segIdx < segTimes.length ? segTimes[segIdx][0] : e;
        }
      }
      const wordEnd = Math.min(duration, Math.max(wordStart + 0.05, segPos));
      timings.push({ word: words[k], start: wordStart, end: wordEnd });
    }

    return timings;
  } catch (e) {
    console.error("Could not compute word timings:", e);
    return null;
  }
};

// Reaction for a given score
const getReaction = (score) => {
  if (score >= 90) return { emoji: "🤩", title: "Outstanding!", subtitle: "You nailed that sentence." };
  if (score >= 75) return { emoji: "😄", title: "Great job!", subtitle: "Really smooth delivery." };
  if (score >= 60) return { emoji: "🙂", title: "Good try!", subtitle: "Almost there. Keep practicing." };
  if (score >= 40) return { emoji: "😅", title: "Getting there", subtitle: "A bit more practice will help." };
  return { emoji: "💪", title: "Keep going!", subtitle: "Every attempt makes you better." };
};

// Rough syllable split used for the phoneme-style word breakdown
const syllabify = (word) => {
  const clean = String(word).toLowerCase().replace(/[^a-z']/g, "");
  if (!clean) return [];
  const parts = clean.match(/([^aeiou]*[aeiou]+[^aeiou]*)/g) || [];
  return parts.length ? parts : [clean];
};

const scoreColor = (score) => {
  if (score >= 80) return "#10b981";
  if (score >= 60) return "#f59e0b";
  return "#ef4444";
};

const LEVELS = [
  { key: "Easy", icon: "fa-seedling", cls: "easy", desc: "Short, simple sentences" },
  { key: "Medium", icon: "fa-mountain-sun", cls: "medium", desc: "Everyday English sentences" },
  { key: "Hard", icon: "fa-fire-flame-curved", cls: "hard", desc: "Advanced vocabulary" },
];

// ===== Small presentational components =====
const Confetti = () => {
  const [pieces] = useState(() =>
    Array.from({ length: 70 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 0.8,
      duration: 2.2 + Math.random() * 2,
      color: ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#a78bfa", "#06b6d4"][i % 6],
      size: 6 + Math.random() * 8,
    }))
  );
  return (
    <div className="pr-confetti" aria-hidden="true">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="pr-confetti-piece"
          style={{
            left: `${p.left}%`,
            width: `${p.size}px`,
            height: `${p.size * 0.6}px`,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  );
};

const ScoreHero = ({ score }) => {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 180);
    return () => clearTimeout(t);
  }, []);
  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const offset = animated
    ? circumference - (score / 100) * circumference
    : circumference;
  return (
    <div
      className="pr-score-hero"
      style={{ "--hero-color": scoreColor(score) }}
      role="img"
      aria-label={`Overall score: ${score} out of 100`}
    >
      <svg viewBox="0 0 190 190">
        <defs>
          <linearGradient id="prHeroGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7c3aed" />
            <stop offset="55%" stopColor="#6d28d9" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
        <circle cx="95" cy="95" r={radius} className="pr-hero-bg" />
        <circle
          cx="95"
          cy="95"
          r={radius}
          className="pr-hero-fill"
          style={{
            strokeDasharray: circumference,
            strokeDashoffset: offset,
          }}
        />
      </svg>
      <div className="pr-score-hero-value">
        <b>{animated ? score : 0}</b>
        <span>Overall</span>
      </div>
    </div>
  );
};

const MetricBar = ({ icon, label, value, delay = 0 }) => {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 260 + delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <div className="pr-metric-bar">
      <div className="pr-metric-head">
        <span className="pr-metric-label">
          <i className={`fas ${icon}`}></i> {label}
        </span>
        <span className="pr-metric-value">{animated ? value : 0}</span>
      </div>
      <div className="pr-metric-track">
        <div
          className="pr-metric-fill"
          style={{
            width: animated ? `${value}%` : "0%",
            backgroundColor: scoreColor(value),
          }}
        />
      </div>
    </div>
  );
};

// ===== Main component =====
const PronunciationChecker = () => {
  const [supported, setSupported] = useState(true);
  const [mode, setMode] = useState("guided"); // 'guided' | 'free'
  const [level, setLevel] = useState(null);
  const [targetText, setTargetText] = useState("");
  const [loadingSentence, setLoadingSentence] = useState(false);

  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [countdown, setCountdown] = useState(null);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [spokenText, setSpokenText] = useState("");
  const [matchedIndices, setMatchedIndices] = useState([]);

  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [newBadges, setNewBadges] = useState([]);
  const [celebrate, setCelebrate] = useState(false);
  const [error, setError] = useState("");

  const [profile, setProfile] = useState(loadProfile);
  const [recordingAudioUrl, setRecordingAudioUrl] = useState(null);

  const recognitionRef = useRef(null);
  const finalRef = useRef("");
  const autoStopRef = useRef(null);
  const targetWordsRef = useRef([]);
  const mediaRecorderRef = useRef(null);
  const mediaChunksRef = useRef([]);
  const micStreamRef = useRef(null);
  const audioBlobUrlRef = useRef(null);

  const targetWords = targetText.trim().split(/\s+/).filter(Boolean);
  const levelRef = useRef(level);
  levelRef.current = level;

  useEffect(() => {
    targetWordsRef.current = targetWords;
  }, [targetWords]);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) setSupported(false);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) recognitionRef.current.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  // Tick the elapsed timer while recording
  useEffect(() => {
    if (!recording) return;
    setElapsed(0);
    const startedAt = Date.now();
    const t = setInterval(
      () => setElapsed(Math.floor((Date.now() - startedAt) / 1000)),
      500
    );
    return () => clearInterval(t);
  }, [recording]);

  const resetForAttempt = useCallback(() => {
    setSpokenText("");
    setResult(null);
    setLiveTranscript("");
    setMatchedIndices([]);
    setNewBadges([]);
    setCelebrate(false);
    setError("");
    setElapsed(0);
    finalRef.current = "";
    autoStopRef.current = null;
    mediaChunksRef.current = [];
    if (mediaRecorderRef.current) {
      try {
        if (mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
      } catch {
        /* ignore */
      }
      mediaRecorderRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioBlobUrlRef.current) {
      URL.revokeObjectURL(audioBlobUrlRef.current);
      audioBlobUrlRef.current = null;
    }
    setRecordingAudioUrl(null);
  }, []);

  // Fetch a random sentence from the backend by difficulty
  const fetchSentence = useCallback(async (levelParam) => {
    const lvl = levelParam || level;
    if (!lvl) {
      setError("Pick a difficulty level first.");
      return;
    }
    setLoadingSentence(true);
    setError("");
    resetForAttempt();
    try {
      const response = await axios.get(
        `${API_URL}/get-random-sentence?level=${lvl}`
      );
      if (response.data.error) {
        setError(response.data.error);
      } else {
        setTargetText(response.data.text);
      }
    } catch {
      setError(
        "Could not fetch a sentence from the server. Try free practice or check that the backend is running."
      );
    } finally {
      setLoadingSentence(false);
    }
  }, [level, resetForAttempt]);

  const selectLevel = useCallback(
    (l) => {
      setLevel(l);
      fetchSentence(l);
    },
    [fetchSentence]
  );

  const selectMode = useCallback(
    (m) => {
      setMode(m);
      setTargetText("");
      resetForAttempt();
    },
    [resetForAttempt]
  );

  // Begin speech recognition (called after the countdown finishes)
  const beginListening = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.maxAlternatives = 2;

    // Start recording the user's raw audio so they can replay their own voice
    const stream = micStreamRef.current;
    if (stream && "MediaRecorder" in window) {
      try {
        const chunks = [];
        const mr = new MediaRecorder(stream);
        mr.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        mr.onstop = () => {
          const type = mr.mimeType || "audio/webm";
          const blob = new Blob(chunks, { type });
          if (audioBlobUrlRef.current) {
            URL.revokeObjectURL(audioBlobUrlRef.current);
          }
          const url = URL.createObjectURL(blob);
          audioBlobUrlRef.current = url;
          setRecordingAudioUrl(url);
          mediaChunksRef.current = [];
        };
        mr.start();
        mediaRecorderRef.current = mr;
      } catch (e) {
        console.error("MediaRecorder could not start:", e);
      }
    }

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalRef.current += transcript + " ";
        } else {
          interim += transcript;
        }
      }
      const full = (finalRef.current + interim).trim();
      setLiveTranscript(full);

      const matched = computeMatchedIndices(full, targetWordsRef.current);
      setMatchedIndices(matched);

      // Auto-stop shortly after the full sentence has been spoken
      if (
        finalRef.current &&
        targetWordsRef.current.length > 0 &&
        matched.length === targetWordsRef.current.length &&
        !autoStopRef.current
      ) {
        autoStopRef.current = setTimeout(() => {
          recognitionRef.current?.stop();
        }, 1000);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "no-speech") {
        setError("No speech detected. Speak a little louder or closer to the microphone.");
      } else if (event.error === "audio-capture") {
        setError("Could not capture audio. Check that your microphone is connected and not in use.");
      } else if (event.error === "not-allowed") {
        setError("Microphone access was blocked. Allow mic access in browser settings and reload.");
      } else if (event.error !== "aborted") {
        setError(`Recognition error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setRecording(false);
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          /* ignore */
        }
      }
      mediaRecorderRef.current = null;
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
      }
      const spoken = finalRef.current.trim();
      setSpokenText(spoken);
      setLiveTranscript(spoken);
      finalRef.current = "";
      autoStopRef.current = null;
      recognitionRef.current = null;
      setMatchedIndices([]);
    };

    recognition.start();
    recognitionRef.current = recognition;
    setRecording(true);
  }, []);

  // Run the countdown, then start listening
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      beginListening();
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown, beginListening]);

  const startRecording = useCallback(async () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setError("Speech recognition is not supported in this browser. Use Chrome, Edge, or Safari.");
      return;
    }
    if (!targetText.trim()) {
      setError("Set a target sentence first — generate one or type your own.");
      return;
    }

    setError("");
    resetForAttempt();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
    } catch (micErr) {
      setError(
        micErr.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow mic access in your browser settings and try again."
          : "Could not access the microphone. Check that a mic is connected and no other app is using it."
      );
      return;
    }

    setCountdown(3);
  }, [targetText, resetForAttempt]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) recognitionRef.current.stop();
  }, []);

  // Apply an analysis result: update score, profile, badges
  const applyResult = useCallback((data, scoreKey) => {
    const overall = data.overall_score ?? 0;
    const points = Math.round(overall * 0.5);

    setProfile((prev) => {
      const next = {
        ...prev,
        totalPoints: prev.totalPoints + points,
        streak: overall >= 60 ? prev.streak + 1 : 0,
        bestScore: {
          ...prev.bestScore,
          [scoreKey]: Math.max(prev.bestScore[scoreKey] || 0, overall),
        },
        attempts: [
          ...prev.attempts,
          { score: overall, level: scoreKey, date: new Date().toISOString() },
        ].slice(-30),
      };
      const earned = checkBadges(next);
      if (earned.length) {
        next.badges = [...new Set([...prev.badges, ...earned])];
      }
      saveProfile(next);
      return next;
    });

    setResult(data);
    if (overall >= 85) setCelebrate(true);
  }, []);

  // Analyze the recording with the AI backend (falls back to local scoring)
  const analyze = useCallback(async () => {
    if (!spokenText.trim() || !targetText.trim()) {
      setError("Record yourself speaking first.");
      return;
    }
    setAnalyzing(true);
    setError("");
    try {
      const response = await axios.post(`${API_URL}/api/pronunciation-check`, {
        target_text: targetText,
        spoken_text: spokenText,
      });
      applyResult(response.data, levelRef.current || "Free");
    } catch {
      const local = computeLocalScore(targetText, spokenText);
      setError("AI server unavailable — showing a quick local analysis instead.");
      applyResult(local, levelRef.current || "Free");
    } finally {
      setAnalyzing(false);
    }
  }, [spokenText, targetText, applyResult]);

  const liveAccuracy = targetWords.length
    ? Math.round((matchedIndices.length / targetWords.length) * 100)
    : 0;

  const formatElapsed = (totalSecs) => {
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const bestOverall = Object.values(profile.bestScore || {}).reduce(
    (max, s) => Math.max(max, s || 0),
    0
  );

  const hasTarget = targetText.trim().length > 0;

  // ---- Render ----
  if (!supported) {
    return (
      <div className="pr-container">
        <div className="pr-banner error">
          <i className="fas fa-exclamation-triangle"></i>
          <p>
            Speech recognition is not supported in this browser. Please use Chrome,
            Edge, or Safari to practice pronunciation.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pr-container">
      {celebrate && <Confetti />}

      {countdown !== null && (
        <div className="pr-countdown-overlay" role="status" aria-live="assertive">
          <div className="pr-countdown-ring">
            <span className="pr-countdown-number">{countdown}</span>
          </div>
          <p className="pr-countdown-text">Get ready to speak…</p>
          {hasTarget && (
            <div className="pr-countdown-sentence">{targetText}</div>
          )}
        </div>
      )}

      <div className="pr-header">
        <div className="pr-header-title">
          <span className="pr-header-badge">
            <i className="fas fa-wand-magic-sparkles"></i> AI Speech Coach
          </span>
          <h2>
            <i className="fas fa-microphone-lines pr-header-icon"></i>
            Pronunciation Studio
          </h2>
          <p>
            Hear the sentence, speak it out loud, and get instant, encouraging feedback
            as you improve.
          </p>
        </div>
        <div className="pr-header-art" aria-hidden="true">
          <span></span><span></span><span></span><span></span>
          <span></span><span></span><span></span><span></span>
        </div>
      </div>

      {/* Gamification bar */}
      <div className="pr-gamification pr-enter" style={{ animationDelay: "0.05s" }}>
        <div className="pr-gamification-item" title="Points earned">
          <span className="pr-stat-icon amber">
            <i className="fas fa-star"></i>
          </span>
          <span className="pr-gamification-value">{profile.totalPoints}</span>
          <span className="pr-gamification-label">points</span>
        </div>
        <div className="pr-gamification-item" title="Current streak">
          <span className="pr-stat-icon rose">
            <i className="fas fa-fire"></i>
          </span>
          <span className="pr-gamification-value">{profile.streak}</span>
          <span className="pr-gamification-label">streak</span>
        </div>
        <div className="pr-gamification-item" title="Best score">
          <span className="pr-stat-icon violet">
            <i className="fas fa-trophy"></i>
          </span>
          <span className="pr-gamification-value">{bestOverall}</span>
          <span className="pr-gamification-label">best</span>
        </div>
        <div className="pr-history" title="Recent attempts">
          {profile.attempts.slice(-7).map((a, i) => (
            <div
              key={i}
              className="pr-history-bar"
              style={{ height: `${Math.max(8, a.score)}%` }}
              title={`${a.score} on ${a.level}`}
            />
          ))}
        </div>
      </div>

      {error && (
        <div className="pr-banner info">
          <i className="fas fa-circle-info"></i>
          <span>{error}</span>
          <button className="pr-banner-dismiss" onClick={() => setError("")}>
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      {/* Step 1: choose mode + level */}
      <div className="pr-section pr-enter" style={{ animationDelay: "0.12s" }}>
        <div className="pr-section-title">
          <span className="pr-step-badge">1</span>
          Choose your practice
        </div>

        <div className="pr-mode-toggle">
          <button
            className={`pr-mode-btn ${mode === "guided" ? "active" : ""}`}
            onClick={() => selectMode("guided")}
          >
            <i className="fas fa-route"></i> Guided Challenge
          </button>
          <button
            className={`pr-mode-btn ${mode === "free" ? "active" : ""}`}
            onClick={() => selectMode("free")}
          >
            <i className="fas fa-pen"></i> Free Practice
          </button>
        </div>

                {mode === "guided" ? (
                  <div className="pr-level-buttons">
                    {LEVELS.map((l) => (
                      <button
                        key={l.key}
                        className={`pr-level-btn ${l.cls} ${level === l.key ? "active" : ""}`}
                        onClick={() => selectLevel(l.key)}
                      >
                        <i className={`fas ${l.icon}`}></i>
                        <span className="pr-level-name">{l.key}</span>
                        <span className="pr-level-desc">
                          {loadingSentence && level === l.key
                            ? "Loading sentence..."
                            : l.desc}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
          <textarea
            className="pr-textarea"
            placeholder="Type any sentence you want to practice, e.g. 'The weather is beautiful today.'"
            value={targetText}
            onChange={(e) => {
              setTargetText(e.target.value);
              resetForAttempt();
            }}
            rows={3}
          />
        )}
      </div>

      {/* Step 2: target sentence */}
      <div className="pr-section pr-enter" style={{ animationDelay: "0.18s" }}>
        <div className="pr-section-title">
          <span className="pr-step-badge">2</span>
          Your target sentence
        </div>

        <div className={`pr-sentence-card ${!hasTarget ? "empty" : ""}`}>
          {!hasTarget ? (
            loadingSentence ? (
              <div className="pr-skeleton-sentence" aria-label="Loading your sentence">
                <span className="pr-skeleton" style={{ width: "46%" }}></span>
                <span className="pr-skeleton" style={{ width: "72%" }}></span>
                <span className="pr-skeleton" style={{ width: "58%" }}></span>
              </div>
            ) : (
              <div className="pr-sentence-placeholder">
                <span className="pr-empty-icon">
                  <i className="fas fa-comment-dots"></i>
                </span>
                <p>
                  {mode === "guided"
                    ? "Click a difficulty above to load a sentence."
                    : "Type a sentence above to get started."}
                </p>
              </div>
            )
          ) : (
            <>
              <div className="pr-sentence-head">
                <span className="pr-sentence-label">
                  <i className="fas fa-bullseye"></i> Repeat this sentence
                </span>
                <span className="pr-sentence-hint">
                  <i className="fas fa-hand-pointer"></i> Tap a word to hear it
                </span>
              </div>
              <p className="pr-sentence-text">
                {targetWords.map((w, i) => {
                  let cls = "pr-sentence-word";
                  if (recording && matchedIndices.includes(i)) cls += " live";
                  return (
                    <span
                      key={i}
                      className={cls}
                      role="button"
                      tabIndex={0}
                      onClick={() => speakText(w, 0.7)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          speakText(w, 0.7);
                        }
                      }}
                      title={`Hear "${w}"`}
                    >
                      {w}
                    </span>
                  );
                })}
              </p>
              <div className="pr-sentence-actions">
                <button
                  className="pr-icon-btn"
                  onClick={() => speakText(targetText)}
                  title="Hear the sentence"
                >
                  <i className="fas fa-volume-high"></i> Hear it
                </button>
                <button
                  className="pr-icon-btn"
                  onClick={() => speakText(targetText, 0.6)}
                  title="Hear it slowly"
                >
                  <i className="fas fa-hourglass-half"></i> Slow
                </button>
                {mode === "guided" && (
                  <button
                    className="pr-icon-btn"
                    onClick={() => fetchSentence()}
                    disabled={loadingSentence || !level}
                    title="New sentence"
                  >
                    {loadingSentence ? (
                      <span className="pr-spinner small"></span>
                    ) : (
                      <i className="fas fa-shuffle"></i>
                    )}
                    New sentence
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Step 3: record */}
      <div className="pr-section pr-enter" style={{ animationDelay: "0.24s" }}>
        <div className="pr-section-title">
          <span className="pr-step-badge">3</span>
          Speak it loud and clear
        </div>

        <div className="pr-record-area">
          {!recording && !analyzing && (
            <div className="pr-record-start">
              <div className="pr-mic-wrap">
                {hasTarget && (
                  <span className="pr-mic-pulse" aria-hidden="true"></span>
                )}
                <button
                  className="pr-mic-btn"
                  onClick={startRecording}
                  disabled={!hasTarget}
                  aria-label="Start speaking"
                >
                  <i className="fas fa-microphone"></i>
                </button>
              </div>
              <span className="pr-record-label">Start speaking</span>
              <span className="pr-record-note">
                {hasTarget
                  ? "Read the sentence aloud. We'll match each word live."
                  : "Generate or type a sentence above to begin."}
              </span>
            </div>
          )}

          {recording && (
            <div className="pr-live-panel" aria-live="polite">
              <div className="pr-live-top">
                <span className="pr-live-status">
                  <span className="pr-live-dot"></span>
                  <span className="pr-live-accuracy">
                    <b>{liveAccuracy}%</b> matched
                  </span>
                </span>
                <span className="pr-elapsed">
                  <i className="fas fa-stopwatch"></i> {formatElapsed(elapsed)}
                </span>
              </div>
              <div className="pr-waveform" aria-hidden="true">
                {Array.from({ length: 21 }).map((_, i) => (
                  <span
                    key={i}
                    style={{
                      animationDelay: `${(i % 7) * 0.1}s`,
                      animationDuration: `${0.6 + (i % 5) * 0.08}s`,
                    }}
                  />
                ))}
              </div>
              {liveTranscript ? (
                <p className="pr-live-transcript">{liveTranscript}</p>
              ) : (
                <p className="pr-live-transcript muted">Listening… speak now</p>
              )}
              <div className="pr-live-actions">
                <button className="pr-stop-btn" onClick={stopRecording}>
                  <i className="fas fa-stop"></i> Stop
                </button>
              </div>
            </div>
          )}

          {!recording && !analyzing && spokenText && !result && (
            <div className="pr-heard-display">
              <div className="pr-heard-head">
                <span className="pr-heard-icon">
                  <i className="fas fa-ear-listen"></i>
                </span>
                <label>What we heard</label>
              </div>
              <p className="pr-heard-text">{spokenText}</p>
              <button className="pr-analyze-btn" onClick={analyze} disabled={analyzing}>
                {analyzing ? (
                  <>
                    <span className="pr-spinner"></span> Analyzing with AI...
                  </>
                ) : (
                  <>
                    <i className="fas fa-wand-magic-sparkles"></i> Get feedback
                  </>
                )}
              </button>
            </div>
          )}

          {analyzing && (
            <div className="pr-analyzing-panel" aria-live="polite">
              <div className="pr-analyzing-bars" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <span
                    key={i}
                    style={{ animationDelay: `${i * 0.09}s` }}
                  />
                ))}
              </div>
              <div className="pr-analyzing-text">
                <b>Analyzing your speech…</b>
                <span>Checking pronunciation, fluency and rhythm</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {result && (
        <div className="pr-result pr-pop" aria-live="polite">
          {newBadges.length > 0 && (
            <div className="pr-badges-banner">
              {newBadges.map((b) => (
                <div key={b} className="pr-badge-earned">
                  <i className={`fas ${BADGES[b].icon}`}></i>
                  <div>
                    <strong>Badge unlocked!</strong>
                    <span>{BADGES[b].label} — {BADGES[b].desc}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pr-result-hero">
            <div className="pr-result-emoji">{getReaction(result.overall_score).emoji}</div>
            <h3>{getReaction(result.overall_score).title}</h3>
            <p>{getReaction(result.overall_score).subtitle}</p>
            <div className="pr-stars" aria-label={`${Math.round(result.overall_score / 20)} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((s) => (
                <i
                  key={s}
                  className={`fas fa-star ${s <= Math.round(result.overall_score / 20) ? "filled" : ""}`}
                ></i>
              ))}
            </div>
            <div className="pr-points-row">
              <div className="pr-points">
                <i className="fas fa-star"></i> +{Math.round(result.overall_score * 0.5)} points
              </div>
              {profile.streak > 0 && (
                <span className="pr-streak-chip">
                  <i className="fas fa-fire"></i> {profile.streak} streak
                </span>
              )}
            </div>
          </div>

          <div className="pr-result-score">
            <ScoreHero score={result.overall_score} />
            <div className="pr-metric-bars">
              <MetricBar
                icon="fa-bullseye"
                label="Accuracy"
                value={result.accuracy_score}
                delay={240}
              />
              <MetricBar
                icon="fa-wind"
                label="Fluency"
                value={result.fluency_score}
                delay={460}
              />
            </div>
          </div>

          <ResultBreakdown
            targetWords={targetWords}
            spokenText={result.spoken_text || spokenText}
            userAudioUrl={recordingAudioUrl}
          />

          {result.mispronounced_words && result.mispronounced_words.length > 0 && (
            <div className="pr-practice-words">
              <div className="pr-subheading">
                <i className="fas fa-bullseye"></i> Words to polish
              </div>
              <div className="pr-practice-list">
                {result.mispronounced_words.map((item, i) => {
                  const word = typeof item === "object" ? item.word : item;
                  const suggestion = typeof item === "object" ? item.suggestion : "";
                  return (
                    <div key={i} className="pr-practice-item">
                      <span className="pr-practice-icon">
                        <i className="fas fa-arrow-trend-up"></i>
                      </span>
                      <span className="pr-practice-word">{word}</span>
                      <button
                        className="pr-icon-btn small"
                        onClick={() => speakText(word, 0.7)}
                        title="Hear this word"
                      >
                        <i className="fas fa-volume-high"></i> Hear
                      </button>
                      {suggestion && (
                        <span className="pr-practice-suggestion">{suggestion}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {result.feedback && (
            <div className="pr-feedback">
              <div className="pr-subheading">
                <i className="fas fa-comments"></i> Coach feedback
              </div>
              <div className="pr-feedback-bubble">
                <span className="pr-feedback-avatar" aria-hidden="true">
                  <i className="fas fa-robot"></i>
                </span>
                <p>{result.feedback}</p>
              </div>
            </div>
          )}

          {result.tips && result.tips.length > 0 && (
            <div className="pr-tips">
              <div className="pr-subheading">
                <i className="fas fa-lightbulb"></i> Tips to improve
              </div>
              <ul>
                {result.tips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="pr-result-actions">
            <button className="pr-btn-secondary" onClick={() => { resetForAttempt(); }}>
              <i className="fas fa-rotate-left"></i> Practice again
            </button>
            <button
              className="pr-btn-primary"
              onClick={() => {
                if (mode === "guided") {
                  fetchSentence();
                } else {
                  resetForAttempt();
                }
              }}
            >
              <i className="fas fa-forward"></i>
              {mode === "guided" ? "Next sentence" : "Start over"}
            </button>
          </div>
        </div>
      )}

      {/* Badge collection */}
      <div className="pr-badges-grid">
        {Object.keys(BADGES).map((key) => {
          const badge = BADGES[key];
          const unlocked = profile.badges.includes(key);
          return (
            <div
              key={key}
              className={`pr-badge ${unlocked ? "unlocked" : "locked"}`}
              title={badge.desc}
            >
              <i className={`fas ${badge.icon}`}></i>
              <span>{badge.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Word-by-word breakdown of the target vs what was spoken, with a timeline
// player that lets the learner replay their own voice and jump word-to-word.
const ResultBreakdown = ({ targetWords, spokenText, userAudioUrl }) => {
  const statuses = getFinalStatuses(targetWords, spokenText);

  // Clean user words for display and playback
  const spokenWords = useMemo(
    () =>
      spokenText
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w.replace(/^[^a-zA-Z']+|[^a-zA-Z']+$/g, ""))
        .filter(Boolean),
    [spokenText]
  );

  // Align each target word with the word spoken in the same position
  const compareRows = useMemo(
    () =>
      targetWords.map((tw, i) => {
        const spoken = spokenWords[i] || "";
        let status;
        if (!spoken) {
          status = "missed";
        } else {
          const t = cleanWord(tw);
          const s = cleanWord(spoken);
          if (t === s) status = "correct";
          else if (wordMatches(t, s)) status = "partial";
          else status = "missed";
        }
        return { target: tw, spoken, status };
      }),
    [targetWords, spokenWords]
  );

  const extraSpoken = useMemo(
    () =>
      spokenWords.length > targetWords.length
        ? spokenWords.slice(targetWords.length)
        : [],
    [spokenWords, targetWords]
  );

  const hasRecording = Boolean(userAudioUrl) && spokenWords.length > 0;

  // ===== Timeline player state =====
  const audioRef = useRef(null);
  const trackRef = useRef(null);
  const [timings, setTimings] = useState(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!hasRecording) {
      setTimings(null);
      return;
    }
    let cancelled = false;
    computeWordTimings(userAudioUrl, spokenWords).then((t) => {
      if (!cancelled) setTimings(t);
    });
    return () => {
      cancelled = true;
    };
  }, [userAudioUrl, spokenWords, hasRecording]);

  const currentWordIndex = useMemo(() => {
    if (!timings) return -1;
    for (let i = 0; i < timings.length; i++) {
      if (currentTime >= timings[i].start && currentTime < timings[i].end) {
        return i;
      }
    }
    return -1;
  }, [timings, currentTime]);

  const formatTime = (t) => {
    if (!Number.isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const seekTo = (t) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Math.min(t, audio.duration || duration || 0));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const seekToWord = (i) => {
    if (i < 0) i = 0;
    if (i >= spokenWords.length) i = spokenWords.length - 1;
    if (i < 0) return;
    const start = timings?.[i]?.start ?? (duration / spokenWords.length) * i;
    seekTo(start);
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => setPlaying(false));
      setPlaying(true);
    } else {
      audio.pause();
      setPlaying(false);
    }
  };

  const stopPlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setCurrentTime(0);
    setPlaying(false);
  };

  const skipBy = (secs) => {
    const audio = audioRef.current;
    const base = audio?.currentTime ?? currentTime;
    seekTo(base + secs);
  };

  const onTrackClick = (e) => {
    const track = trackRef.current;
    const audio = audioRef.current;
    if (!track || !audio || !audio.duration) return;
    const rect = track.getBoundingClientRect();
    const frac = (e.clientX - rect.left) / rect.width;
    seekTo(frac * audio.duration);
  };

  const playWordFromRow = (i) => {
    if (hasRecording) {
      seekToWord(i);
      const audio = audioRef.current;
      if (audio?.paused) togglePlay();
    } else {
      speakText(spokenWords[i], 0.7);
    }
  };

  return (
    <div className="pr-breakdown">
      <div className="pr-subheading">
        <i className="fas fa-clipboard-list"></i> Word-by-word check
      </div>
      <div className="pr-phoneme-grid">
        {statuses.map((status, i) => {
          const word = targetWords[i];
          const syllables = syllabify(word);
          return (
            <button
              key={i}
              className={`pr-phoneme-card ${status}`}
              onClick={() => speakText(word, 0.7)}
              title={`Hear "${word}" · ${syllables.length} syllable${syllables.length === 1 ? "" : "s"}`}
            >
              <span className="pr-phoneme-word">{word}</span>
              <span className="pr-phoneme-syllables" aria-hidden="true">
                {syllables.map((s, j) => (
                  <span key={j} className="pr-syllable">{s}</span>
                ))}
              </span>
              <span className="pr-phoneme-status">
                {status === "correct" && <i className="fas fa-check"></i>}
                {status === "partial" && <i className="fas fa-minus"></i>}
                {status === "missed" && <i className="fas fa-xmark"></i>}
              </span>
            </button>
          );
        })}
      </div>
      <div className="pr-legend">
        <span className="pr-legend-item">
          <span className="pr-legend-swatch correct">Aa</span> Matched
        </span>
        <span className="pr-legend-item">
          <span className="pr-legend-swatch partial">Aa</span> Close
        </span>
        <span className="pr-legend-item">
          <span className="pr-legend-swatch missed">Aa</span> Missed
        </span>
      </div>

      {/* Compare & Listen section */}
      <div className="pr-compare">
        <div className="pr-subheading">
          <i className="fas fa-arrows-left-right-to-line"></i> Compare &amp; listen
        </div>

        <div className="pr-compare-actions">
          <button
            className="pr-icon-btn"
            onClick={() => speakText(targetWords.join(" "))}
            title="Hear the whole sentence said correctly"
          >
            <i className="fas fa-volume-high"></i> Hear correct sentence
          </button>
          {!hasRecording && (
            <button
              className="pr-icon-btn"
              onClick={() => speakSequential(spokenWords)}
              disabled={!spokenWords.length}
              title="Hear what you said, word by word"
            >
              <i className="fas fa-headphones"></i> Hear what you said
            </button>
          )}
        </div>

        {hasRecording && (
          <div className="pr-player">
            <audio
              ref={audioRef}
              src={userAudioUrl}
              preload="metadata"
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              onDurationChange={(e) => setDuration(e.currentTarget.duration)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onEnded={() => {
                setPlaying(false);
                setCurrentTime(0);
              }}
            />

            <div className="pr-player-head">
              <span className="pr-player-title">
                <i className="fas fa-microphone"></i> Your recording
              </span>
              <span className="pr-player-time">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div
              className="pr-player-track"
              ref={trackRef}
              onClick={onTrackClick}
            >
              <div
                className="pr-player-progress"
                style={{
                  width: `${duration ? (currentTime / duration) * 100 : 0}%`,
                }}
              />
              <div
                className="pr-player-playhead"
                style={{
                  left: `${duration ? (currentTime / duration) * 100 : 0}%`,
                }}
              />
              {timings && duration > 0 ? (
                spokenWords.map((w, i) => (
                  <button
                    key={i}
                    className={`pr-player-word ${i === currentWordIndex ? "active" : ""}`}
                    style={{
                      left: `${(timings[i].start / duration) * 100}%`,
                      width: `${Math.max(((timings[i].end - timings[i].start) / duration) * 100, 4)}%`,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      seekToWord(i);
                    }}
                    title={`${w} · ${formatTime(timings[i].start)} – ${formatTime(timings[i].end)}`}
                  >
                    {w}
                  </button>
                ))
              ) : (
                <button
                  className="pr-player-word active"
                  style={{ left: 0, width: "100%" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    seekTo(0);
                  }}
                >
                  {spokenWords.join(" ")}
                </button>
              )}
            </div>

            <div className="pr-player-controls">
              <button
                className="pr-icon-btn small"
                onClick={() => seekToWord((currentWordIndex >= 0 ? currentWordIndex : 0) - 1)}
                disabled={!timings || spokenWords.length < 2}
                title="Previous word"
              >
                <i className="fas fa-chevron-left"></i> Word
              </button>
              <button className="pr-icon-btn small" onClick={() => skipBy(-5)} title="Back 5 seconds">
                <i className="fas fa-backward"></i>
              </button>
              <button
                className={`pr-player-play ${playing ? "playing" : ""}`}
                onClick={togglePlay}
                title={playing ? "Pause" : "Play"}
              >
                {playing ? (
                  <i className="fas fa-pause"></i>
                ) : (
                  <i className="fas fa-play"></i>
                )}
              </button>
              <button className="pr-icon-btn small" onClick={() => skipBy(5)} title="Forward 5 seconds">
                <i className="fas fa-forward"></i>
              </button>
              <button
                className="pr-icon-btn small"
                onClick={() => seekToWord((currentWordIndex >= 0 ? currentWordIndex : 0) + 1)}
                disabled={!timings || spokenWords.length < 2}
                title="Next word"
              >
                Word <i className="fas fa-chevron-right"></i>
              </button>
              <button className="pr-icon-btn small" onClick={stopPlayback} title="Stop">
                <i className="fas fa-stop"></i> Stop
              </button>
            </div>

            {!timings && (
              <div className="pr-player-hint">
                Mapping words onto the timeline…
              </div>
            )}
          </div>
        )}

        <div className="pr-compare-list">
          {compareRows.map((row, i) => (
            <div key={i} className={`pr-compare-row ${row.status}`}>
              <div className="pr-compare-cell">
                <span className="pr-compare-tag correct-tag">Correct</span>
                <span className="pr-compare-word">{row.target}</span>
                <button
                  className="pr-icon-btn small"
                  onClick={() => speakText(row.target, 0.7)}
                  title={`Hear "${row.target}"`}
                >
                  <i className="fas fa-volume-high"></i>
                </button>
              </div>
              <div className="pr-compare-cell">
                <span className="pr-compare-tag spoken-tag">You said</span>
                <span className={`pr-compare-word ${row.spoken ? "" : "muted"}`}>
                  {row.spoken || "(nothing)"}
                </span>
                <button
                  className="pr-icon-btn small"
                  onClick={() => row.spoken && playWordFromRow(i)}
                  disabled={!row.spoken}
                  title={
                    row.spoken
                      ? hasRecording
                        ? `Jump to "${row.spoken}" in your recording`
                        : `Hear "${row.spoken}"`
                      : "Nothing was said for this word"
                  }
                >
                  <i className="fas fa-volume-high"></i>
                </button>
              </div>
              <div className="pr-compare-status">
                {row.status === "correct" && <i className="fas fa-check"></i>}
                {row.status === "partial" && <i className="fas fa-minus"></i>}
                {row.status === "missed" && <i className="fas fa-xmark"></i>}
              </div>
            </div>
          ))}

          {extraSpoken.length > 0 && (
            <div className="pr-compare-extra">
              <span className="pr-compare-tag extra-tag">Extra words</span>
              <span className="pr-compare-word">{extraSpoken.join(" ")}</span>
              <button
                className="pr-icon-btn small"
                onClick={() =>
                  hasRecording
                    ? playWordFromRow(targetWords.length)
                    : speakSequential(extraSpoken)
                }
                title={
                  hasRecording
                    ? "Jump to the extra words in your recording"
                    : "Hear the extra words you said"
                }
              >
                <i className="fas fa-volume-high"></i>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PronunciationChecker;
