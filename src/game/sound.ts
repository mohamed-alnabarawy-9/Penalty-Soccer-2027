class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicEnabled = true;
  private musicVolume = 0.55;
  private themeDucked = false;
  private noiseBuffer: AudioBuffer | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;

  // Calm & Energetic Football Theme state
  private themeMasterGain: GainNode | null = null;
  private themeTimerId: number | null = null;
  private themeRunning = false;
  private nextStepTime = 0;
  private currentStep = 0;
  private ambienceMode: 'menu' | 'match' = 'menu';
  private commentaryEnabled = false;

  constructor() {
    // Voice TTS disabled to guarantee zero mobile audio-thread stutter
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ambienceGain && this.ctx) {
      const target = muted ? 0 : this.ambienceMode === 'menu' ? 0.068 : 0.11;
      this.ambienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.1);
    }
    this.updateThemeGain();
  }

  public setCommentaryEnabled(enabled: boolean) {
    this.commentaryEnabled = enabled;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (enabled && !this.themeRunning) {
      this.startOfficialTheme();
    } else {
      this.updateThemeGain();
    }
  }

  public setMusicVolume(volume: number) {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    this.updateThemeGain();
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setThemeDucking(ducked: boolean) {
    this.themeDucked = ducked;
    this.updateThemeGain();
  }

  private getTargetThemeVolume(): number {
    if (this.muted || !this.musicEnabled || this.musicVolume <= 0.005) return 0;
    const base = this.themeDucked ? 0.18 : 0.36;
    return base * this.musicVolume;
  }

  private updateThemeGain() {
    if (this.themeMasterGain && this.ctx) {
      this.themeMasterGain.gain.setTargetAtTime(
        this.getTargetThemeVolume(),
        this.ctx.currentTime,
        0.09
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && this.musicEnabled && !this.themeRunning) {
      this.startOfficialTheme();
    }
    if (ctx && !this.ambienceSource) {
      this.startStadiumAmbience(this.ambienceMode);
    }
  }

  public startOfficialTheme() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.themeMasterGain) {
      this.themeMasterGain = ctx.createGain();
      this.themeMasterGain.gain.value = this.getTargetThemeVolume();
      this.themeMasterGain.connect(ctx.destination);
    }
    this.updateThemeGain();

    if (this.themeRunning) return;
    this.themeRunning = true;
    this.nextStepTime = ctx.currentTime + 0.06;

    // Uplifting yet smooth 104 BPM 16th-note pulse (~0.144s per step)
    const stepDuration = 60 / 104 / 4;

    this.themeTimerId = window.setInterval(() => {
      if (!this.ctx || !this.themeRunning) return;
      if (this.ctx.state !== 'running') return;

      while (this.nextStepTime < this.ctx.currentTime + 0.22) {
        if (!this.muted && this.musicEnabled && this.musicVolume > 0.005) {
          this.scheduleAnthemStep(this.currentStep, this.nextStepTime, stepDuration);
        }
        this.nextStepTime += stepDuration;
        this.currentStep = (this.currentStep + 1) % 64;
      }
    }, 80);
  }

  public stopOfficialTheme() {
    this.themeRunning = false;
    if (this.themeTimerId !== null) {
      window.clearInterval(this.themeTimerId);
      this.themeTimerId = null;
    }
  }

  private scheduleAnthemStep(step: number, time: number, stepDur: number) {
    const ctx = this.ctx;
    const out = this.themeMasterGain;
    if (!ctx || !out) return;

    const barStep = step % 16;

    // 1. Soft Warm Stadium Heartbeat Kick + Gentle Brushed Pulse (energetic without harsh snap)
    const isKick = barStep === 0 || barStep === 6 || barStep === 8 || (barStep === 14 && step % 32 >= 16);
    if (isKick) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(barStep === 0 ? 104 : 88, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

      gain.gain.setValueAtTime(barStep === 0 ? 0.36 : 0.24, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

      osc.connect(gain);
      gain.connect(out);
      osc.start(time);
      osc.stop(time + 0.19);
    }

    if ((barStep === 4 || barStep === 12 || barStep === 2 || barStep === 10) && this.noiseBuffer) {
      const shaker = ctx.createBufferSource();
      shaker.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const isBackbeat = barStep === 4 || barStep === 12;
      filter.frequency.setValueAtTime(isBackbeat ? 1900 : 2800, time);
      filter.Q.value = isBackbeat ? 1.4 : 2.6;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(isBackbeat ? 0.095 : 0.045, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + (isBackbeat ? 0.08 : 0.045));

      shaker.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      shaker.start(time);
      shaker.stop(time + 0.09);
    }

    // 2. Warm Atmospheric Football Pad Chords every bar (Dm9 -> Bbmaj7 -> Gm7 -> A7sus4)
    const chordMap: Record<number, number[]> = {
      0: [146.83, 220.0, 261.63, 329.63], // Dm9 (calm emotional uplift)
      16: [116.54, 174.61, 220.0, 293.66], // Bbmaj7 (heroic wide stadium horizon)
      32: [196.0, 233.08, 293.66, 349.23], // Gm7 (forward drive)
      48: [164.81, 220.0, 293.66, 329.63], // Asus4/A7 (inspiring resolve)
    };
    const chord = chordMap[step];
    if (chord) {
      const chordDur = stepDur * 15.5;
      chord.forEach((freq) => {
        const pOsc = ctx.createOscillator();
        pOsc.type = 'triangle';
        pOsc.frequency.setValueAtTime(freq, time);

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(780, time);

        const pGain = ctx.createGain();
        pGain.gain.setValueAtTime(0.001, time);
        pGain.gain.linearRampToValueAtTime(0.068, time + 0.28);
        pGain.gain.setValueAtTime(0.055, time + chordDur * 0.65);
        pGain.gain.exponentialRampToValueAtTime(0.001, time + chordDur);

        pOsc.connect(lp);
        lp.connect(pGain);
        pGain.connect(out);
        pOsc.start(time);
        pOsc.stop(time + chordDur + 0.04);
      });
    }

    // 3. Smooth Inspiring Pluck Motif (mellow sine + warm triangle octave, gentle on ears)
    const motifMap: Record<number, [number, number]> = {
      0: [293.66, 3],
      3: [349.23, 3],
      6: [440.0, 4],
      10: [392.0, 2],
      12: [349.23, 4],
      16: [293.66, 3],
      19: [349.23, 3],
      22: [466.16, 4],
      26: [440.0, 2],
      28: [392.0, 4],
      32: [349.23, 3],
      35: [392.0, 3],
      38: [440.0, 3],
      41: [523.25, 3],
      44: [440.0, 4],
      48: [392.0, 3],
      51: [440.0, 3],
      54: [392.0, 3],
      57: [349.23, 3],
      60: [329.63, 4],
    };

    const note = motifMap[step];
    if (note) {
      const [freq, durSteps] = note;
      const dur = durSteps * stepDur * 1.1;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1450, time);
      lp.frequency.exponentialRampToValueAtTime(620, time + dur);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.001, time);
      g1.gain.linearRampToValueAtTime(0.14, time + 0.02);
      g1.gain.exponentialRampToValueAtTime(0.001, time + dur);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.001, time);
      g2.gain.linearRampToValueAtTime(0.04, time + 0.015);
      g2.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.55);

      osc1.connect(lp);
      osc2.connect(g2);
      g2.connect(lp);
      lp.connect(g1);
      g1.connect(out);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.03);
      osc2.stop(time + dur + 0.03);
    }

    // 4. Warm Rolling Bass Anchor
    const bassMap: Record<number, number> = {
      0: 73.42, // D2
      8: 73.42,
      16: 58.27, // Bb1
      24: 58.27,
      32: 98.0, // G2
      40: 98.0,
      48: 82.41, // E2
      56: 110.0, // A2
    };
    const bassFreq = bassMap[step];
    if (bassFreq) {
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(bassFreq, time);
      bGain.gain.setValueAtTime(0.001, time);
      bGain.gain.linearRampToValueAtTime(0.22, time + 0.04);
      bGain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 7.5);
      bOsc.connect(bGain);
      bGain.connect(out);
      bOsc.start(time);
      bOsc.stop(time + stepDur * 7.8);
    }
  }

  public startStadiumAmbience(mode: 'menu' | 'match' = 'match') {
    this.ambienceMode = mode;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const targetGain = this.muted ? 0 : mode === 'menu' ? 0.072 : 0.115;
    if (this.ambienceSource && this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.2);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = 0.58;

    const gain = ctx.createGain();
    gain.gain.value = targetGain;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.ambienceSource = src;
    this.ambienceGain = gain;
  }

  public stopStadiumAmbience() {
    if (this.ambienceSource) {
      try {
        this.ambienceSource.stop();
      } catch {
        // ignore
      }
      this.ambienceSource.disconnect();
      this.ambienceSource = null;
      this.ambienceGain = null;
    }
  }

  public playClick() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playWhistle() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const masterGain = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(2820, now);
    osc2.frequency.setValueAtTime(3140, now);

    // Pea-whistle trill modulation
    lfo.frequency.setValueAtTime(38, now);
    lfoGain.gain.setValueAtTime(120, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.11, now + 0.025);
    masterGain.gain.setValueAtTime(0.1, now + 0.24);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc1.connect(masterGain);
    osc2.connect(masterGain);
    masterGain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    osc1.stop(now + 0.35);
    osc2.stop(now + 0.35);
    lfo.stop(now + 0.35);
  }

  public playKick(power = 0.7) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const vol = 0.22 + power * 0.16;

    // Low punchy leather thump
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 + power * 45, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.15);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);

    // Spin air whoosh
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.22);
      filter.Q.value = 1.6;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.12 + power * 0.08, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.3);
    }
  }

  public playCrossbar() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs = [415, 882, 1345];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.55);

      gain.gain.setValueAtTime(0.15 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    });
  }

  public playSave() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Glove thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);

    // Crowd gasp / cheer swell
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(850, now);
      filter.Q.value = 0.8;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.01, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + 0.12);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.95);
    }
  }

  public playGoal() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Explosive layered stadium goal roar (low chest swell + bright crowd cheer)
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.linearRampToValueAtTime(1420, now + 0.38);
      filter.frequency.linearRampToValueAtTime(860, now + 2.3);
      filter.Q.value = 0.52;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.04, now);
      nGain.gain.linearRampToValueAtTime(0.46, now + 0.16);
      nGain.gain.setValueAtTime(0.38, now + 1.25);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 2.65);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 2.7);

      // Deep stadium bass roar underneath
      const subSrc = ctx.createBufferSource();
      subSrc.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(280, now);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.03, now);
      subGain.gain.linearRampToValueAtTime(0.26, now + 0.14);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
      subSrc.connect(lp);
      lp.connect(subGain);
      subGain.connect(ctx.destination);
      subSrc.start(now);
      subSrc.stop(now + 2.15);
    }

    // Celebratory stadium brass chord (C5 - E5 - G5 - C6)
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now);

      const start = now + idx * 0.05;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.068, start + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.78);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.82);
    });
  }

  public playMiss() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Authentic collective stadium groan ("Ooooohhh...") with descending vowel formant
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(760, now);
      filter.frequency.exponentialRampToValueAtTime(270, now + 1.05);
      filter.Q.value = 1.65;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.02, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.14);
      gain.gain.setValueAtTime(0.22, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.3);
    }

    // Subtle low disappointed chord swell
    const sighOsc = ctx.createOscillator();
    const sighGain = ctx.createGain();
    sighOsc.type = 'triangle';
    sighOsc.frequency.setValueAtTime(215, now + 0.04);
    sighOsc.frequency.exponentialRampToValueAtTime(142, now + 0.72);
    sighGain.gain.setValueAtTime(0.001, now);
    sighGain.gain.linearRampToValueAtTime(0.065, now + 0.1);
    sighGain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    sighOsc.connect(sighGain);
    sighGain.connect(ctx.destination);
    sighOsc.start(now);
    sighOsc.stop(now + 0.8);
  }

  public playCoin() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.09, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.24);
    });
  }

  public playVictory() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  public playCrowdCheerBurst(intensity = 1) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clamped = Math.max(0.4, Math.min(1.3, intensity));

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(540, now);
      filter.frequency.linearRampToValueAtTime(1180, now + 0.75);
      filter.frequency.linearRampToValueAtTime(760, now + 2.3);
      filter.Q.value = 0.75;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.02, now);
      gain.gain.linearRampToValueAtTime(0.34 * clamped, now + 0.4);
      gain.gain.setValueAtTime(0.28 * clamped, now + 1.4);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 2.85);
    }

    // Heroic stadium horn swell
    [293.66, 440, 587.33].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + 0.1 + idx * 0.07;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.07 * clamped, start + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.95);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.0);
    });
  }

  private triggerStadiumCrowdReaction(kind: 'tense' | 'goal' | 'save' | 'miss') {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (this.ambienceGain) {
      const base = this.ambienceMode === 'menu' ? 0.072 : 0.115;
      const peak =
        kind === 'goal'
          ? 0.25
          : kind === 'save'
          ? 0.2
          : kind === 'miss'
          ? 0.17
          : 0.15;
      const hold = kind === 'goal' ? 2.5 : 1.7;
      this.ambienceGain.gain.cancelScheduledValues(now);
      this.ambienceGain.gain.setTargetAtTime(peak, now, 0.1);
      this.ambienceGain.gain.setTargetAtTime(base, now + hold, 0.45);
    }

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      if (kind === 'tense') {
        bp.frequency.setValueAtTime(500, now);
        bp.frequency.linearRampToValueAtTime(880, now + 1.45);
        bp.Q.value = 0.85;
      } else if (kind === 'miss') {
        bp.frequency.setValueAtTime(740, now);
        bp.frequency.exponentialRampToValueAtTime(290, now + 1.25);
        bp.Q.value = 1.4;
      } else {
        bp.frequency.setValueAtTime(640, now);
        bp.frequency.linearRampToValueAtTime(1380, now + 0.65);
        bp.Q.value = 0.62;
      }

      const g = ctx.createGain();
      const maxAmp = kind === 'goal' ? 0.32 : kind === 'save' ? 0.24 : 0.2;
      const dur = kind === 'goal' ? 2.6 : 1.7;
      g.gain.setValueAtTime(0.015, now);
      g.gain.linearRampToValueAtTime(maxAmp, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.05);
    }

    if (kind === 'tense') {
      [0, 0.48, 0.96].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(92, now + offset);
        osc.frequency.exponentialRampToValueAtTime(40, now + offset + 0.14);
        gain.gain.setValueAtTime(0.14, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.18);
      });
    }
  }

  public speakCommentary(
    _text: string,
    _lang: 'ar' | 'en',
    mood: 'tense' | 'goal' | 'save' | 'miss' = 'tense'
  ) {
    if (this.muted) return;
    // Voice TTS intentionally disabled to eliminate frame hitches; stadium crowd surge remains active
    if (!this.commentaryEnabled) {
      this.triggerStadiumCrowdReaction(mood);
    }
  }

  public announceTaker(_takerName: string, _clubName: string, lang: 'ar' | 'en') {
    this.speakCommentary('', lang, 'tense');
  }

  public announceGoal(_takerName: string, _clubName: string, lang: 'ar' | 'en') {
    this.speakCommentary('', lang, 'goal');
  }

  public announceMiss(lang: 'ar' | 'en') {
    this.speakCommentary('', lang, 'miss');
  }

  public announceSave(lang: 'ar' | 'en') {
    this.speakCommentary('', lang, 'save');
  }
}

export const soundEngine = new SoundEngine();
