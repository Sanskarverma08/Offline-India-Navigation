/**
 * Audio Visualizer
 * Canvas-based animated waveform bars during voice recording.
 */

export class AudioVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.analyser = null;
    this.dataArray = null;
    this.isActive = false;
    this._animFrame = null;
    this.barCount = 32;
  }

  /**
   * Connect to an AnalyserNode and start visualizing
   * @param {AnalyserNode} analyser
   */
  start(analyser) {
    this.analyser = analyser;
    this.dataArray = new Uint8Array(analyser.frequencyBinCount);
    this.isActive = true;
    this._animate();
  }

  /**
   * Stop the visualizer
   */
  stop() {
    this.isActive = false;
    if (this._animFrame) {
      cancelAnimationFrame(this._animFrame);
      this._animFrame = null;
    }
    this._drawIdle();
  }

  _animate() {
    if (!this.isActive) return;

    this._draw();
    this._animFrame = requestAnimationFrame(() => this._animate());
  }

  _draw() {
    const { canvas, ctx, analyser, dataArray } = this;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.scale(dpr, dpr);

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    // Clear
    ctx.clearRect(0, 0, w, h);

    if (!analyser || !dataArray) return;

    analyser.getByteFrequencyData(dataArray);

    const barWidth = (w / this.barCount) * 0.6;
    const gap = (w / this.barCount) * 0.4;
    const maxBarHeight = h * 0.85;

    for (let i = 0; i < this.barCount; i++) {
      // Sample from the frequency data
      const dataIndex = Math.floor((i / this.barCount) * dataArray.length * 0.5);
      const value = dataArray[dataIndex] / 255;

      const barHeight = Math.max(2, value * maxBarHeight);
      const x = i * (barWidth + gap) + gap / 2;
      const y = (h - barHeight) / 2;

      // Gradient color based on intensity
      const hue = 190 + value * 30; // Cyan to blue
      const alpha = 0.4 + value * 0.6;

      ctx.fillStyle = `hsla(${hue}, 100%, 60%, ${alpha})`;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 2);
      ctx.fill();

      // Glow on high values
      if (value > 0.5) {
        ctx.shadowColor = `hsla(${hue}, 100%, 60%, 0.4)`;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }
    }
  }

  _drawIdle() {
    const { canvas, ctx } = this;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.scale(dpr, dpr);

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    ctx.clearRect(0, 0, w, h);

    // Draw subtle idle bars
    const barWidth = (w / this.barCount) * 0.6;
    const gap = (w / this.barCount) * 0.4;

    for (let i = 0; i < this.barCount; i++) {
      const x = i * (barWidth + gap) + gap / 2;
      const barHeight = 2;
      const y = (h - barHeight) / 2;

      ctx.fillStyle = 'rgba(0, 212, 255, 0.15)';
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 1);
      ctx.fill();
    }
  }
}
