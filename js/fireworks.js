/**
 * fireworks.js — 6-type physics fireworks + mirror river reflection + interactive Wish Sky Lanterns
 *
 * Shell types:
 *   1. 'chrysanthemum' — dense weeping sphere with glittering strobe tips
 *   2. 'willow'        — slow-falling molten-gold Kamuro rain
 *   3. 'ring'          — twin tilted Saturn rings (champagne gold + crimson/jade)
 *   4. 'palm'          — blazing arched golden fronds splitting into secondary crackles
 *   5. 'star'          — crisp 5-point star outline burst
 *   6. 'peony'         — vibrant two-tone festival sphere
 *
 * Also renders glowing animated Kongming Sky Lanterns carrying user wishes,
 * plus rippled water reflections along the lower 15% horizon band.
 */

const SHELL_PALETTES = [
    ['#ffd27d', '#ff9b42', '#fff6dc'], // Imperial molten gold
    ['#ff3b6b', '#ffd27d', '#fff0f4'], // Festive crimson & gold
    ['#34d399', '#ffe3a8', '#e6fff7'], // Lucky jade & champagne
    ['#ff6b35', '#ffbe55', '#fff2d6'], // Lantern tangerine & amber
    ['#fb7185', '#fde047', '#ffffff'], // Hoa dao rose & hoa mai gold
    ['#60a5fa', '#ffd27d', '#f0f9ff'], // Midnight sapphire & gold
];

const LANTERN_THEMES = {
    gold: { bodyTop: '#c2410c', bodyMid: '#f59e0b', bodyBot: '#fef08a', glow: 'rgba(255, 200, 90, 0.55)' },
    crimson: { bodyTop: '#881337', bodyMid: '#e11d48', bodyBot: '#fde68a', glow: 'rgba(255, 100, 120, 0.52)' },
    jade: { bodyTop: '#065f46', bodyMid: '#10b981', bodyBot: '#fef3c7', glow: 'rgba(80, 230, 175, 0.48)' },
};

const DEFAULT_WISHES = [
    { text: 'Bình an & Hạnh phúc 2027', theme: 'gold' },
    { text: 'Vạn sự như ý · Đinh Mùi', theme: 'crimson' },
    { text: 'Gia đình luôn mạnh khỏe', theme: 'gold' },
    { text: 'Rực rỡ & thành công vượt bậc', theme: 'jade' },
];

const WISH_STORAGE_KEY = 'ny2027_wish_lanterns_v1';

function hexToRgb(hex) {
    const c = String(hex || '#ffd27d').replace('#', '');
    const n = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c, 16);
    if (Number.isNaN(n)) return [255, 210, 125];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function makeGlowSprite() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,244,218,0.75)');
    g.addColorStop(0.6, 'rgba(255,190,110,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return c;
}

export class FireworksOverlay {
    constructor(canvasEl, { audio } = {}) {
        this.canvas = canvasEl;
        this.ctx = canvasEl.getContext('2d');
        this.audio = audio || null;
        this.sprite = makeGlowSprite();

        this.rockets = [];
        this.sparks = [];
        this.flashes = [];
        this.rings = [];
        this.flares = [];
        this.lanterns = [];

        this.autoEnabled = true;
        this.finaleActive = false;
        this._autoTimer = 1.4;
        this._finaleTimer = 0;
        this._hoverPos = { x: -999, y: -999 };

        this.w = window.innerWidth;
        this.h = window.innerHeight;
        this.dpr = 1;
        this.resize();
        window.addEventListener('resize', () => this.resize());

        this._seedLanterns();
    }

    resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.w = window.innerWidth;
        this.h = window.innerHeight;
        this.dpr = dpr;
        this.canvas.width = Math.max(1, Math.floor(this.w * dpr));
        this.canvas.height = Math.max(1, Math.floor(this.h * dpr));
    }

    setPointer(x, y) {
        this._hoverPos.x = x;
        this._hoverPos.y = y;
    }

    _seedLanterns() {
        let saved = [];
        try {
            const raw = localStorage.getItem(WISH_STORAGE_KEY);
            if (raw) saved = JSON.parse(raw);
        } catch {}

        const combined = [...(Array.isArray(saved) ? saved.slice(-8) : []), ...DEFAULT_WISHES].slice(0, 10);
        combined.forEach((item, idx) => {
            this.lanterns.push(this._makeLantern(item.text, item.theme || 'gold', {
                x: (0.08 + ((idx * 0.19) % 0.84)) * this.w,
                y: (0.18 + (idx % 4) * 0.18) * this.h,
                scale: 0.68 + (idx % 3) * 0.16,
                highlightTimer: 0,
            }));
        });
    }

    _makeLantern(text, themeKey = 'gold', opts = {}) {
        const theme = LANTERN_THEMES[themeKey] || LANTERN_THEMES.gold;
        return {
            text: String(text || '').trim().slice(0, 64),
            themeKey,
            theme,
            x: opts.x ?? this.w * (0.2 + Math.random() * 0.6),
            y: opts.y ?? this.h + 45,
            vx: (Math.random() - 0.5) * 9,
            vy: -(16 + Math.random() * 14),
            scale: opts.scale ?? (0.95 + Math.random() * 0.25),
            phase: Math.random() * Math.PI * 2,
            highlightTimer: opts.highlightTimer ?? 0,
        };
    }

    /** Release a user's personalized wish lantern from bottom-center */
    releaseWishLantern(text, themeKey = 'gold') {
        const clean = String(text || '').trim().slice(0, 64);
        if (!clean) return;
        const x = this.w * (0.36 + Math.random() * 0.28);
        const lantern = this._makeLantern(clean, themeKey, {
            x,
            y: this.h - 24,
            scale: 1.18,
            highlightTimer: 9.5,
        });
        lantern.vy = -34;
        this.lanterns.push(lantern);
        if (this.lanterns.length > 14) this.lanterns.shift();

        // Save user's wish locally
        try {
            const raw = localStorage.getItem(WISH_STORAGE_KEY);
            const prev = raw ? JSON.parse(raw) : [];
            const next = [{ text: clean, theme: themeKey }, ...(Array.isArray(prev) ? prev : [])].slice(0, 8);
            localStorage.setItem(WISH_STORAGE_KEY, JSON.stringify(next));
        } catch {}

        // Gentle celebratory golden ember trail on release
        for (let i = 0; i < 24; i++) {
            const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
            const spd = 35 + Math.random() * 110;
            this.sparks.push({
                x, y: this.h - 24,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 0,
                dur: 0.7 + Math.random() * 0.7,
                rgb: i % 2 === 0 ? [255, 218, 128] : [255, 160, 80],
                size: 1.6 + Math.random() * 2.0,
                drag: 0.96,
                gravity: -18,
                twinkle: true,
                trail: [],
            });
        }
        this.audio?.playLanternRelease();
    }

    /** Tap a floating lantern to inspect its wish (returns true if hit) */
    hitTestLantern(x, y) {
        for (let i = this.lanterns.length - 1; i >= 0; i--) {
            const L = this.lanterns[i];
            const dist = Math.hypot(x - L.x, y - L.y);
            if (dist < 32 * L.scale) {
                L.highlightTimer = 5.5;
                this.audio?.playChime(i);
                return true;
            }
        }
        return false;
    }

    /** Launch a single firework rocket aiming at (tx, ty) */
    launchTo(tx, ty, shellType = null, silentLaunch = false) {
        const startX = tx + (Math.random() - 0.5) * Math.min(220, this.w * 0.22);
        const startY = this.h * 0.88;
        const clampedTy = Math.max(this.h * 0.1, Math.min(this.h * 0.66, ty));
        const pal = SHELL_PALETTES[Math.floor(Math.random() * SHELL_PALETTES.length)];
        const types = ['chrysanthemum', 'willow', 'ring', 'palm', 'star', 'peony'];
        const type = shellType || types[Math.floor(Math.random() * types.length)];

        const dist = Math.hypot(tx - startX, clampedTy - startY);
        const dur = Math.max(0.45, Math.min(0.88, 0.42 + dist / 1450));

        this.rockets.push({
            sx: startX, sy: startY,
            tx, ty: clampedTy,
            x: startX, y: startY,
            age: 0, dur,
            pal, type,
            trail: [],
        });

        if (!silentLaunch) this.audio?.playLaunch();
    }

    /** Synchronized 9-shell V-fan barrage across the sky */
    launchSalvo(count = 9) {
        const types = ['willow', 'ring', 'chrysanthemum', 'star', 'palm', 'peony'];
        for (let i = 0; i < count; i++) {
            const u = count === 1 ? 0.5 : i / (count - 1);
            const tx = this.w * (0.1 + u * 0.8);
            const arc = Math.sin(u * Math.PI);
            const ty = this.h * (0.42 - arc * 0.22 + (Math.random() - 0.5) * 0.06);
            setTimeout(() => {
                this.launchTo(tx, ty, types[i % types.length], i % 2 === 1);
            }, i * 115);
        }
    }

    /** Paint celebratory sparkler embers along a finger/mouse drag */
    spawnSparkler(x, y) {
        for (let i = 0; i < 4; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 20 + Math.random() * 90;
            this.sparks.push({
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 15,
                life: 0,
                dur: 0.35 + Math.random() * 0.38,
                rgb: i === 0 ? [255, 255, 255] : (i & 1 ? [255, 210, 120] : [255, 110, 130]),
                size: 1.5 + Math.random() * 1.6,
                drag: 0.93,
                gravity: 65,
                twinkle: true,
                trail: [],
            });
        }
    }

    /** Burst celebration sparks (e.g. when opening a Lì Xì envelope) */
    spawnCelebrationBurst(x, y) {
        const pal = [[255, 215, 120], [255, 72, 108], [255, 248, 224]];
        for (let i = 0; i < 48; i++) {
            const ang = (i / 48) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
            const spd = 90 + Math.random() * 340;
            this.sparks.push({
                x, y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 0,
                dur: 0.65 + Math.random() * 0.65,
                rgb: pal[i % pal.length],
                size: 1.8 + Math.random() * 2.2,
                drag: 0.93,
                gravity: 95,
                twinkle: true,
                trail: [],
            });
        }
        this.flashes.push({ x, y, r: 165, rgb: [255, 215, 130], age: 0, dur: 0.34 });
    }

    /** Trailing fire sparks behind leaping '7' or tumbling kicked '6' */
    spawnKickTrail(x, y, isSeven = true) {
        const count = isSeven ? 5 : 3;
        for (let i = 0; i < count; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 25 + Math.random() * (isSeven ? 120 : 80);
            this.sparks.push({
                x: x + (Math.random() - 0.5) * 18,
                y: y + (Math.random() - 0.5) * 24,
                vx: Math.cos(ang) * spd + (isSeven ? 65 : -45),
                vy: Math.sin(ang) * spd - 15,
                life: 0,
                dur: 0.34 + Math.random() * 0.36,
                rgb: isSeven
                    ? (i === 0 ? [255, 255, 240] : [255, 206, 98])
                    : (i === 0 ? [255, 118, 148] : [220, 200, 210]),
                size: isSeven ? 2.0 + Math.random() * 1.8 : 1.5 + Math.random() * 1.4,
                drag: 0.93,
                gravity: 65,
                twinkle: true,
                trail: [],
            });
        }
    }

    /** Explosive collision VFX right at the exact pixel where '7' kicks '6' */
    spawnKickImpact(x, y) {
        this.flares.push({ x, y, maxSpan: Math.max(this.w * 0.42, 260), age: 0, dur: 0.48, rgb: [255, 224, 140] });
        this.rings.push({ x, y, maxR: Math.min(this.w, this.h) * 0.32, age: 0, dur: 0.58, width: 3.6, rgb: [255, 240, 185] });
        this.rings.push({ x, y, maxR: Math.min(this.w, this.h) * 0.44, age: -0.04, dur: 0.72, width: 1.8, rgb: [255, 68, 108] });
        this.flashes.push({ x, y, r: 195, rgb: [255, 220, 130], age: 0, dur: 0.34 });

        const count = this.w < 720 ? 44 : 68;
        for (let i = 0; i < count; i++) {
            // Bias impact sparks leftward & upward matching the momentum of '7' kicking '6'
            const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
            const spd = 110 + Math.pow(Math.random(), 0.65) * 380;
            this.sparks.push({
                x, y,
                vx: Math.cos(ang) * spd - 85,
                vy: Math.sin(ang) * spd - 75,
                life: 0,
                dur: 0.55 + Math.random() * 0.65,
                rgb: i % 4 === 0 ? [255, 255, 255] : (i % 3 === 0 ? [255, 78, 114] : [255, 214, 118]),
                size: 2.0 + Math.random() * 2.4,
                drag: 0.925,
                gravity: 110,
                twinkle: true,
                trail: [],
            });
        }
    }

    /** Crisp starlight twinkle glint when '6' vanishes into orbit */
    spawnStarDing(x, y) {
        this.flares.push({ x, y, maxSpan: 115, age: 0, dur: 0.42, rgb: [255, 240, 200] });
        this.rings.push({ x, y, maxR: 58, age: 0, dur: 0.45, width: 2.0, rgb: [255, 224, 150] });
    }

    /** Cinema-grade midnight climax: anamorphic golden cross-flare + double shockwaves + horizon ember fountain */
    triggerMidnightClimax() {
        const cx = this.w * 0.5;
        const cy = this.h * 0.46;
        this.flares.push({ x: cx, y: cy, maxSpan: Math.max(this.w * 0.65, 380), age: 0, dur: 1.05, rgb: [255, 214, 128] });
        this.rings.push({ x: cx, y: cy, maxR: Math.max(this.w, this.h) * 0.48, age: 0, dur: 1.15, width: 3.2, rgb: [255, 224, 150] });
        this.rings.push({ x: cx, y: cy, maxR: Math.max(this.w, this.h) * 0.62, age: -0.1, dur: 1.35, width: 1.8, rgb: [255, 76, 118] });
        this.flashes.push({ x: cx, y: cy, r: Math.max(this.w * 0.4, 240), rgb: [255, 214, 128], age: 0, dur: 0.65 });

        // Upward golden champagne fountain from the river horizon
        const count = this.w < 720 ? 55 : 95;
        for (let i = 0; i < count; i++) {
            const x = this.w * (0.1 + Math.random() * 0.8);
            this.sparks.push({
                x, y: this.h * 0.86,
                vx: (Math.random() - 0.5) * 90,
                vy: -(160 + Math.random() * 260),
                life: 0,
                dur: 1.6 + Math.random() * 1.4,
                rgb: i % 3 === 0 ? [255, 250, 228] : (i & 1 ? [255, 210, 118] : [255, 92, 118]),
                size: 1.9 + Math.random() * 2.1,
                drag: 0.975,
                gravity: 88,
                twinkle: true,
                trail: [],
            });
        }
    }

    /** Symmetric mirrored firework curtain framing the 3D centerpiece */
    launchSymmetryCurtain() {
        const pairs = [
            { dx: 0.34, y: 0.30, type: 'willow', delay: 0 },
            { dx: 0.22, y: 0.22, type: 'ring', delay: 260 },
            { dx: 0.38, y: 0.40, type: 'star', delay: 560 },
            { dx: 0.14, y: 0.18, type: 'palm', delay: 860 },
        ];
        for (const p of pairs) {
            setTimeout(() => {
                this.launchTo(this.w * (0.5 - p.dx), this.h * p.y, p.type, false);
                this.launchTo(this.w * (0.5 + p.dx), this.h * p.y, p.type, true);
            }, p.delay);
        }
        // Crowning golden willow right above the centerpiece
        setTimeout(() => {
            this.launchTo(this.w * 0.5, this.h * 0.20, 'willow', false);
        }, 1150);
    }

    /** Shower of shimmering slow-falling golden confetti rain across the night sky */
    launchGoldenRain(count = 64) {
        const n = this.w < 720 ? Math.round(count * 0.65) : count;
        for (let i = 0; i < n; i++) {
            this.sparks.push({
                x: Math.random() * this.w,
                y: -10 - Math.random() * 140,
                vx: (Math.random() - 0.5) * 45,
                vy: 35 + Math.random() * 75,
                life: 0,
                dur: 2.8 + Math.random() * 2.0,
                rgb: i % 4 === 0 ? [255, 252, 232] : (i % 3 === 0 ? [255, 112, 138] : [255, 212, 120]),
                size: 1.6 + Math.random() * 1.9,
                drag: 0.992,
                gravity: 22,
                twinkle: true,
                trail: [],
            });
        }
    }

    /** Release a wave of festive glowing lanterns rising simultaneously from the river */
    launchLanternWave(count = 5) {
        const themes = ['gold', 'crimson', 'gold', 'jade', 'crimson'];
        for (let i = 0; i < count; i++) {
            const u = (i + 0.5) / count;
            const L = this._makeLantern('', themes[i % themes.length], {
                x: this.w * (0.08 + u * 0.84),
                y: this.h * 0.88 + i * 24,
                scale: 0.82 + (i % 2) * 0.22,
                highlightTimer: 0,
            });
            L.vy = -(28 + Math.random() * 16);
            this.lanterns.push(L);
        }
        if (this.lanterns.length > 16) this.lanterns.splice(0, this.lanterns.length - 16);
    }

    setFinaleMode(active) {
        this.finaleActive = Boolean(active);
        this._finaleTimer = 0;
        if (active) {
            this.triggerMidnightClimax();
            this.launchSymmetryCurtain();
            this.launchGoldenRain(72);
            this.launchLanternWave(5);
        }
    }

    _explode(x, y, pal, type) {
        const isMobile = this.w < 720;
        const rgb1 = hexToRgb(pal[0]);
        const rgb2 = hexToRgb(pal[1]);
        const rgb3 = hexToRgb(pal[2]);

        this.flashes.push({ x, y, r: isMobile ? 120 : 170, rgb: rgb1, age: 0, dur: 0.32 });
        this.audio?.playExplosion(type === 'willow' || type === 'palm' ? 1.15 : 0.9);

        const capScale = isMobile ? 0.78 : 1.05;

        if (type === 'willow') {
            const count = Math.round(96 * capScale);
            for (let i = 0; i < count; i++) {
                const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
                const spd = 55 + Math.pow(Math.random(), 0.55) * 210;
                this.sparks.push({
                    x, y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 20,
                    life: 0,
                    dur: 1.65 + Math.random() * 1.15,
                    rgb: i % 4 === 0 ? [255, 246, 216] : [255, 204, 102],
                    size: 1.7 + Math.random() * 1.5,
                    drag: 0.962,
                    gravity: 78,
                    twinkle: i % 3 === 0,
                    trail: [],
                });
            }
        } else if (type === 'ring') {
            const outer = Math.round(64 * capScale);
            const inner = Math.round(32 * capScale);
            const tilt = (Math.random() - 0.5) * 0.7;
            const squash = 0.42 + Math.random() * 0.3;
            const ct = Math.cos(tilt), st = Math.sin(tilt);
            for (let i = 0; i < outer; i++) {
                const a = (i / outer) * Math.PI * 2;
                const lx = Math.cos(a) * 215;
                const ly = Math.sin(a) * 215 * squash;
                this.sparks.push({
                    x, y,
                    vx: lx * ct - ly * st,
                    vy: lx * st + ly * ct,
                    life: 0,
                    dur: 1.1 + Math.random() * 0.45,
                    rgb: rgb1,
                    size: 2.1,
                    drag: 0.945,
                    gravity: 52,
                    twinkle: true,
                    trail: [],
                });
            }
            for (let i = 0; i < inner; i++) {
                const a = (i / inner) * Math.PI * 2;
                this.sparks.push({
                    x, y,
                    vx: Math.cos(a) * 105,
                    vy: Math.sin(a) * 105,
                    life: 0,
                    dur: 0.95 + Math.random() * 0.35,
                    rgb: rgb2,
                    size: 1.9,
                    drag: 0.94,
                    gravity: 48,
                    twinkle: false,
                    trail: [],
                });
            }
        } else if (type === 'star') {
            const pts = 5;
            const perEdge = Math.round(14 * capScale);
            const verts = [];
            for (let k = 0; k < pts * 2; k++) {
                const a = (k / (pts * 2)) * Math.PI * 2 - Math.PI * 0.5;
                const r = k % 2 === 0 ? 225 : 92;
                verts.push([Math.cos(a) * r, Math.sin(a) * r]);
            }
            for (let k = 0; k < verts.length; k++) {
                const a = verts[k];
                const b = verts[(k + 1) % verts.length];
                for (let j = 0; j < perEdge; j++) {
                    const u = j / perEdge;
                    this.sparks.push({
                        x, y,
                        vx: a[0] + (b[0] - a[0]) * u + (Math.random() - 0.5) * 14,
                        vy: a[1] + (b[1] - a[1]) * u + (Math.random() - 0.5) * 14,
                        life: 0,
                        dur: 1.15 + Math.random() * 0.45,
                        rgb: j % 3 === 0 ? rgb3 : rgb1,
                        size: 2.0,
                        drag: 0.948,
                        gravity: 55,
                        twinkle: true,
                        trail: [],
                    });
                }
            }
        } else if (type === 'palm') {
            const fronds = 12;
            for (let f = 0; f < fronds; f++) {
                const ang = (f / fronds) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
                const spd = 165 + Math.random() * 95;
                for (let s = 0; s < 5; s++) {
                    const k = 0.55 + s * 0.12;
                    this.sparks.push({
                        x, y,
                        vx: Math.cos(ang) * spd * k + (Math.random() - 0.5) * 14,
                        vy: Math.sin(ang) * spd * k + (Math.random() - 0.5) * 14,
                        life: 0,
                        dur: 1.15 + Math.random() * 0.5,
                        rgb: s === 4 ? rgb3 : rgb1,
                        size: 2.3 - s * 0.2,
                        drag: 0.952,
                        gravity: 88,
                        twinkle: true,
                        crackle: s === 4,
                        trail: [],
                    });
                }
            }
        } else {
            // Chrysanthemum or Peony
            const isChrys = type === 'chrysanthemum';
            const count = Math.round((isChrys ? 105 : 85) * capScale);
            for (let i = 0; i < count; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = (isChrys ? 90 : 75) + Math.pow(Math.random(), 0.6) * (isChrys ? 195 : 175);
                const pick = i % 5 === 0 ? rgb3 : (i % 2 === 0 ? rgb1 : rgb2);
                this.sparks.push({
                    x, y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd,
                    life: 0,
                    dur: (isChrys ? 1.3 : 1.0) + Math.random() * 0.65,
                    rgb: pick,
                    size: 1.6 + Math.random() * 1.8,
                    drag: isChrys ? 0.955 : 0.942,
                    gravity: isChrys ? 68 : 58,
                    twinkle: isChrys || i % 3 === 0,
                    trail: [],
                });
            }
        }

        // Prevent runaway spark count during rapid tapping
        const maxSparks = isMobile ? 650 : 1250;
        if (this.sparks.length > maxSparks) {
            this.sparks.splice(0, this.sparks.length - maxSparks);
        }
    }

    updateAndRender(delta, time) {
        const dt = Math.min(0.05, Math.max(0.001, delta));
        const ctx = this.ctx;

        // Ambient or Finale auto-launching
        if (this.finaleActive) {
            this._finaleTimer -= dt;
            if (this._finaleTimer <= 0) {
                const tx = this.w * (0.12 + Math.random() * 0.76);
                const ty = this.h * (0.12 + Math.random() * 0.36);
                this.launchTo(tx, ty);
                this._finaleTimer = 0.24 + Math.random() * 0.28;
            }
        } else if (this.autoEnabled) {
            this._autoTimer -= dt;
            if (this._autoTimer <= 0 && this.rockets.length < 3) {
                const tx = this.w * (0.14 + Math.random() * 0.72);
                const ty = this.h * (0.14 + Math.random() * 0.34);
                this.launchTo(tx, ty);
                this._autoTimer = 2.4 + Math.random() * 2.4;
            }
        }

        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.w, this.h);

        const waterY = this.h * 0.855;

        // 1. Subtle dark river reflection surface along bottom horizon
        const riverGrad = ctx.createLinearGradient(0, waterY - 10, 0, this.h);
        riverGrad.addColorStop(0, 'rgba(6, 2, 10, 0)');
        riverGrad.addColorStop(0.18, 'rgba(10, 3, 14, 0.42)');
        riverGrad.addColorStop(1, 'rgba(4, 1, 8, 0.78)');
        ctx.fillStyle = riverGrad;
        ctx.fillRect(0, waterY - 10, this.w, this.h - waterY + 10);

        // 2. Floating Wish Sky Lanterns (soft warm silhouettes behind fireworks)
        this._updateAndDrawLanterns(ctx, dt, time, waterY);

        // 3. Additive fireworks + river reflections
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Subtle golden horizon water line glint
        const lineGrad = ctx.createLinearGradient(0, waterY, this.w, waterY);
        lineGrad.addColorStop(0, 'rgba(255, 200, 120, 0)');
        lineGrad.addColorStop(0.5, 'rgba(255, 208, 130, 0.16)');
        lineGrad.addColorStop(1, 'rgba(255, 200, 120, 0)');
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, waterY);
        ctx.lineTo(this.w, waterY);
        ctx.stroke();

        // Update & draw expanding shockwave rings
        for (let i = this.rings.length - 1; i >= 0; i--) {
            const rp = this.rings[i];
            rp.age += dt;
            if (rp.age < 0) continue;
            if (rp.age >= rp.dur) { this.rings.splice(i, 1); continue; }
            const t = rp.age / rp.dur;
            const r = 12 + rp.maxR * (1 - Math.pow(1 - t, 3));
            const a = Math.pow(1 - t, 1.8) * 0.78;
            const [cr, cg, cb] = rp.rgb;
            ctx.strokeStyle = `rgba(${cr},${cg},${cb},${a.toFixed(3)})`;
            ctx.lineWidth = rp.width * (1 - t) + 0.6;
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, r, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Update & draw anamorphic golden cross lens flares
        for (let i = this.flares.length - 1; i >= 0; i--) {
            const f = this.flares[i];
            f.age += dt;
            if (f.age >= f.dur) { this.flares.splice(i, 1); continue; }
            const t = f.age / f.dur;
            const env = Math.sin(t * Math.PI);
            const span = f.maxSpan * (0.2 + 0.85 * (1 - Math.pow(1 - t, 3)));
            const [r, g, b] = f.rgb;
            const grad = ctx.createLinearGradient(f.x - span, f.y, f.x + span, f.y);
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(0.32, `rgba(${r},${g},${b},${(env * 0.56).toFixed(3)})`);
            grad.addColorStop(0.5, `rgba(255,255,255,${(env * 0.96).toFixed(3)})`);
            grad.addColorStop(0.68, `rgba(${r},${g},${b},${(env * 0.56).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.strokeStyle = grad;
            ctx.lineWidth = env * 5.2 + 1;
            ctx.beginPath();
            ctx.moveTo(f.x - span, f.y);
            ctx.lineTo(f.x + span, f.y);
            ctx.stroke();

            const vSpan = span * 0.28;
            ctx.lineWidth = env * 1.8 + 0.4;
            ctx.beginPath();
            ctx.moveTo(f.x, f.y - vSpan);
            ctx.lineTo(f.x, f.y + vSpan);
            ctx.stroke();

            ctx.globalAlpha = env * 0.78;
            const csz = 56 + env * 74;
            ctx.drawImage(this.sprite, f.x - csz * 0.5, f.y - csz * 0.5, csz, csz);
            ctx.globalAlpha = 1;
        }

        // Update & draw flashes (+ rippled river shimmer!)
        for (let i = this.flashes.length - 1; i >= 0; i--) {
            const f = this.flashes[i];
            f.age += dt;
            if (f.age >= f.dur) { this.flashes.splice(i, 1); continue; }
            const t = f.age / f.dur;
            const a = Math.pow(1 - t, 1.8) * 0.65;
            const rad = f.r * (0.45 + 0.75 * t);
            const [r, g, b] = f.rgb;

            const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
            grad.addColorStop(0, `rgba(255,255,255,${(a * 0.9).toFixed(3)})`);
            grad.addColorStop(0.35, `rgba(${r},${g},${b},${(a * 0.55).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(f.x, f.y, rad, 0, Math.PI * 2);
            ctx.fill();

            // Shimmering water reflection below horizon
            const refY = waterY + (waterY - f.y) * 0.14;
            if (refY < this.h + 20) {
                const rw = rad * 1.15;
                const rh = Math.max(10, rad * 0.16);
                ctx.fillStyle = `rgba(${r},${g},${b},${(a * 0.24).toFixed(3)})`;
                ctx.beginPath();
                ctx.ellipse(f.x + Math.sin(time * 8 + i) * 6, refY, rw, rh, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Update & draw ascending rockets
        for (let i = this.rockets.length - 1; i >= 0; i--) {
            const rk = this.rockets[i];
            rk.age += dt;
            const t = Math.min(1, rk.age / rk.dur);
            const ease = 1 - Math.pow(1 - t, 2.2);
            rk.x = rk.sx + (rk.tx - rk.sx) * ease + Math.sin(t * Math.PI) * 8;
            rk.y = rk.sy + (rk.ty - rk.sy) * ease;
            rk.trail.push([rk.x, rk.y]);
            if (rk.trail.length > 10) rk.trail.shift();

            for (let k = 1; k < rk.trail.length; k++) {
                const p0 = rk.trail[k - 1];
                const p1 = rk.trail[k];
                const alpha = (k / rk.trail.length) * 0.78;
                ctx.strokeStyle = `rgba(255, 224, 150, ${alpha.toFixed(3)})`;
                ctx.lineWidth = (k / rk.trail.length) * 2.6;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(p0[0], p0[1]);
                ctx.lineTo(p1[0], p1[1]);
                ctx.stroke();
            }

            ctx.globalAlpha = 0.95;
            ctx.drawImage(this.sprite, rk.x - 14, rk.y - 14, 28, 28);
            ctx.globalAlpha = 1;

            if (t >= 1) {
                this.rockets.splice(i, 1);
                this._explode(rk.tx, rk.ty, rk.pal, rk.type);
            }
        }

        // Update & draw firework sparks + mirrored water shimmer streaks
        for (let i = this.sparks.length - 1; i >= 0; i--) {
            const s = this.sparks[i];
            s.life += dt;
            if (s.life >= s.dur) {
                if (s.crackle) {
                    // Secondary micro-crackle pop at palm tip
                    for (let m = 0; m < 6; m++) {
                        const a = Math.random() * Math.PI * 2;
                        const sp = 35 + Math.random() * 65;
                        this.sparks.push({
                            x: s.x, y: s.y,
                            vx: Math.cos(a) * sp,
                            vy: Math.sin(a) * sp,
                            life: 0, dur: 0.34 + Math.random() * 0.25,
                            rgb: [255, 248, 224], size: 1.5,
                            drag: 0.92, gravity: 50, twinkle: true, trail: [],
                        });
                    }
                }
                this.sparks.splice(i, 1);
                continue;
            }

            const dragPow = Math.pow(s.drag, dt * 60);
            s.vx *= dragPow;
            s.vy = s.vy * dragPow + s.gravity * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;

            s.trail.push([s.x, s.y]);
            if (s.trail.length > 6) s.trail.shift();

            const t = s.life / s.dur;
            let a = Math.pow(1 - t, 1.4);
            if (s.twinkle && t > 0.45) {
                a *= 0.45 + 0.55 * Math.sin(time * 36 + i * 2.1);
            }
            if (a < 0.02) continue;

            const [r, g, b] = s.rgb;
            if (s.trail.length > 1) {
                const p0 = s.trail[0];
                ctx.strokeStyle = `rgba(${r},${g},${b},${(a * 0.72).toFixed(3)})`;
                ctx.lineWidth = Math.max(0.6, s.size * (1 - t * 0.45));
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(p0[0], p0[1]);
                ctx.lineTo(s.x, s.y);
                ctx.stroke();
            }

            const sz = s.size * (4.4 - t * 2.0);
            ctx.globalAlpha = a * 0.85;
            ctx.drawImage(this.sprite, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
            ctx.globalAlpha = 1;

            // Sparse shimmering horizontal water ripple for bright sparks
            if ((i & 3) === 0 && s.y < waterY) {
                const ry = waterY + (waterY - s.y) * 0.16;
                if (ry < this.h) {
                    const rw = 8 + (1 - t) * 14;
                    const waveX = Math.sin(time * 9 + ry * 0.25) * 4;
                    ctx.fillStyle = `rgba(${r},${g},${b},${(a * 0.2).toFixed(3)})`;
                    ctx.fillRect(s.x - rw * 0.5 + waveX, ry, rw, 1.5);
                }
            }
        }

        ctx.restore();
    }

    _updateAndDrawLanterns(ctx, dt, time, waterY) {
        for (const L of this.lanterns) {
            L.x += (L.vx + Math.sin(time * 0.7 + L.phase) * 9) * dt;
            L.y += L.vy * dt;
            if (L.highlightTimer > 0) L.highlightTimer = Math.max(0, L.highlightTimer - dt);

            // Gentle upward wrap once a lantern floats past the top edge
            if (L.y < -70) {
                L.y = waterY + 20;
                L.x = this.w * (0.08 + Math.random() * 0.84);
                L.vy = -(16 + Math.random() * 14);
                L.scale = Math.min(1.05, L.scale);
            }
            if (L.x < -50) L.x = this.w + 40;
            if (L.x > this.w + 50) L.x = -40;

            const hoverDist = Math.hypot(this._hoverPos.x - L.x, this._hoverPos.y - L.y);
            const showLabel = hoverDist < 42 * L.scale || L.highlightTimer > 0;
            const sc = L.scale * (showLabel ? 1.12 : 1.0);
            const w = 22 * sc;
            const h = 30 * sc;
            const flicker = 0.88 + 0.12 * Math.sin(time * 9 + L.phase);

            ctx.save();
            ctx.translate(L.x, L.y);
            ctx.rotate(Math.sin(time * 0.9 + L.phase) * 0.06);

            // Soft outer warm glow
            const glowR = 46 * sc * flicker;
            const gg = ctx.createRadialGradient(0, 4 * sc, 2, 0, 0, glowR);
            gg.addColorStop(0, L.theme.glow);
            gg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gg;
            ctx.beginPath();
            ctx.arc(0, 0, glowR, 0, Math.PI * 2);
            ctx.fill();

            // Tapered Kongming paper lantern silhouette
            const bodyGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
            bodyGrad.addColorStop(0, L.theme.bodyTop);
            bodyGrad.addColorStop(0.55, L.theme.bodyMid);
            bodyGrad.addColorStop(1, L.theme.bodyBot);
            ctx.fillStyle = bodyGrad;
            ctx.beginPath();
            ctx.moveTo(-w * 0.42, -h * 0.46);
            ctx.quadraticCurveTo(0, -h * 0.62, w * 0.42, -h * 0.46);
            ctx.quadraticCurveTo(w * 0.62, -h * 0.06, w * 0.34, h * 0.48);
            ctx.lineTo(-w * 0.34, h * 0.48);
            ctx.quadraticCurveTo(-w * 0.62, -h * 0.06, -w * 0.42, -h * 0.46);
            ctx.closePath();
            ctx.fill();

            // Bright flame core at bottom rim
            ctx.fillStyle = `rgba(255, 250, 224, ${(0.88 * flicker).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(0, h * 0.42, w * 0.24, h * 0.1, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();

            // Soft water reflection of lantern
            if (L.y < waterY) {
                const ry = waterY + (waterY - L.y) * 0.14;
                if (ry < this.h) {
                    ctx.fillStyle = L.theme.glow.replace('0.55', '0.16').replace('0.52', '0.15').replace('0.48', '0.14');
                    ctx.beginPath();
                    ctx.ellipse(L.x, ry, 14 * sc, 2.5, 0, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Crisp floating wish tag when hovered or freshly released
            if (showLabel && L.text) {
                const alpha = L.highlightTimer > 0 ? Math.min(1, L.highlightTimer * 0.65) : 0.96;
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.font = '500 12px "Be Vietnam Pro", system-ui, sans-serif';
                const tw = ctx.measureText(L.text).width;
                const pw = tw + 22;
                const ph = 26;
                const px = Math.max(10, Math.min(this.w - pw - 10, L.x - pw * 0.5));
                const py = Math.max(12, L.y - h * 0.85 - ph);

                ctx.fillStyle = 'rgba(20, 6, 14, 0.84)';
                ctx.strokeStyle = 'rgba(255, 210, 125, 0.55)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.roundRect(px, py, pw, ph, 13);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = '#fff5dc';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(L.text, px + pw * 0.5, py + ph * 0.5 + 0.5);
                ctx.restore();
            }
        }
    }
}
