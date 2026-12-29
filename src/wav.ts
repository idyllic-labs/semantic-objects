/* A tune as a sound file, so a terminal can play one. */
const HZ = [261.63, 293.66, 329.63, 392, 440], RATE = 22050;

/** One soft triangle note for each step, two steps to a beat. */
export function wav(tune: { heights: number[]; tempo: number }): Uint8Array {
  const step = 30 / tune.tempo, n = Math.ceil((tune.heights.length * step + 0.4) * RATE), sound = new Float32Array(n);
  tune.heights.forEach((h, i) => {
    const hz = HZ[Math.round(h * 4)], from = Math.floor(i * step * RATE);
    for (let k = 0; k < RATE * 0.5 && from + k < n; k++) {
      const t = k / RATE, x = (t * hz) % 1;
      sound[from + k] += (4 * Math.abs(x - 0.5) - 1) * 0.28 * Math.min(1, t / 0.012) * Math.exp(-t * 7);
    }
  });
  const out = new DataView(new ArrayBuffer(44 + n * 2)), tag = (at: number, s: string) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  tag(0, "RIFF"); out.setUint32(4, 36 + n * 2, true); tag(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, RATE, true); out.setUint32(28, RATE * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); tag(36, "data"); out.setUint32(40, n * 2, true);
  sound.forEach((v, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Uint8Array(out.buffer);
}
