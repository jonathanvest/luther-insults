// All the talking lives here, so it can be swapped out later.
//
// How it works:
//  - If an insult has an `audio` file (or `audioGerman` for the German
//    original), that MP3 is played.
//  - Otherwise the browser's built-in voice reads it. We pick a German
//    voice (de-DE) and hand it the ENGLISH text, which gives a German accent.
//
// iPhone rule: Safari only lets a page talk if the speech starts directly
// inside a tap. So `speak()` must be called straight from a click handler,
// and it never waits (no `await`) before starting.

export type Speakable = {
  english: string;
  german?: string;
  audio?: string;
  audioGerman?: string;
};

export type Mode = "english" | "german";

export type SpeakResult = {
  /** Name of the voice used, or "recording" for an MP3. */
  voice: string;
  /** False when no German voice exists and the default voice was used. */
  germanVoiceFound: boolean;
};

const synth: SpeechSynthesis | null =
  typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

let voices: SpeechSynthesisVoice[] = [];
let currentAudio: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();

function refreshVoices() {
  if (!synth) return;
  voices = synth.getVoices();
  listeners.forEach((fn) => fn());
}

if (synth) {
  refreshVoices();
  // Voices often arrive a moment after the page loads.
  synth.addEventListener?.("voiceschanged", refreshVoices);
}

/** Run `fn` whenever the voice list changes (useful for showing a note). */
export function onVoicesChanged(fn: () => void): void {
  listeners.add(fn);
}

export function speechSupported(): boolean {
  return synth !== null;
}

/** Good Apple German voices, best first. "Anna" is the usual Mac/iPhone one. */
const PREFERRED = ["anna", "petra", "helena", "markus", "yannick", "viktor"];

function qualityScore(v: SpeechSynthesisVoice): number {
  const n = v.name.toLowerCase();
  let score = 0;
  if (n.includes("premium")) score += 3;
  if (n.includes("enhanced") || n.includes("erweitert")) score += 2;
  if (v.localService) score += 1; // on-device voices start instantly
  return score;
}

export function pickGermanVoice(): SpeechSynthesisVoice | null {
  if (synth && voices.length === 0) voices = synth.getVoices();
  const german = voices.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith("de"));
  if (german.length === 0) return null;

  for (const name of PREFERRED) {
    const matches = german.filter((v) => v.name.toLowerCase().includes(name));
    if (matches.length) return matches.sort((a, b) => qualityScore(b) - qualityScore(a))[0];
  }
  const deDE = german.filter((v) => v.lang.replace("_", "-").toLowerCase() === "de-de");
  const pool = deDE.length ? deDE : german;
  return [...pool].sort((a, b) => qualityScore(b) - qualityScore(a))[0];
}

/** True once we know the device has no German voice at all. */
export function noGermanVoice(): boolean {
  return voices.length > 0 && pickGermanVoice() === null;
}

export function stop(): void {
  synth?.cancel();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
}

/** Speak an insult. Call this directly from a tap/click handler. */
export function speak(item: Speakable, mode: Mode = "english", onEnd?: () => void): SpeakResult {
  stop();

  const file = mode === "german" ? item.audioGerman : item.audio;
  if (file) {
    currentAudio = new Audio(file);
    currentAudio.addEventListener("ended", () => onEnd?.());
    currentAudio.play().catch(() => onEnd?.());
    return { voice: "recording", germanVoiceFound: true };
  }

  const text = mode === "german" && item.german ? item.german : item.english;
  if (!synth) {
    onEnd?.();
    return { voice: "none", germanVoiceFound: false };
  }

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickGermanVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    // Ask for German anyway; some browsers find one by language alone.
    utterance.lang = "de-DE";
  }
  utterance.rate = mode === "german" ? 0.9 : 0.92;
  utterance.pitch = 0.9;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  synth.speak(utterance);
  return {
    voice: voice ? `${voice.name} (${voice.lang})` : `default voice, ${voices.length} voices on device`,
    germanVoiceFound: voice !== null,
  };
}
