/**
 * audio.js — Procedural Festive Eastern New Year Web Audio Soundscape
 * Zero external MP3s: firework whistles, deep booms & crackles, countdown pulses,
 * resonant temple bronze gong, Lì Xì chime glissando, and gentle D-pentatonic guzheng loop.
 */

const PENTATONIC = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
const MELODY_PATTERN = [0, 2, 3, 5, 4, 3, 2, 3, 5, 6, 7, 5, 4, 2, 3, 0];

export class FestiveAudio {
    constructor() {
        this.ctx = null;
        this.enabled = false;
        this.userMuted = false;
        this.noiseBuf = null;
        this._melodyTimer = null;
        this._melodyStep = 0;
        this._lastBoom = 0;
    }

    _ensure() {
        if (!this.enabled) return null;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!this.ctx) {
            this.ctx = new AC();
            const len = Math.floor(this.ctx.sampleRate * 2.0);
            this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const d = this.noiseBuf.getChannelData(0);
            let b0 = 0, b1 = 0, b2 = 0;
            for (let i = 0; i < len; i++) {
                const w = Math.random() * 2 - 1;
                b0 = 0.992 * b0 + w * 0.08;
                b1 = 0.95 * b1 + w * 0.14;
                b2 = 0.84 * b2 + w * 0.2;
                d[i] = (b0 + b1 + b2) * 0.34;
            }
        }
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return this.ctx;
    }

    /** Returns true if audio is enabled in app state, or suspended by browser autoplay policy */
    isSuspended() {
        return !this.enabled || !this.ctx || this.ctx.state !== 'running';
    }

    /** Try to unlock/resume AudioContext (safe inside any user click/tap/keydown) */
    unlock() {
        if (this.userMuted) return false;
        if (!this.enabled) {
            this.setEnabled(true, false);
        } else {
            this._ensure();
        }
        return this.ctx?.state === 'running';
    }

    setEnabled(flag, byUser = false) {
        const next = Boolean(flag);
        if (byUser) this.userMuted = !next;
        if (next === this.enabled) return;
        this.enabled = next;
        if (next) {
            this._ensure();
            this._startGuzhengLoop();
            this.playChime(5);
        } else {
            this._stopGuzhengLoop();
        }
    }

    _startGuzhengLoop() {
        if (this._melodyTimer) return;
        const tick = () => {
            if (!this.enabled) return;
            const idx = MELODY_PATTERN[this._melodyStep % MELODY_PATTERN.length];
            this._melodyStep++;
            this._pluckString(PENTATONIC[idx], 0.022);
            if (this._melodyStep % 4 === 0) {
                this._pluckString(PENTATONIC[0] * 0.5, 0.018);
            }
            const delay = this._melodyStep % 4 === 0 ? 1150 : 620;
            this._melodyTimer = setTimeout(tick, delay);
        };
        this._melodyTimer = setTimeout(tick, 450);
    }

    _stopGuzhengLoop() {
        if (this._melodyTimer) {
            clearTimeout(this._melodyTimer);
            this._melodyTimer = null;
        }
    }

    _pluckString(freq, vol = 0.03) {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        o1.type = 'triangle';
        o2.type = 'sine';
        o1.frequency.value = freq;
        o2.frequency.value = freq * 2.001;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(freq * 5, now);
        filter.frequency.exponentialRampToValueAtTime(freq * 1.4, now + 0.9);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);

        const g2 = ctx.createGain();
        g2.gain.value = 0.28;

        o1.connect(filter);
        o2.connect(g2);
        g2.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);

        o1.start(now); o2.start(now);
        o1.stop(now + 1.55); o2.stop(now + 1.55);
    }

    playLaunch() {
        const ctx = this._ensure();
        if (!ctx || !this.noiseBuf) return;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 4.5;
        filter.frequency.setValueAtTime(420, now);
        filter.frequency.exponentialRampToValueAtTime(1650 + Math.random() * 450, now + 0.36);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.034, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

        src.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        src.start(now, Math.random() * 0.4, 0.45);
    }

    playExplosion(intensity = 1) {
        const ctx = this._ensure();
        if (!ctx || !this.noiseBuf) return;
        const nowMs = performance.now();
        if (nowMs - this._lastBoom < 95) return;
        this._lastBoom = nowMs;

        const now = ctx.currentTime;
        // 1. Sub-bass thump
        const sub = ctx.createOscillator();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(98 * intensity, now);
        sub.frequency.exponentialRampToValueAtTime(26, now + 0.42);
        const subG = ctx.createGain();
        subG.gain.setValueAtTime(0.0001, now);
        subG.gain.linearRampToValueAtTime(0.14 * intensity, now + 0.012);
        subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
        sub.connect(subG);
        subG.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 0.55);

        // 2. Shaped firework air burst
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1850, now);
        lp.frequency.exponentialRampToValueAtTime(240, now + 0.9);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, now);
        ng.gain.linearRampToValueAtTime(0.11 * intensity, now + 0.015);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
        src.connect(lp);
        lp.connect(ng);
        ng.connect(ctx.destination);
        src.start(now, Math.random() * 0.3, 1.0);
    }

    playCountdownTick(n) {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        // Deep taiko pulse
        const drum = ctx.createOscillator();
        drum.type = 'sine';
        drum.frequency.setValueAtTime(n <= 3 ? 135 : 108, now);
        drum.frequency.exponentialRampToValueAtTime(42, now + 0.26);
        const dg = ctx.createGain();
        dg.gain.setValueAtTime(0.0001, now);
        dg.gain.linearRampToValueAtTime(n <= 3 ? 0.16 : 0.11, now + 0.01);
        dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
        drum.connect(dg);
        dg.connect(ctx.destination);
        drum.start(now);
        drum.stop(now + 0.35);

        // Escalating crystal chime
        const freq = PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, 10 - n))];
        this._pluckString(freq, 0.052);
    }

    /** Majestic Temple Bronze Gong + Pentatonic Sunrise Fanfare at 00:00:00 */
    playMidnightGong() {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        const partials = [110, 164.8, 223.5, 311.2, 442.0];
        partials.forEach((f, i) => {
            const o = ctx.createOscillator();
            o.type = i === 0 ? 'sine' : 'triangle';
            o.frequency.setValueAtTime(f, now);
            o.frequency.exponentialRampToValueAtTime(f * 0.985, now + 4.0);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.085 / (i + 1), now + 0.03);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 4.2 - i * 0.45);
            o.connect(g);
            g.connect(ctx.destination);
            o.start(now);
            o.stop(now + 4.3);
        });

        // Celebratory ascending guzheng glissando
        PENTATONIC.forEach((f, i) => {
            setTimeout(() => this._pluckString(f, 0.044), 120 + i * 75);
        });
    }

    playLixiOpen() {
        const ctx = this._ensure();
        if (!ctx) return;
        [440, 587.33, 659.25, 880, 1174.66].forEach((f, i) => {
            setTimeout(() => this._pluckString(f, 0.045), i * 55);
        });
    }

    playLanternRelease() {
        const ctx = this._ensure();
        if (!ctx) return;
        this.playLaunch();
        [293.66, 440, 587.33].forEach((f, i) => {
            setTimeout(() => this._pluckString(f, 0.036), 80 + i * 95);
        });
    }

    /** Rising kung-fu swoop as the golden '7' leaps toward '6' */
    playKickWhoosh() {
        const ctx = this._ensure();
        if (!ctx || !this.noiseBuf) return;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 3.2;
        bp.frequency.setValueAtTime(240, now);
        bp.frequency.exponentialRampToValueAtTime(1950, now + 0.24);
        bp.frequency.exponentialRampToValueAtTime(420, now + 0.38);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
        src.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        src.start(now, Math.random() * 0.25, 0.44);
    }

    /** Heavy cinematic impact BAM! + metallic golden PING! when '7' kicks '6' */
    playKickImpact() {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;

        // 1. Heavy punchy sub-bass slap
        const punch = ctx.createOscillator();
        punch.type = 'triangle';
        punch.frequency.setValueAtTime(190, now);
        punch.frequency.exponentialRampToValueAtTime(34, now + 0.24);
        const pg = ctx.createGain();
        pg.gain.setValueAtTime(0.0001, now);
        pg.gain.linearRampToValueAtTime(0.24, now + 0.008);
        pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        punch.connect(pg);
        pg.connect(ctx.destination);
        punch.start(now);
        punch.stop(now + 0.36);

        // 2. Crisp air-crack burst
        if (this.noiseBuf) {
            const src = ctx.createBufferSource();
            src.buffer = this.noiseBuf;
            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.value = 650;
            const ng = ctx.createGain();
            ng.gain.setValueAtTime(0.0001, now);
            ng.gain.linearRampToValueAtTime(0.15, now + 0.006);
            ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
            src.connect(hp);
            hp.connect(ng);
            ng.connect(ctx.destination);
            src.start(now, 0.1, 0.25);
        }

        // 3. Golden ring triumph ping
        this._pluckString(880, 0.06);
        setTimeout(() => this._pluckString(1174.66, 0.048), 55);
    }

    /** Cute cartoon starlight "ding!" when '6' flies off into the night sky */
    playStarDing() {
        const ctx = this._ensure();
        if (!ctx) return;
        const now = ctx.currentTime;
        [1318.5, 1760].forEach((f, i) => {
            const o = ctx.createOscillator();
            o.type = 'sine';
            o.frequency.value = f;
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, now + i * 0.05);
            g.gain.linearRampToValueAtTime(0.045, now + i * 0.05 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.05 + 0.55);
            o.connect(g);
            g.connect(ctx.destination);
            o.start(now + i * 0.05);
            o.stop(now + i * 0.05 + 0.6);
        });
    }

    playChime(idx = 0) {
        this._pluckString(PENTATONIC[Math.abs(idx) % PENTATONIC.length], 0.036);
    }
}
