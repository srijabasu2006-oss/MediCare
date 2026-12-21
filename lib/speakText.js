'use client';

const LANG_TO_LOCALE = {
  en: 'en-IN',
  hi: 'hi-IN',
  bn: 'bn-IN',
  ta: 'ta-IN',
  ml: 'ml-IN',
  te: 'te-IN',
};

let currentAudio = null;

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore; best-effort silence.
    }
  }
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.src = '';
    } catch {
      // Ignore.
    }
    currentAudio = null;
  }
}

function normalizeLang(value) {
  return String(value || '').toLowerCase().replace('_', '-');
}

function hasNativeVoice(langCode) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return false;
  const target = normalizeLang(LANG_TO_LOCALE[langCode] || langCode);
  return voices.some((voice) => normalizeLang(voice.lang) === target);
}

export async function speakInLanguage(text, selectedLangCode) {
  if (!text) return;
  stopSpeaking();

  const code = String(selectedLangCode || 'en').toLowerCase();
  const locale = LANG_TO_LOCALE[code] || `${code}-IN`;

  if (hasNativeVoice(code)) {
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = locale;
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((v) => normalizeLang(v.lang) === normalizeLang(locale));
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
    return;
  }

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: String(text), lang: code }),
    });
    if (!res.ok) throw new Error(`TTS API failed: ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    currentAudio = audio;
    const release = () => {
      if (currentAudio === audio) currentAudio = null;
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore.
      }
    };
    audio.onended = release;
    audio.onerror = release;
    await audio.play();
  } catch (err) {
    console.error('MediCare TTS fallback failed:', err);
  }
}
