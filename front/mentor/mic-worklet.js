class MicFrames extends AudioWorkletProcessor {
  constructor() {
    super();
    this.enabled = false;
    this.frame = new Float32Array(2048);
    this.offset = 0;
    this.port.onmessage = ({data}) => {
      this.enabled = data;
      this.offset = 0;
    };
  }

  process(inputs) {
    if (this.enabled && inputs[0]?.[0]) {
      const samples = inputs[0][0];
      for (const sample of samples) {
        this.frame[this.offset++] = sample;
        if (this.offset === this.frame.length) {
          this.port.postMessage(this.frame, [this.frame.buffer]);
          this.frame = new Float32Array(2048);
          this.offset = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor('mic-frames', MicFrames);
