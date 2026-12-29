import { getAIConfig } from './aiJournalStorage';

export interface VoiceSessionCallbacks {
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onStatus?: (status: 'requesting_mic' | 'listening' | 'transcribing' | 'idle') => void;
  onError: (msg: string) => void;
}

export interface VoiceSessionController {
  stop: () => void;
  engine: 'webspeech' | 'mediarecorder';
}

type SpeechRecCtor = new () => {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result || '');
      const base64 = res.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });

async function transcribeAudioBlob(blob: Blob): Promise<string> {
  const config = getAIConfig();
  if (!config?.apiKey) {
    throw new Error(
      'Voice recognition is blocked in this browser/webview. Open in Chrome/Edge, press Win+H to dictate, or add a Gemini/OpenAI API key for offline transcription.'
    );
  }

  if (config.provider === 'gemini') {
    const base64 = await blobToBase64(blob);
    const model = config.model || 'gemini-2.0-flash';
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${config.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: 'Transcribe this spoken trading note accurately. It may be in English or Hinglish. Return ONLY the transcript text, nothing else.',
                },
                {
                  inline_data: {
                    mime_type: blob.type || 'audio/webm',
                    data: base64,
                  },
                },
              ],
            },
          ],
        }),
      }
    );
    if (!resp.ok) throw new Error(`Transcription API error (${resp.status}).`);
    const data = await resp.json();
    return String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
  }

  if (config.provider === 'openai' || config.provider === 'groq') {
    const url =
      config.provider === 'groq'
        ? 'https://api.groq.com/openai/v1/audio/transcriptions'
        : 'https://api.openai.com/v1/audio/transcriptions';
    const fd = new FormData();
    const ext = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm';
    fd.append('file', blob, `voice.${ext}`);
    fd.append('model', config.provider === 'groq' ? 'whisper-large-v3-turbo' : 'whisper-1');
    const resp = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey}` },
      body: fd,
    });
    if (!resp.ok) throw new Error(`Whisper API error (${resp.status}).`);
    const data = await resp.json();
    return String(data?.text || '').trim();
  }

  throw new Error('Speech recognition is unavailable here. Add a Gemini, OpenAI, or Groq key, or press Win+H to dictate.');
}

function startMediaRecorderFallback(
  stream: MediaStream,
  callbacks: VoiceSessionCallbacks
): VoiceSessionController {
  const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
  const mimeType = mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks: BlobPart[] = [];
  let stopped = false;

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    if (chunks.length === 0) {
      callbacks.onStatus?.('idle');
      return;
    }
    callbacks.onStatus?.('transcribing');
    try {
      const blob = new Blob(chunks, { type: mimeType || 'audio/webm' });
      const text = await transcribeAudioBlob(blob);
      if (text) callbacks.onFinal(text);
      else callbacks.onError('No speech detected. Try speaking closer to the mic.');
    } catch (err) {
      callbacks.onError((err as Error).message || 'Could not transcribe audio.');
    } finally {
      callbacks.onStatus?.('idle');
    }
  };

  recorder.onerror = () => {
    stream.getTracks().forEach((t) => t.stop());
    callbacks.onStatus?.('idle');
    callbacks.onError('Microphone recording failed.');
  };

  recorder.start();
  callbacks.onStatus?.('listening');

  return {
    engine: 'mediarecorder',
    stop: () => {
      if (!stopped && recorder.state !== 'inactive') {
        stopped = true;
        recorder.stop();
      }
    },
  };
}

/**
 * Dual-engine voice dictation:
 * 1. Requests real microphone permission via getUserMedia first (fixes silent fails in WebViews/Chrome).
 * 2. Uses continuous live SpeechRecognition (en-IN) with live interim text when available.
 * 3. Automatically falls back to MediaRecorder + BYOK Gemini/OpenAI/Groq Whisper if SpeechRecognition
 *    is missing or hits a "network"/"service-not-allowed" block (common in embedded browsers/Brave).
 */
export async function startSmartVoiceDictation(
  callbacks: VoiceSessionCallbacks
): Promise<VoiceSessionController | null> {
  callbacks.onStatus?.('requesting_mic');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    callbacks.onStatus?.('idle');
    callbacks.onError('Microphone access is unavailable in this browser. Try HTTPS/localhost in Chrome or press Win+H.');
    return null;
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    callbacks.onStatus?.('idle');
    const name = (err as { name?: string })?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      callbacks.onError('Microphone permission denied. Allow microphone access in browser settings and try again.');
    } else if (name === 'NotFoundError') {
      callbacks.onError('No microphone detected on this device.');
    } else {
      callbacks.onError(`Microphone error: ${(err as Error).message || name}`);
    }
    return null;
  }

  const w = window as unknown as Record<string, unknown>;
  const SpeechRec = (w.SpeechRecognition || w.webkitSpeechRecognition) as SpeechRecCtor | undefined;

  if (!SpeechRec) {
    return startMediaRecorderFallback(stream, callbacks);
  }

  let finalAccumulated = '';
  let fellBack = false;
  let stoppedManually = false;
  let activeFallback: VoiceSessionController | null = null;
  let emittedAny = false;

  const recognition = new SpeechRec();
  recognition.lang = 'en-IN';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    callbacks.onStatus?.('listening');
  };

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const text = result[0]?.transcript || '';
      if (result.isFinal) {
        finalAccumulated += (finalAccumulated ? ' ' : '') + text.trim();
        emittedAny = true;
      } else {
        interim += text;
      }
    }
    callbacks.onInterim?.([finalAccumulated, interim.trim()].filter(Boolean).join(' '));
  };

  recognition.onerror = (event) => {
    const code = event.error;
    // Common Chromium/WebView/Brave failure: speech cloud blocked -> seamlessly fall back to MediaRecorder!
    if (!fellBack && (code === 'network' || code === 'service-not-allowed')) {
      fellBack = true;
      try { recognition.abort(); } catch {}
      activeFallback = startMediaRecorderFallback(stream, callbacks);
      return;
    }
    if (code === 'no-speech') {
      // Ignore quiet pause while user starts talking
      return;
    }
    if (code === 'not-allowed') {
      stream.getTracks().forEach((t) => t.stop());
      callbacks.onStatus?.('idle');
      callbacks.onError('Speech recognition permission denied. Allow microphone access and retry.');
      return;
    }
    if (!stoppedManually && code !== 'aborted') {
      callbacks.onError(`Voice error: ${code}`);
    }
  };

  recognition.onend = () => {
    if (fellBack) return;
    stream.getTracks().forEach((t) => t.stop());
    callbacks.onInterim?.('');
    if (finalAccumulated.trim()) {
      callbacks.onFinal(finalAccumulated.trim());
    } else if (!emittedAny && !stoppedManually) {
      callbacks.onError('No speech heard — tap Speak and talk clearly, then tap Stop.');
    }
    callbacks.onStatus?.('idle');
  };

  try {
    recognition.start();
  } catch {
    return startMediaRecorderFallback(stream, callbacks);
  }

  return {
    engine: 'webspeech',
    stop: () => {
      stoppedManually = true;
      if (activeFallback) {
        activeFallback.stop();
        return;
      }
      try {
        recognition.stop();
      } catch {
        stream.getTracks().forEach((t) => t.stop());
        callbacks.onStatus?.('idle');
      }
    },
  };
}
