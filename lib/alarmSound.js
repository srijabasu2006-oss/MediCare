'use client';

import { speakInLanguage, stopSpeaking } from './speakText';
import { TRANSLATIONS } from '@/app/lib/translations';

const ALARM_FREQS = [880, 1046.5, 1318.5];

let audioCtx = null;
let loopTimer = null;
let announceTimer = null;

function audioContext() {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  return audioCtx;
}

export function unlockAudio() {
  const ctx = audioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function playChime() {
  const ctx = audioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const start = ctx.currentTime;
  ALARM_FREQS.forEach((freq, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.14, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0005, start + 0.55);
    const delay = index * 0.055;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start + delay);
    osc.stop(start + delay + 0.7);
  });
}

export function startAlarmLoop() {
  stopAlarm();
  playChime();
  loopTimer = setInterval(playChime, 3000);
}

export function stopAlarm() {
  if (loopTimer) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
  stopAnnouncement();
  const ctx = audioCtx;
  if (ctx && ctx.state !== 'closed') {
    try {
      ctx.close();
    } catch {
      // Ignore closure failures; a fresh context is created on next unlock.
    }
  }
  audioCtx = null;
}

export function getSpeechVoice(lang = 'en-US') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }

  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const normalize = (value) =>
    String(value || '').toLowerCase().replace('_', '-');
  const target = normalize(lang);
  const base = target.split('-')[0];

  return (
    voices.find((voice) => normalize(voice.lang) === target) ||
    voices.find((voice) => normalize(voice.lang) === base) ||
    voices.find((voice) => normalize(voice.lang).startsWith(`${base}-`)) ||
    voices.find((voice) => normalize(voice.lang).startsWith(base)) ||
    null
  );
}

export function createSpeechUtterance(
  text,
  lang = 'en-US',
  rate = 0.92
) {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  utterance.pitch = 1.0;

  const voice = getSpeechVoice(lang);
  if (voice) utterance.voice = voice;

  return utterance;
}

export function speakText(text, lang = 'en-US', rate = 0.92) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(createSpeechUtterance(text, lang, rate));
}

export function startAnnouncementLoop(medicationName, dosage, speechLang = 'en-US') {
  stopAnnouncement();
  const langCode = String(speechLang || 'en-US').split('-')[0].toLowerCase();
  const t = TRANSLATIONS[langCode] || TRANSLATIONS.en;
  const alarmText = t.speechAlarmDue
    ? t.speechAlarmDue(medicationName, dosage || 'as directed')
    : `Medication due. ${medicationName}, ${dosage || 'as directed'}.`;
  const speak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    speakInLanguage(alarmText, langCode);
  };
  speak();
  announceTimer = setInterval(speak, 7000);
}

export function stopAnnouncement() {
  if (announceTimer) {
    clearInterval(announceTimer);
    announceTimer = null;
  }
  stopSpeaking();
}
