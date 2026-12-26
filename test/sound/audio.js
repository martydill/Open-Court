// A stand-in for the browser's audio, which writes down what is connected to what and what every value was set to.
class Value { constructor(v) { this.value = v; this.set = []; } setValueAtTime(v, t) { this.value = v; this.set.push([v, t]); return this.check(v, t); } setTargetAtTime(v, t, k) { this.value = v; this.set.push([v, t, k]); return this.check(v, t, k); } cancelScheduledValues() { return this; } check(...l) { if (!l.every(Number.isFinite)) throw new TypeError('The provided float value is non-finite.'); return this; } }
export class FakeContext {
  constructor(sampleRate = 48000) { Object.assign(this, { sampleRate, currentTime: 0, made: [], started: [], state: 'running' }); this.destination = this.node('out'); }
  node(kind, more = {}) { const n = { kind, to: [], connect(m) { this.to.push(m); return m; }, ...more }; this.made.push(n); return n; }
  createGain() { return this.node('gain', { gain: new Value(1) }); } createBiquadFilter() { return this.node('filter', { frequency: new Value(350) }); } createStereoPanner() { return this.node('pan', { pan: new Value(0) }); }
  createDynamicsCompressor() { return this.node('limit', Object.fromEntries(['threshold', 'knee', 'ratio', 'attack', 'release'].map(k => [k, new Value(0)]))); }
  createConvolver() { const { sampleRate } = this; let b = null; return this.node('echo', { get buffer() { return b; }, set buffer(v) { if (v.sampleRate !== sampleRate) throw new Error('NotSupportedError'); b = v; } }); } // browsers are strict about this one
  createBuffer(n, length, sampleRate) { const l = Array.from({ length: n }, () => new Float32Array(length)); return { numberOfChannels: n, length, sampleRate, duration: length / sampleRate, getChannelData: i => l[i] }; }
  createBufferSource() { const c = this; return this.node('source', { playbackRate: new Value(1), start(t) { this.at = t; c.started.push(this); }, stop(t) { this.end = t; } }); }
  resume() { this.state = 'running'; } suspend() { this.state = 'suspended'; }
}
