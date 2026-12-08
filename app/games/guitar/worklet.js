/* Audio thread: loudness of every 128-sample block (about 3 ms) with its time on the audio clock, sent in small
   batches. The page finds strums in it (GRhythm.onsets) and lines them up with the metronome's clicks. */
class GuitarEnergy extends AudioWorkletProcessor {
  constructor() { super(); this.buf = []; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      let s = 0; for (let i = 0; i < ch.length; i++) s += ch[i] * ch[i];
      this.buf.push(currentTime, Math.sqrt(s / ch.length));
      if (this.buf.length >= 16) { this.port.postMessage(new Float64Array(this.buf)); this.buf = []; }
    }
    return true;
  }
}
registerProcessor("guitar-energy", GuitarEnergy);
