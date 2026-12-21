/**
 * Whisper STT Web Worker
 * Runs the Whisper speech-to-text pipeline in a background thread
 * using @huggingface/transformers (ONNX Runtime WASM).
 */

import { pipeline, env } from '@huggingface/transformers';

// Configure: allow local model caching, no remote code execution
env.allowRemoteModels = true;
env.allowLocalModels = false;

let transcriber = null;

/**
 * Initialize the Whisper pipeline
 */
async function loadModel() {
  try {
    self.postMessage({ type: 'status', message: 'Loading Whisper model…' });

    transcriber = await pipeline(
      'automatic-speech-recognition',
      'onnx-community/whisper-tiny.en',
      {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (progress) => {
          if (progress.status === 'downloading' || progress.status === 'progress') {
            const pct = progress.progress ? Math.round(progress.progress) : 0;
            self.postMessage({
              type: 'progress',
              progress: pct,
              message: `Downloading model… ${pct}%`,
            });
          } else if (progress.status === 'ready') {
            self.postMessage({
              type: 'progress',
              progress: 100,
              message: 'Model ready',
            });
          }
        },
      }
    );

    self.postMessage({ type: 'ready' });
  } catch (error) {
    self.postMessage({ type: 'error', message: error.message });
  }
}

/**
 * Transcribe audio data
 * @param {Float32Array} audioData - 16kHz mono audio samples
 */
async function transcribe(audioData) {
  if (!transcriber) {
    self.postMessage({ type: 'error', message: 'Model not loaded yet' });
    return;
  }

  try {
    self.postMessage({ type: 'status', message: 'Transcribing…' });

    const result = await transcriber(audioData, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: false,
    });

    const text = result.text.trim();
    self.postMessage({ type: 'transcript', text });
  } catch (error) {
    self.postMessage({ type: 'error', message: `Transcription failed: ${error.message}` });
  }
}

// Handle messages from main thread
self.onmessage = async (event) => {
  const { type, audioData } = event.data;

  switch (type) {
    case 'load':
      await loadModel();
      break;
    case 'transcribe':
      await transcribe(audioData);
      break;
    default:
      console.warn('Unknown message type:', type);
  }
};
