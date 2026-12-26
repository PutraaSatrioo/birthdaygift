/**
 * Dreamy Music-Box "Happy Birthday" Synthesizer + Custom Audio Support
 * Works 100% offline using Web Audio API with warm celesta/music-box timbre.
 * Exposes `getAmbianceLevel()` (0..1) so the 3D scene pulses & rotates in sync.
 */
class BirthdayAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.isMuted = false;
    this.loopTimer = null;
    this.customAudio = null;
    this.customAudioUrl = "";
    this.padOscs = [];

    // Real-time ambiance envelope tracking (0..1)
    this._noteEvents = [];
    this._smoothedAmbiance = 0.2;
    this._lastAmbianceTime = performance.now();
  }

  configure(customUrl) {
    this.customAudioUrl = (customUrl || "").trim();
    if (this.customAudio) {
      this.customAudio.pause();
      this.customAudio = null;
    }
    if (this.customAudioUrl) {
      this.customAudio = new Audio(this.customAudioUrl);
      this.customAudio.loop = true;
      this.customAudio.volume = 0.65;
    }
  }

  initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  playGiftOpenChime() {
    try {
      this.initContext();
      const now = this.ctx.currentTime;
      // Magical rising harp/sparkle arpeggio
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0];
      notes.forEach((freq, i) => {
        this._playBellNote(freq, now + i * 0.085, 1.8, 0.22, 0.85);
      });
    } catch (_) {
      // Ignore if audio blocked
    }
  }

  start() {
    if (this.isPlaying) return;
    this.isPlaying = true;

    if (this.customAudio) {
      this.customAudio.muted = this.isMuted;
      this.customAudio.play().catch(() => {});
      return;
    }

    try {
      this.initContext();
      this._startWarmPad();
      this._scheduleMelodyLoop();
    } catch (_) {
      // Ignore if audio context cannot start
    }
  }

  stop() {
    this.isPlaying = false;
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.customAudio) {
      this.customAudio.pause();
    }
    this._stopWarmPad();
    this._noteEvents = [];
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.customAudio) {
      this.customAudio.muted = this.isMuted;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.isMuted ? 0 : 0.42,
        this.ctx.currentTime,
        0.08
      );
    }
    return this.isMuted;
  }

  /**
   * Returns a smooth 0..1 ambiance intensity driven by active music notes
   * and gentle cosmic breathing so 3D elements sway, glow, and rotate in sync.
   */
  getAmbianceLevel() {
    const nowMs = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (nowMs - this._lastAmbianceTime) / 1000));
    this._lastAmbianceTime = nowMs;

    const tSec = nowMs * 0.001;
    // Soft ambient cosmic breathing baseline (always gentle even when silent/muted)
    const breathe =
      0.16 +
      0.08 * (0.5 + 0.5 * Math.sin(tSec * 0.85)) +
      0.04 * (0.5 + 0.5 * Math.sin(tSec * 1.9 + 1.2));

    let target = breathe;

    if (!this.isMuted) {
      if (this.isPlaying && this.customAudio && !this.customAudio.paused) {
        // Expressive musical swell synced to custom track clock
        const ct = this.customAudio.currentTime || tSec;
        const beatPulse = Math.pow(0.5 + 0.5 * Math.sin(ct * Math.PI * 1.92), 2);
        const phraseSwell = 0.5 + 0.5 * Math.sin(ct * 0.65);
        target = Math.min(1, 0.28 + beatPulse * 0.42 + phraseSwell * 0.24);
      } else if (this.ctx && this.ctx.state === "running") {
        const audioNow = this.ctx.currentTime;
        let energy = 0;

        // Prune expired events while accumulating active bell/chime envelopes
        let writeIdx = 0;
        for (let i = 0; i < this._noteEvents.length; i++) {
          const ev = this._noteEvents[i];
          if (audioNow <= ev.end + 0.15) {
            this._noteEvents[writeIdx++] = ev;
            if (audioNow >= ev.start && audioNow <= ev.end) {
              const age = audioNow - ev.start;
              const attack = Math.min(1, age / 0.045);
              const decay = Math.exp(-age / Math.max(0.25, ev.duration * 0.42));
              energy += attack * decay * ev.weight;
            }
          }
        }
        this._noteEvents.length = writeIdx;

        if (energy > 0.001 || this.isPlaying) {
          const musicPulse = 1 - Math.exp(-energy * 1.15);
          target = Math.min(1, breathe + (this.isPlaying ? 0.12 : 0.04) + musicPulse * 0.68);
        }
      }
    }

    // Silky frame-rate independent smoothing (faster rise, gentle dreamy release)
    const rate = target > this._smoothedAmbiance ? 6.5 : 2.8;
    const blend = 1 - Math.exp(-dt * rate);
    this._smoothedAmbiance += (target - this._smoothedAmbiance) * blend;

    return Math.max(0, Math.min(1, this._smoothedAmbiance));
  }

  _playBellNote(freq, startTime, duration = 1.4, volume = 0.2, ambianceWeight = null) {
    if (!this.ctx || !this.masterGain) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = "sine";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.14;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc1.connect(gain);
    osc2.connect(osc2Gain);
    osc2Gain.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);

    // Record envelope for real-time visual ambiance synchronization
    const weight =
      ambianceWeight !== null
        ? ambianceWeight
        : Math.min(1.0, volume * 3.8 + (freq > 680 ? 0.14 : 0));
    this._noteEvents.push({
      start: startTime,
      end: startTime + duration,
      duration,
      weight
    });
    if (this._noteEvents.length > 96) {
      this._noteEvents.splice(0, this._noteEvents.length - 96);
    }
  }

  _startWarmPad() {
    this._stopWarmPad();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Soft Cmaj7 dreamy pad
    const freqs = [130.81, 196.0, 246.94, 329.63];
    const padGain = this.ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.055, now + 2.5);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 620;

    filter.connect(padGain);
    padGain.connect(this.masterGain);

    freqs.forEach((f) => {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      osc.connect(filter);
      osc.start(now);
      this.padOscs.push({ osc, padGain });
    });
  }

  _stopWarmPad() {
    this.padOscs.forEach(({ osc }) => {
      try {
        osc.stop();
      } catch (_) {}
    });
    this.padOscs = [];
  }

  _scheduleMelodyLoop() {
    if (!this.isPlaying || !this.ctx) return;

    // Gentle Music Box "Happy Birthday" in F Major (warm & romantic tempo)
    const beat = 0.52;
    const notes = [
      // Happy birthday to you
      { f: 523.25, b: 0.0, d: 0.75 },   // C5
      { f: 523.25, b: 0.75, d: 0.25 },  // C5
      { f: 587.33, b: 1.0, d: 1.0 },    // D5
      { f: 523.25, b: 2.0, d: 1.0 },    // C5
      { f: 698.46, b: 3.0, d: 1.0 },    // F5
      { f: 659.25, b: 4.0, d: 2.0 },    // E5
      // Bass accompaniment
      { f: 349.23, b: 1.0, d: 2.8, v: 0.09 },
      { f: 261.63, b: 4.0, d: 2.4, v: 0.09 },

      // Happy birthday to you
      { f: 523.25, b: 6.0, d: 0.75 },   // C5
      { f: 523.25, b: 6.75, d: 0.25 },  // C5
      { f: 587.33, b: 7.0, d: 1.0 },    // D5
      { f: 523.25, b: 8.0, d: 1.0 },    // C5
      { f: 783.99, b: 9.0, d: 1.0 },    // G5
      { f: 698.46, b: 10.0, d: 2.0 },   // F5
      { f: 261.63, b: 7.0, d: 2.8, v: 0.09 },
      { f: 349.23, b: 10.0, d: 2.4, v: 0.09 },

      // Happy birthday dear [Name]
      { f: 523.25, b: 12.0, d: 0.75 },  // C5
      { f: 523.25, b: 12.75, d: 0.25 }, // C5
      { f: 1046.5, b: 13.0, d: 1.0 },   // C6
      { f: 880.0, b: 14.0, d: 1.0 },    // A5
      { f: 698.46, b: 15.0, d: 1.0 },   // F5
      { f: 659.25, b: 16.0, d: 1.0 },   // E5
      { f: 587.33, b: 17.0, d: 1.8 },   // D5
      { f: 349.23, b: 13.0, d: 2.8, v: 0.09 },
      { f: 233.08, b: 16.0, d: 2.8, v: 0.09 },

      // Happy birthday to you
      { f: 932.33, b: 19.0, d: 0.75 },  // Bb5
      { f: 932.33, b: 19.75, d: 0.25 }, // Bb5
      { f: 880.0, b: 20.0, d: 1.0 },    // A5
      { f: 698.46, b: 21.0, d: 1.0 },   // F5
      { f: 783.99, b: 22.0, d: 1.0 },   // G5
      { f: 698.46, b: 23.0, d: 2.6 },   // F5
      { f: 261.63, b: 20.0, d: 2.8, v: 0.09 },
      { f: 349.23, b: 23.0, d: 3.0, v: 0.1 }
    ];

    const start = this.ctx.currentTime + 0.15;
    notes.forEach((n) => {
      this._playBellNote(
        n.f,
        start + n.b * beat,
        Math.max(1.2, n.d * beat * 1.45),
        n.v || 0.2
      );
    });

    const totalMs = (26.5 * beat) * 1000;
    this.loopTimer = setTimeout(() => this._scheduleMelodyLoop(), totalMs);
  }
}

window.birthdayAudio = new BirthdayAudioEngine();
