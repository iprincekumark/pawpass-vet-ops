class Pcm16Processor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.targetRate = 16000;
    this.buffer = [];
    this.chunkSamples = 1600; // 100ms chunks at 16 kHz
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) {
      return true;
    }

    const channelData = input[0];
    const ratio = sampleRate / this.targetRate;

    let sumSquares = 0;
    for (let i = 0; i < channelData.length; i++) {
      sumSquares += channelData[i] * channelData[i];
    }
    const rms = Math.sqrt(sumSquares / channelData.length);

    if (Math.abs(ratio - 1) < 0.01) {
      for (let i = 0; i < channelData.length; i++) {
        this.buffer.push(channelData[i]);
      }
    } else {
      const outputLen = Math.floor(channelData.length / ratio);
      for (let i = 0; i < outputLen; i++) {
        const srcIdx = Math.min(Math.floor(i * ratio), channelData.length - 1);
        this.buffer.push(channelData[srcIdx]);
      }
    }

    while (this.buffer.length >= this.chunkSamples) {
      const chunk = this.buffer.splice(0, this.chunkSamples);
      const pcm16 = new Int16Array(chunk.length);
      for (let i = 0; i < chunk.length; i++) {
        const s = Math.max(-1, Math.min(1, chunk[i]));
        pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      this.port.postMessage(
        { pcm16: pcm16.buffer, level: Math.min(1, rms * 5) },
        [pcm16.buffer]
      );
    }

    return true;
  }
}

registerProcessor('pcm16-processor', Pcm16Processor);