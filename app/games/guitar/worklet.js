/* Audio thread: for every 128-sample block (about 3 ms), with its time on the audio clock: the loudness, and the
   loudness of the sample-to-sample change ("bite"). A pick or strum on an acoustic guitar is a sharp attack, so the bite
   jumps even when a phone microphone hears the guitar faintly, while the body's boom, hum and room noise barely move it.
   Sent in small batches; the page finds strums in it (GRhythm.onsets) and lines them up with the clicks. */
class GuitarEnergy extends AudioWorkletProcessor {
  /* 0.21: also the low band (under ~200 Hz, the bass strings) and the high band (over ~2 kHz), for telling a down
     strum from an up strum (GStrum) */
  constructor() { super(); this.buf = []; this.prev = 0; this.lo = 0; this.lo2 = 0; this.mid = 0;
    this.aL = 1 - Math.exp(-2 * Math.PI * 200 / sampleRate); this.aH = 1 - Math.exp(-2 * Math.PI * 2000 / sampleRate); }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      let s = 0, d = 0, sl = 0, sb = 0, p = this.prev, lo = this.lo, lo2 = this.lo2, mid = this.mid;
      const aL = this.aL, aH = this.aH;
      for (let i = 0; i < ch.length; i++) {
        const x = ch[i], y = x - p; s += x * x; d += y * y; p = x;
        lo += aL * (x - lo); lo2 += aL * (lo - lo2); mid += aH * (x - mid); const hi = x - mid;
        sl += lo2 * lo2; sb += hi * hi;
      }
      this.prev = p; this.lo = lo; this.lo2 = lo2; this.mid = mid;
      const n = ch.length;
      this.buf.push(currentTime, Math.sqrt(s / n), Math.sqrt(d / n), Math.sqrt(sl / n), Math.sqrt(sb / n));
      if (this.buf.length >= 40) { this.port.postMessage(new Float64Array(this.buf)); this.buf = []; }
    }
    return true;
  }
}
registerProcessor("guitar-energy", GuitarEnergy);
