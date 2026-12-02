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
  private musicTrack: 'arabic' | 'english' = 'arabic';
  private ambienceMode: 'menu' | 'match' = 'menu';
  private commentaryEnabled = false;

  constructor() {
    // Voice TTS disabled to guarantee zero mobile audio-thread stutter
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ambienceGain && this.ctx) {
      const target = muted ? 0 : this.ambienceMode === 'menu' ? 0 : 0.028;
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

  public setMusicTrack(track: 'arabic' | 'english') {
    if (this.musicTrack === track) return;
    this.musicTrack = track;
    this.currentStep = 0;
    if (this.ctx && this.themeRunning) {
      this.nextStepTime = this.ctx.currentTime + 0.05;
    }
  }

  public getMusicTrack(): 'arabic' | 'english' {
    return this.musicTrack;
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

    // Dynamic tempo: Arabic groove 102 BPM, English arena pop 114 BPM
    this.themeTimerId = window.setInterval(() => {
      if (!this.ctx || !this.themeRunning) return;
      if (this.ctx.state !== 'running') return;
      const stepDuration = this.musicTrack === 'english' ? 60 / 114 / 4 : 60 / 102 / 4;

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

    if (this.musicTrack === 'english') {
      // === ENGLISH STADIUM POP ANTHEM ("Champions Arena") ===
      // 1. Punchy 4-on-the-floor Stadium Kick + Snappy Pop Clap
      if (barStep % 4 === 0) {
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(118, time);
        kick.frequency.exponentialRampToValueAtTime(44, time + 0.13);
        kGain.gain.setValueAtTime(0.34, time);
        kGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
        kick.connect(kGain);
        kGain.connect(out);
        kick.start(time);
        kick.stop(time + 0.17);
      }
      if (barStep === 4 || barStep === 12) {
        const snap = ctx.createOscillator();
        const sGain = ctx.createGain();
        snap.type = 'triangle';
        snap.frequency.setValueAtTime(720, time);
        snap.frequency.exponentialRampToValueAtTime(220, time + 0.065);
        sGain.gain.setValueAtTime(0.08, time);
        sGain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
        snap.connect(sGain);
        sGain.connect(out);
        snap.start(time);
        snap.stop(time + 0.08);
      }

      // 2. Uplifting Pop Arena Chords (F#m -> D -> A -> E)
      const engChords: Record<number, number[]> = {
        0: [185.0, 220.0, 277.18, 369.99],
        16: [146.83, 220.0, 293.66, 369.99],
        32: [220.0, 277.18, 329.63, 440.0],
        48: [164.81, 207.65, 246.94, 329.63],
      };
      const engChord = engChords[step];
      if (engChord) {
        const dur = stepDur * 15.5;
        engChord.forEach((f) => {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, time);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(1120, time);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, time);
          g.gain.linearRampToValueAtTime(0.055, time + 0.16);
          g.gain.exponentialRampToValueAtTime(0.001, time + dur);
          osc.connect(lp);
          lp.connect(g);
          g.connect(out);
          osc.start(time);
          osc.stop(time + dur + 0.03);
        });
      }

      // 3. Expressive English Vocal-Formant Chorus Melody
      const engLead: Record<number, [number, number]> = {
        0: [440.0, 3],
        3: [493.88, 3],
        6: [554.37, 4],
        10: [659.25, 3],
        13: [554.37, 3],
        16: [493.88, 3],
        19: [554.37, 3],
        22: [739.99, 4],
        26: [659.25, 4],
        32: [554.37, 3],
        35: [659.25, 3],
        38: [880.0, 4],
        42: [739.99, 3],
        45: [659.25, 3],
        48: [587.33, 3],
        51: [659.25, 3],
        54: [554.37, 4],
        58: [493.88, 3],
        61: [440.0, 3],
      };
      const note = engLead[step];
      if (note) {
        const [freq, steps] = note;
        const dur = steps * stepDur * 1.15;
        const vOsc = ctx.createOscillator();
        const shimmer = ctx.createOscillator();
        vOsc.type = 'sawtooth';
        shimmer.type = 'sine';
        vOsc.frequency.setValueAtTime(freq, time);
        shimmer.frequency.setValueAtTime(freq, time);

        // Warm singing vowel formant filter
        const formant = ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(920, time);
        formant.frequency.linearRampToValueAtTime(1240, time + dur * 0.6);
        formant.Q.value = 1.65;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, time);
        g.gain.linearRampToValueAtTime(0.16, time + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, time + dur);

        const sG = ctx.createGain();
        sG.gain.setValueAtTime(0.001, time);
        sG.gain.linearRampToValueAtTime(0.08, time + 0.025);
        sG.gain.exponentialRampToValueAtTime(0.001, time + dur);

        vOsc.connect(formant);
        formant.connect(g);
        g.connect(out);
        shimmer.connect(sG);
        sG.connect(out);

        vOsc.start(time);
        shimmer.start(time);
        vOsc.stop(time + dur + 0.03);
        shimmer.stop(time + dur + 0.03);
      }

      // 4. Driving English Synth Bass
      const engBass: Record<number, number> = {
        0: 92.5,
        8: 92.5,
        16: 73.42,
        24: 73.42,
        32: 110.0,
        40: 110.0,
        48: 82.41,
        56: 82.41,
      };
      const bf = engBass[step];
      if (bf) {
        const bOsc = ctx.createOscillator();
        const bG = ctx.createGain();
        bOsc.type = 'triangle';
        bOsc.frequency.setValueAtTime(bf, time);
        bG.gain.setValueAtTime(0.001, time);
        bG.gain.linearRampToValueAtTime(0.19, time + 0.03);
        bG.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 7.5);
        bOsc.connect(bG);
        bG.connect(out);
        bOsc.start(time);
        bOsc.stop(time + stepDur * 7.8);
      }
      return;
    }

    // === ARABIC SONG & MUSIC ("مصر في القلب" - Maqam Hijaz + Tabla Groove) ===
    // 1. Authentic Tabla/Doumbek Dum & Tak Pattern (zero white-noise static)
    const isDum = barStep === 0 || barStep === 6 || barStep === 10;
    const isTak = barStep === 4 || barStep === 8 || barStep === 12 || barStep === 14;
    if (isDum) {
      const dum = ctx.createOscillator();
      const dGain = ctx.createGain();
      dum.type = 'sine';
      dum.frequency.setValueAtTime(barStep === 0 ? 106 : 92, time);
      dum.frequency.exponentialRampToValueAtTime(46, time + 0.15);
      dGain.gain.setValueAtTime(barStep === 0 ? 0.36 : 0.24, time);
      dGain.gain.exponentialRampToValueAtTime(0.001, time + 0.19);
      dum.connect(dGain);
      dGain.connect(out);
      dum.start(time);
      dum.stop(time + 0.2);
    }
    if (isTak) {
      const tak = ctx.createOscillator();
      const tGain = ctx.createGain();
      tak.type = 'triangle';
      tak.frequency.setValueAtTime(barStep === 4 || barStep === 12 ? 620 : 510, time);
      tak.frequency.exponentialRampToValueAtTime(240, time + 0.055);
      tGain.gain.setValueAtTime(barStep === 4 || barStep === 12 ? 0.085 : 0.045, time);
      tGain.gain.exponentialRampToValueAtTime(0.001, time + 0.065);
      tak.connect(tGain);
      tGain.connect(out);
      tak.start(time);
      tak.stop(time + 0.07);
    }

    // 2. Warm Arabic Oriental Strings Pad (Hijaz on D: D - Eb - Gm - A)
    const chordMap: Record<number, number[]> = {
      0: [146.83, 220.0, 293.66, 369.99],
      16: [155.56, 233.08, 293.66, 392.0],
      32: [196.0, 233.08, 293.66, 392.0],
      48: [164.81, 220.0, 277.18, 329.63],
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
        lp.frequency.setValueAtTime(840, time);

        const pGain = ctx.createGain();
        pGain.gain.setValueAtTime(0.001, time);
        pGain.gain.linearRampToValueAtTime(0.062, time + 0.24);
        pGain.gain.setValueAtTime(0.05, time + chordDur * 0.65);
        pGain.gain.exponentialRampToValueAtTime(0.001, time + chordDur);

        pOsc.connect(lp);
        lp.connect(pGain);
        pGain.connect(out);
        pOsc.start(time);
        pOsc.stop(time + chordDur + 0.04);
      });
    }

    // 3. Expressive Arabic Singing Vocal-Formant Lead + Oud Pluck in Maqam Hijaz
    const hijazVocal: Record<number, [number, number]> = {
      0: [293.66, 3], // D4
      3: [311.13, 3], // Eb4
      6: [369.99, 4], // F#4
      10: [392.0, 3], // G4
      13: [369.99, 3], // F#4
      16: [440.0, 3], // A4
      19: [466.16, 3], // Bb4
      22: [440.0, 4], // A4
      26: [392.0, 3], // G4
      29: [369.99, 3], // F#4
      32: [392.0, 3], // G4
      35: [440.0, 3], // A4
      38: [523.25, 3], // C5
      41: [466.16, 3], // Bb4
      44: [440.0, 4], // A4
      48: [392.0, 3], // G4
      51: [369.99, 3], // F#4
      54: [311.13, 3], // Eb4
      57: [293.66, 4], // D4
      61: [369.99, 3], // F#4 resolve
    };

    const note = hijazVocal[step];
    if (note) {
      const [freq, durSteps] = note;
      const dur = durSteps * stepDur * 1.15;

      const vOsc = ctx.createOscillator();
      const oudOsc = ctx.createOscillator();
      vOsc.type = 'sawtooth';
      oudOsc.type = 'triangle';
      vOsc.frequency.setValueAtTime(freq, time);
      oudOsc.frequency.setValueAtTime(freq * 2, time);

      // Expressive vocal vowel formant filter
      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(760, time);
      formant.frequency.linearRampToValueAtTime(1080, time + dur * 0.65);
      formant.Q.value = 1.8;

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.001, time);
      g1.gain.linearRampToValueAtTime(0.17, time + 0.03);
      g1.gain.exponentialRampToValueAtTime(0.001, time + dur);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.001, time);
      g2.gain.linearRampToValueAtTime(0.045, time + 0.015);
      g2.gain.exponentialRampToValueAtTime(0.001, time + dur * 0.52);

      vOsc.connect(formant);
      formant.connect(g1);
      g1.connect(out);
      oudOsc.connect(g2);
      g2.connect(out);

      vOsc.start(time);
      oudOsc.start(time);
      vOsc.stop(time + dur + 0.03);
      oudOsc.stop(time + dur + 0.03);
    }

    // 4. Warm Oriental Bass Anchor
    const bassMap: Record<number, number> = {
      0: 73.42, // D2
      8: 73.42,
      16: 77.78, // Eb2
      24: 77.78,
      32: 98.0, // G2
      40: 98.0,
      48: 110.0, // A2
      56: 73.42, // D2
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

    const targetGain = this.muted ? 0 : mode === 'menu' ? 0 : 0.028;
    if (this.ambienceSource && this.ambienceGain) {
      this.ambienceGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.2);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 0.5;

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
      const base = this.ambienceMode === 'menu' ? 0 : 0.028;
      const peak =
        kind === 'goal'
          ? 0.09
          : kind === 'save'
          ? 0.07
          : kind === 'miss'
          ? 0.06
          : 0.05;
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
