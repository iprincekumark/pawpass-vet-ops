import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClinicSnapshot, TranscriptItem } from '../types';

export type LiveStatus = 'idle' | 'connecting' | 'listening' | 'speaking' | 'interrupted' | 'error';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToInt16Array(base64: string): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export function useGeminiLive(onStateSync: (snapshot: ClinicSnapshot) => void) {
  const [status, setStatus] = useState<LiveStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [bargeInCount, setBargeInCount] = useState<number>(0);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextPlayTimeRef = useRef<number>(0);
  const onStateSyncRef = useRef(onStateSync);

  useEffect(() => {
    onStateSyncRef.current = onStateSync;
  }, [onStateSync]);

  const appendTranscript = useCallback((role: TranscriptItem['role'], text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && Date.now() - Number(last.id.split('-')[0]) < 4500) {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...last,
          text: `${last.text} ${clean}`.replace(/\s+/g, ' '),
        };
        return updated;
      }
      return [
        ...prev.slice(-30),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role,
          text: clean,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        },
      ];
    });
  }, []);

  const flushPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    }
    activeSourcesRef.current = [];
    if (playbackCtxRef.current) {
      nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
    } else {
      nextPlayTimeRef.current = 0;
    }
  }, []);

  const enqueuePcm24Audio = useCallback((base64Data: string) => {
    const ctx = playbackCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const int16 = base64ToInt16Array(base64Data);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }

    const audioBuffer = ctx.createBuffer(1, float32.length, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextPlayTimeRef.current);
    source.start(startAt);
    nextPlayTimeRef.current = startAt + audioBuffer.duration;

    activeSourcesRef.current.push(source);
    setStatus('speaking');

    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
      if (activeSourcesRef.current.length === 0) {
        setStatus((curr) => (curr === 'speaking' ? 'listening' : curr));
      }
    };
  }, []);

  const stopSession = useCallback(() => {
    flushPlaybackQueue();

    if (workletNodeRef.current) {
      workletNodeRef.current.disconnect();
      workletNodeRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (captureCtxRef.current) {
      void captureCtxRef.current.close();
      captureCtxRef.current = null;
    }
    if (playbackCtxRef.current) {
      void playbackCtxRef.current.close();
      playbackCtxRef.current = null;
    }
    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.close(1000);
      }
      wsRef.current = null;
    }

    setMicLevel(0);
    setSessionStartedAt(null);
    setStatus('idle');
  }, [flushPlaybackQueue]);

  const startSession = useCallback(async () => {
    try {
      setError(null);
      setStatus('connecting');

      // 1. Setup 24 kHz playback context
      const playbackCtx = new AudioContext({ sampleRate: 24000 });
      playbackCtxRef.current = playbackCtx;
      nextPlayTimeRef.current = playbackCtx.currentTime;

      // 2. Request mic with strong browser noise suppression + echo cancellation for noisy clinics
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const captureCtx = new AudioContext({ sampleRate: 16000 });
      captureCtxRef.current = captureCtx;
      await captureCtx.audioWorklet.addModule('/audio-processor.js');

      const source = captureCtx.createMediaStreamSource(stream);
      const workletNode = new AudioWorkletNode(captureCtx, 'pcm16-processor');
      workletNodeRef.current = workletNode;
      source.connect(workletNode);

      // 3. Connect WebSocket to our backend Vertex AI Live proxy
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/live`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      workletNode.port.onmessage = (event) => {
        const { pcm16, level } = event.data as { pcm16: ArrayBuffer; level: number };
        setMicLevel(level);
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              realtimeInput: {
                mediaChunks: [
                  {
                    mimeType: 'audio/pcm;rate=16000',
                    data: arrayBufferToBase64(pcm16),
                  },
                ],
              },
            })
          );
        }
      };

      ws.onmessage = (event) => {
        let msg: Record<string, any>;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'session_ready') {
          setStatus('listening');
          setSessionStartedAt(Date.now());
          if (msg.snapshot) onStateSyncRef.current(msg.snapshot);
          appendTranscript(
            'system',
            'Gemini Live Voice session connected (AEC + Noise Suppression active). Speak naturally or interrupt anytime.'
          );
          return;
        }

        if (msg.type === 'state_sync') {
          if (msg.snapshot) onStateSyncRef.current(msg.snapshot);
          if (Array.isArray(msg.toolsExecuted)) {
            appendTranscript('system', `Tool executed: ${msg.toolsExecuted.join(', ')}`);
          }
          return;
        }

        if (msg.type === 'proxy_error') {
          setError(msg.message || 'Voice proxy error');
          setStatus('error');
          return;
        }

        if (msg.type === 'session_closed') {
          appendTranscript('system', `Session closed (${msg.reason || 'completed'}).`);
          stopSession();
          return;
        }

        const serverContent = msg.serverContent;
        if (!serverContent) return;

        // BARGE-IN HANDLER: Immediately flush speaker playback when Gemini detects vet interruption
        if (serverContent.interrupted) {
          flushPlaybackQueue();
          setBargeInCount((c) => c + 1);
          setStatus('interrupted');
          appendTranscript('system', '⚡ Barge-In detected — agent audio flushed immediately.');
          setTimeout(() => {
            setStatus((curr) => (curr === 'interrupted' ? 'listening' : curr));
          }, 1200);
          return;
        }

        if (serverContent.inputTranscription?.text) {
          appendTranscript('vet', serverContent.inputTranscription.text);
        }
        if (serverContent.outputTranscription?.text) {
          appendTranscript('agent', serverContent.outputTranscription.text);
        }

        const parts = serverContent.modelTurn?.parts;
        if (Array.isArray(parts)) {
          for (const part of parts) {
            if (part.inlineData?.mimeType?.startsWith('audio/pcm') && part.inlineData?.data) {
              enqueuePcm24Audio(part.inlineData.data);
            }
          }
        }
      };

      ws.onerror = () => {
        setError('WebSocket connection error. Verify backend is running and GCP auth is active.');
        setStatus('error');
      };

      ws.onclose = () => {
        setStatus((curr) => (curr === 'error' ? 'error' : 'idle'));
      };
    } catch (err: any) {
      setError(err?.message || 'Microphone or Live API initialization failed.');
      setStatus('error');
      stopSession();
    }
  }, [appendTranscript, enqueuePcm24Audio, flushPlaybackQueue, stopSession]);

  const sendTextCommand = useCallback(
    (text: string) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      flushPlaybackQueue();
      appendTranscript('vet', text);
      ws.send(
        JSON.stringify({
          clientContent: {
            turns: [{ role: 'user', parts: [{ text }] }],
            turnComplete: true,
          },
        })
      );
    },
    [appendTranscript, flushPlaybackQueue]
  );

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, [stopSession]);

  return {
    status,
    error,
    micLevel,
    bargeInCount,
    transcripts,
    sessionStartedAt,
    startSession,
    stopSession,
    sendTextCommand,
    flushPlaybackQueue,
  };
}