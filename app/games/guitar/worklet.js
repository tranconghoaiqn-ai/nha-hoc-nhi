/* Audio thread: for every 128-sample block (about 3 ms), with its time on the audio clock: the loudness, and the
   loudness of the sample-to-sample change ("bite"). A pick or strum on an acoustic guitar is a sharp attack, so the bite
   jumps even when a phone microphone hears the guitar faintly, while the body's boom, hum and room noise barely move it.
   Sent in small batches; the page finds strums in it (GRhythm.onsets) and lines them up with the clicks. */
class GuitarEnergy extends AudioWorkletProcessor {
  constructor() { super(); this.buf = []; this.prev = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      let s = 0, d = 0, p = this.prev;
      for (let i = 0; i < ch.length; i++) { const x = ch[i], y = x - p; s += x * x; d += y * y; p = x; }
      this.prev = p;
      this.buf.push(currentTime, Math.sqrt(s / ch.length), Math.sqrt(d / ch.length));
      if (this.buf.length >= 24) { this.port.postMessage(new Float64Array(this.buf)); this.buf = []; }
    }
    return true;
  }
}
registerProcessor("guitar-energy", GuitarEnergy);
