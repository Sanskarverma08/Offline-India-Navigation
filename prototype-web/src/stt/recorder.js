/**
 * Audio Recorder Module
 * Captures microphone audio, resamples to 16kHz mono Float32Array
 * for Whisper STT consumption.
 */

export class AudioRecorder {
  constructor() {
    this.stream = null;
    this.audioContext = null;
    this.analyser = null;
    this.sourceNode = null;
    this.chunks = [];
    this.isRecording = false;
    this.scriptProcessor = null;
  }

  /**
   * Request microphone access and set up audio pipeline
   */
  async init() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        sampleRate: 16000,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });

    this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
      sampleRate: 16000,
    });

    this.sourceNode = this.audioContext.createMediaStreamSource(this.stream);

    // Analyser for visualization
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.8;
    this.sourceNode.connect(this.analyser);
  }

  /**
   * Start recording audio
   */
  startRecording() {
    if (this.isRecording) return;
    this.isRecording = true;
    this.chunks = [];

    // Use ScriptProcessorNode for capturing raw PCM data
    const bufferSize = 4096;
    this.scriptProcessor = this.audioContext.createScriptProcessor(bufferSize, 1, 1);

    this.scriptProcessor.onaudioprocess = (event) => {
      if (!this.isRecording) return;
      const inputData = event.inputBuffer.getChannelData(0);
      this.chunks.push(new Float32Array(inputData));
    };

    this.sourceNode.connect(this.scriptProcessor);
    this.scriptProcessor.connect(this.audioContext.destination);
  }

  /**
   * Stop recording and return the audio data as a Float32Array
   * @returns {Float32Array} 16kHz mono audio samples
   */
  stopRecording() {
    this.isRecording = false;

    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect();
      this.sourceNode.disconnect(this.scriptProcessor);
      this.scriptProcessor = null;
    }

    // Re-connect source to analyser only
    this.sourceNode.connect(this.analyser);

    // Concatenate all chunks
    const totalLength = this.chunks.reduce((acc, chunk) => acc + chunk.length, 0);
    const audioData = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of this.chunks) {
      audioData.set(chunk, offset);
      offset += chunk.length;
    }

    this.chunks = [];
    return audioData;
  }

  /**
   * Get the analyser node for audio visualization
   * @returns {AnalyserNode}
   */
  getAnalyser() {
    return this.analyser;
  }

  /**
   * Clean up resources
   */
  destroy() {
    if (this.scriptProcessor) {
      this.scriptProcessor.disconnect();
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
    }
    if (this.audioContext) {
      this.audioContext.close();
    }
  }
}
