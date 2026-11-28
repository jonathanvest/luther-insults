import "./style.css";
import insultsData from "./insults.json";
import { speak, stop, noGermanVoice, onVoicesChanged, speechSupported, type Mode } from "./speak.ts";

type Insult = {
  id: string;
  english: string;
  german?: string;
  source: string;
  year: string;
  translation: string;
  reference?: string;
  link?: string;
  audio?: string;
  audioGerman?: string;
};

const insults = insultsData as Insult[];

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const els = {
  placeholder: $<HTMLParagraphElement>("#placeholder"),
  quote: $<HTMLQuoteElement>("#quote"),
  text: $<HTMLParagraphElement>("#quote-text"),
  source: $<HTMLSpanElement>("#source"),
  year: $<HTMLSpanElement>("#year"),
  translation: $<HTMLParagraphElement>("#translation"),
  insult: $<HTMLButtonElement>("#insult-btn"),
  replay: $<HTMLButtonElement>("#replay-btn"),
  germanToggle: $<HTMLInputElement>("#german-toggle"),
  germanLabel: $<HTMLLabelElement>("#german-label"),
  copy: $<HTMLButtonElement>("#copy-btn"),
  share: $<HTMLButtonElement>("#share-btn"),
  note: $<HTMLParagraphElement>("#voice-note"),
  status: $<HTMLParagraphElement>("#status"),
};

// A shuffled deck, so you see every insult before any repeats.
let deck: Insult[] = [];
let current: Insult | null = null;

function drawNext(): Insult {
  if (deck.length === 0) {
    deck = [...insults];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    // Don't show the same one twice in a row across a reshuffle.
    const last = deck.length - 1;
    if (current && last > 0 && deck[last].id === current.id) {
      [deck[0], deck[last]] = [deck[last], deck[0]];
    }
  }
  return deck.pop()!;
}

function mode(): Mode {
  return els.germanToggle.checked && current?.german ? "german" : "english";
}

function render() {
  if (!current) return;
  const showGerman = mode() === "german";
  els.text.textContent = showGerman ? current.german! : current.english;
  els.text.lang = showGerman ? "de" : "en";
  els.source.textContent = current.source;
  els.year.textContent = current.year;

  els.translation.replaceChildren();
  const ref = current.reference ? ` · ${current.reference}` : "";
  els.translation.append(
    showGerman ? `German original${ref}` : `Translation: ${current.translation}${ref}`,
  );
  if (current.link) {
    const a = document.createElement("a");
    a.href = current.link;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Check the source";
    els.translation.append(" · ", a);
  }

  els.placeholder.hidden = true;
  els.quote.hidden = false;

  const hasGerman = Boolean(current.german);
  els.germanToggle.disabled = !hasGerman;
  els.germanLabel.classList.toggle("disabled", !hasGerman);
  els.germanLabel.title = hasGerman ? "" : "No German original for this one";
  els.replay.disabled = false;
  els.copy.disabled = false;
  els.share.disabled = false;
}

function stamp() {
  els.quote.classList.remove("stamp");
  void els.quote.offsetWidth; // restart the "freshly printed" animation
  els.quote.classList.add("stamp");
}

function say() {
  if (!current) return;
  document.body.classList.add("speaking");
  const result = speak(current, mode(), () => document.body.classList.remove("speaking"));
  updateNote(result.germanVoiceFound, result.voice);
}

let lastVoice = "";

function updateNote(germanVoiceFound = true, voice = lastVoice) {
  lastVoice = voice;
  if (voice === "recording") {
    els.note.textContent = "";
  } else if (!speechSupported()) {
    els.note.textContent = "This browser can't read aloud, but the insults still sting.";
  } else if (!germanVoiceFound || noGermanVoice()) {
    els.note.textContent = `No German voice was found, so the default voice is reading (${voice}).`;
  } else {
    els.note.textContent = voice ? `Read by ${voice}` : "";
  }
}

function plainText(i: Insult): string {
  const body = mode() === "german" && i.german ? i.german : i.english;
  return `“${body}” — Martin Luther, ${i.source} (${i.year})`;
}

function flash(msg: string) {
  els.status.textContent = msg;
  window.setTimeout(() => {
    if (els.status.textContent === msg) els.status.textContent = "";
  }, 2200);
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    flash("Copied.");
  } catch {
    // Older browsers: fall back to a hidden text box.
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    box.style.position = "fixed";
    box.style.opacity = "0";
    document.body.append(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    flash(ok ? "Copied." : "Couldn't copy. Select the text and copy it by hand.");
  }
}

const canShare = typeof navigator.share === "function";
if (!canShare) els.share.textContent = "Copy link";

els.insult.addEventListener("click", () => {
  current = drawNext();
  render();
  stamp();
  say(); // must start inside the tap, or iPhone stays silent
});

els.replay.addEventListener("click", say);

els.germanToggle.addEventListener("change", () => {
  render();
  say();
});

els.copy.addEventListener("click", () => {
  if (current) copyText(plainText(current));
});

els.share.addEventListener("click", async () => {
  if (!current) return;
  if (canShare) {
    try {
      await navigator.share({ title: "Luther Insults", text: plainText(current), url: location.href });
    } catch {
      /* share sheet closed */
    }
  } else {
    copyText(`${plainText(current)}\n${location.href}`);
  }
});

// Stop talking when the page is hidden (e.g. switching apps on iPhone).
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stop();
    document.body.classList.remove("speaking");
  }
});

onVoicesChanged(() => updateNote());
updateNote();
