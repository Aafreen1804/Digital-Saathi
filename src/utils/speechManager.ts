import { SUPPORTED_LANGUAGES } from '../data/languages';
import type { SupportedLanguageCode } from '../types/saathi';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return typeof window !== 'undefined' && getSpeechRecognitionCtor() !== null;
}

export function startVoiceRecognition(params: {
  language: SupportedLanguageCode;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    params.onError('Browser speech recognition is unavailable here. Tap any quick voice prompt or test on Chrome/Android.');
    params.onEnd();
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = SUPPORTED_LANGUAGES[params.language].bcp47;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let latestFinal = '';
  let latestInterim = '';

  recognition.onresult = (event: SpeechRecognitionEventLike) => {
    let finalChunk = '';
    let interimChunk = '';
    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      const transcript = result[0]?.transcript ?? '';
      if (result.isFinal) {
        finalChunk += transcript;
      } else {
        interimChunk += transcript;
      }
    }
    if (finalChunk) {
      latestFinal = finalChunk.trim();
      params.onFinal(latestFinal);
    } else if (interimChunk) {
      latestInterim = interimChunk.trim();
      params.onInterim(latestInterim);
    }
  };

  recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
    const code = event.error;
    if (code === 'aborted') return;
    if (code === 'not-allowed') {
      params.onError('Microphone permission is blocked. Allow mic access in your browser, or use a quick voice action.');
    } else if (code === 'no-speech') {
      params.onError('Listening paused — tap the Mic button to speak.');
    } else {
      params.onError(`Voice capture paused (${code}). Tap the Mic button to speak again.`);
    }
  };

  recognition.onend = () => {
    if (!latestFinal && latestInterim) {
      params.onFinal(latestInterim);
    }
    params.onEnd();
  };

  try {
    recognition.start();
  } catch {
    params.onError('Could not start voice capture. Tap the Mic button to retry.');
    params.onEnd();
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // Ignore already-stopped instance
    }
  };
}

export function speakMultilingualText(
  text: string,
  language: SupportedLanguageCode,
  onStatus?: (info: { speaking: boolean; fallbackNote?: string }) => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onStatus?.({ speaking: false });
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const langConfig = SUPPORTED_LANGUAGES[language];
  const voices = window.speechSynthesis.getVoices();

  let matchedVoice: SpeechSynthesisVoice | undefined;
  for (const tag of [langConfig.bcp47, ...langConfig.ttsFallbackCodes]) {
    matchedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(tag.toLowerCase()));
    if (matchedVoice) break;
  }

  let fallbackNote: string | undefined;
  if (matchedVoice) {
    utterance.voice = matchedVoice;
    utterance.lang = matchedVoice.lang;
    if (!matchedVoice.lang.toLowerCase().startsWith(language)) {
      fallbackNote = `Browser lacks a native ${langConfig.name} TTS voice; speaking with ${matchedVoice.lang}.`;
    }
  } else {
    utterance.lang = langConfig.bcp47;
    if (language !== 'en') {
      fallbackNote = `Using system voice fallback for ${langConfig.name}.`;
    }
  }

  utterance.rate = 0.96;
  utterance.onstart = () => onStatus?.({ speaking: true, fallbackNote });
  utterance.onend = () => onStatus?.({ speaking: false, fallbackNote });
  utterance.onerror = () => onStatus?.({ speaking: false, fallbackNote });

  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
