/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Zero-API-Key Browser Voice Utility
 * Uses built-in Web Speech API (speechSynthesis + SpeechRecognition) and MediaRecorder
 * so voice briefings, audio playback, and live speech-to-text work completely offline
 * and without requiring any external API keys.
 */

export type VoiceLangCode = 'en' | 'hi' | 'te';

export function getBcp47Lang(lang: VoiceLangCode | string): string {
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'te') return 'te-IN';
  return 'en-IN';
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
}

export function stopBrowserSpeech(): void {
  try {
    if (isSpeechSynthesisSupported()) {
      window.speechSynthesis.cancel();
    }
  } catch {}
}

export function speakBrowserText(
  text: string,
  lang: VoiceLangCode | string = 'en',
  callbacks?: {
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    callbacks?.onError?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const bcp47 = getBcp47Lang(lang);
    utterance.lang = bcp47;
    utterance.rate = 0.96;
    utterance.pitch = 1.0;

    // Pick a matching local/OS voice when available
    try {
      const voices = window.speechSynthesis.getVoices();
      if (Array.isArray(voices) && voices.length > 0) {
        const exact = voices.find((v) => v.lang?.toLowerCase() === bcp47.toLowerCase());
        const prefix = voices.find((v) => v.lang?.toLowerCase().startsWith(bcp47.slice(0, 2).toLowerCase()));
        if (exact) utterance.voice = exact;
        else if (prefix) utterance.voice = prefix;
      }
    } catch {}

    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onError?.();

    callbacks?.onStart?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onError?.();
    return false;
  }
}

export interface VoiceCaptureHandle {
  stop: () => void;
}

/**
 * Starts dual browser voice capture (MediaRecorder audio blob + Web Speech Recognition live transcript)
 * completely without external API keys. Gracefully handles headless/restricted environments.
 */
export async function startBrowserVoiceCapture(options: {
  lang?: VoiceLangCode | string;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onAudioReady?: (audioUrl: string) => void;
  onTick?: (seconds: number) => void;
  onError?: (msg: string) => void;
}): Promise<VoiceCaptureHandle> {
  let mediaRecorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let recognition: any = null;
  let timerId: ReturnType<typeof setInterval> | null = null;
  let stopped = false;
  let elapsed = 0;
  const chunks: Blob[] = [];

  stopBrowserSpeech();

  // 1. Timer tick
  timerId = setInterval(() => {
    elapsed += 1;
    options.onTick?.(elapsed);
  }, 1000);

  // 2. Native Browser Speech-to-Text (Zero API Key)
  try {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRec) {
      recognition = new SpeechRec();
      recognition.lang = getBcp47Lang(options.lang || 'en');
      recognition.continuous = true;
      recognition.interimResults = true;

      let committedText = '';
      recognition.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = String(event.results[i]?.[0]?.transcript || '').trim();
          if (!piece) continue;
          if (event.results[i].isFinal) {
            committedText = committedText ? `${committedText} ${piece}` : piece;
            options.onTranscript?.(committedText, true);
          } else {
            interim = interim ? `${interim} ${piece}` : piece;
          }
        }
        if (interim) {
          const combined = committedText ? `${committedText} ${interim}` : interim;
          options.onTranscript?.(combined, false);
        }
      };

      recognition.onerror = () => {
        // Non-fatal: MediaRecorder audio still works even if SpeechRecognition isn't permitted
      };

      recognition.start();
    }
  } catch {}

  // 3. Microphone Audio Recording via MediaRecorder
  try {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!stopped && typeof MediaRecorder !== 'undefined') {
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        mediaRecorder.onstop = () => {
          try {
            if (chunks.length > 0) {
              const blob = new Blob(chunks, { type: 'audio/webm' });
              const url = URL.createObjectURL(blob);
              options.onAudioReady?.(url);
            } else {
              options.onAudioReady?.('VOICE_MEMO_CAPTURED');
            }
          } catch {
            options.onAudioReady?.('VOICE_MEMO_CAPTURED');
          }
          try {
            stream?.getTracks().forEach((t) => t.stop());
          } catch {}
        };
        mediaRecorder.start();
      }
    }
  } catch {
    options.onError?.('Microphone permission unavailable; you can type or use text speech playback.');
  }

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      try {
        recognition?.stop();
      } catch {}
      if (mediaRecorder && mediaRecorder.state === 'recording') {
        try {
          mediaRecorder.stop();
        } catch {
          options.onAudioReady?.('VOICE_MEMO_CAPTURED');
        }
      } else {
        try {
          stream?.getTracks().forEach((t) => t.stop());
        } catch {}
        options.onAudioReady?.('VOICE_MEMO_CAPTURED');
      }
    },
  };
}
