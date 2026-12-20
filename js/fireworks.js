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
    {
        text: 'Bình An & Hạnh Phúc',
        theme: 'gold',
        detail: {
            tag: 'Bình An · 2027',
            name: 'Bạn',
            greeting: 'Chúc Một Năm 2027 Thật Bình An',
            body: 'Gửi theo ánh đèn trời đêm giao thừa một lời chúc dịu dàng: mong năm Đinh Mùi 2027 mang đến thật nhiều giấc ngủ ngon, sức khỏe dồi dào, những ngày nắng đẹp và bình yên trọn vẹn bên gia đình, người thương.',
            couplet: 'Gió xuân khẽ hát lời an lạc · Nắng ấm vương đầy những ước mơ',
            isPersonal: false,
        },
    },
    {
        text: 'Vạn Sự Như Ý · 2027',
        theme: 'crimson',
        detail: {
            tag: 'Cát Tường · Đinh Mùi',
            name: 'Bạn',
            greeting: 'Vạn Sự Như Ý · Khai Xuân Đại Cát',
            body: 'Khép lại mọi muộn phiền năm cũ, chúc năm mới 2027 cầu được ước thấy, công việc và học tập đều hanh thông, quý nhân luôn đồng hành và mỗi tháng trôi qua đều có tin vui gõ cửa.',
            couplet: 'Tân niên cát khánh khai vận mới · Vạn sự tùy tâm mãn ý nguyện',
            isPersonal: false,
        },
    },
    {
        text: 'Tài Lộc & Thành Công',
        theme: 'jade',
        detail: {
            tag: 'Hồng Phát · 2027',
            name: 'Bạn',
            greeting: 'Tài Lộc Khai Thông · Sự Nghiệp Thăng Hoa',
            body: 'Chúc năm 2027 mọi kế hoạch bạn ấp ủ đều nở hoa đúng hẹn, nỗ lực bỏ ra gặt hái trái ngọt gấp đôi, ví luôn rủng rỉnh và chạm tới những cột mốc rực rỡ khiến chính bạn tự hào!',
            couplet: 'Chí bền vươn cánh trời xuân rộng · Đắc lộc vinh hoa trọn bốn mùa',
            isPersonal: false,
        },
    },
    {
        text: 'Tuổi Trẻ Rực Rỡ',
        theme: 'gold',
        detail: {
            tag: 'Hành Trình · 2027',
            name: 'Bạn',
            greeting: 'Một Năm Đầy Trải Nghiệm Đáng Nhớ',
            body: 'Chúc năm Đinh Mùi 2027 tràn đầy tiếng cười giòn tan, thêm thật nhiều chuyến đi thú vị cùng hội bạn thân, gặp toàn những điều tử tế và lưu giữ những trang ký ức lung linh nhất.',
            couplet: 'Đường xuân rộng mở chân không mỏi · Tuổi trẻ rạng ngời tựa ánh sao',
            isPersonal: false,
        },
    },
];

const WISH_STORAGE_KEY = 'ny2027_wish_lanterns_v2';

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
        this.showLanternTags = true;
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

    setShowLanternTags(flag) {
        this.showLanternTags = Boolean(flag);
    }

    _maxFeatured() {
        return this.w < 720 ? 3 : 4;
    }

    _maxAmbient() {
        return this.w < 720 ? 3 : 5;
    }

    _pickFlankX(side, isFeatured = true) {
        const isMobile = this.w < 720;
        if (side === 'left') {
            const min = isMobile ? 0.14 : 0.08;
            const max = isFeatured ? (isMobile ? 0.30 : 0.27) : 0.24;
            return this.w * (min + Math.random() * (max - min));
        }
        const min = isFeatured ? (isMobile ? 0.70 : 0.73) : 0.76;
        const max = isMobile ? 0.86 : 0.92;
        return this.w * (min + Math.random() * (max - min));
    }

    _buildFallbackDetail(text, themeKey = 'gold') {
        const clean = String(text || '').trim().slice(0, 64) || 'Chúc Mừng Năm Mới 2027';
        const tagByTheme = { gold: 'Ước Nguyện · 2027', crimson: 'Lời Chúc Đỏ Son', jade: 'Lộc Xuân Ngọc Bích' };
        return {
            tag: tagByTheme[themeKey] || 'Ước Nguyện · 2027',
            name: 'Bạn',
            greeting: clean,
            body: `Ngọn đèn trời mang theo lời ước nguyện "${clean}" đang bay cao giữa đêm Xuân Đinh Mùi 2027. Chúc điều ước đẹp đẽ này sớm thành hiện thực, mang đến thật nhiều bình an và niềm vui trọn vẹn!`,
            couplet: 'Đèn trời mang ước bay cao mãi · Năm mới an lành trọn giấc mơ',
            isPersonal: false,
        };
    }

    _seedLanterns() {
        let saved = [];
        try {
            const raw = localStorage.getItem(WISH_STORAGE_KEY);
            if (raw) saved = JSON.parse(raw);
        } catch {}

        const maxFeat = this._maxFeatured();
        const combined = [...(Array.isArray(saved) ? saved : []), ...DEFAULT_WISHES].slice(0, maxFeat);

        // Layer 1: 3 (mobile) / 4 (desktop) featured Wish Letter Lanterns on staggered flank lanes
        combined.forEach((item, idx) => {
            const side = idx % 2 === 0 ? 'left' : 'right';
            const laneX = this._pickFlankX(side, true);
            const yFrac = 0.22 + (idx / Math.max(1, maxFeat)) * 0.56;
            const detail = item.detail || this._buildFallbackDetail(item.text, item.theme || 'gold');
            this.lanterns.push(this._makeLantern(item.text, item.theme || 'gold', {
                featured: true,
                side,
                laneX,
                detail,
                x: laneX,
                y: yFrac * this.h,
                scale: this.w < 720 ? 0.98 : 1.08,
                vy: -(13 + (idx % 3) * 2.5),
            }));
        });

        // Layer 2: Soft atmospheric background lanterns (smaller, no labels, flank-biased)
        const ambCount = this._maxAmbient();
        const ambThemes = ['gold', 'crimson', 'jade', 'gold', 'crimson'];
        for (let i = 0; i < ambCount; i++) {
            const side = i % 2 === 0 ? 'right' : 'left';
            const laneX = this._pickFlankX(side, false);
            this.lanterns.push(this._makeLantern('', ambThemes[i % ambThemes.length], {
                featured: false,
                side,
                laneX,
                x: laneX,
                y: (0.14 + ((i * 0.23) % 0.72)) * this.h,
                scale: 0.54 + (i % 3) * 0.08,
                vy: -(11 + Math.random() * 9),
            }));
        }
    }

    _makeLantern(text, themeKey = 'gold', opts = {}) {
        const theme = LANTERN_THEMES[themeKey] || LANTERN_THEMES.gold;
        const featured = Boolean(opts.featured);
        const side = opts.side || (Math.random() < 0.5 ? 'left' : 'right');
        const laneX = opts.laneX ?? this._pickFlankX(side, featured);
        return {
            text: String(text || '').trim().slice(0, 32),
            themeKey,
            theme,
            featured,
            side,
            laneX,
            detail: opts.detail || (featured ? this._buildFallbackDetail(text, themeKey) : null),
            x: opts.x ?? laneX,
            y: opts.y ?? this.h + 40,
            vx: (Math.random() - 0.5) * 4,
            vy: opts.vy ?? (featured ? -(14 + Math.random() * 5) : -(12 + Math.random() * 10)),
            scale: opts.scale ?? (featured ? 1.06 : 0.62),
            phase: Math.random() * Math.PI * 2,
            highlightTimer: opts.highlightTimer ?? 0,
            _pillRect: null,
        };
    }

    /** Release a user's wish lantern as a featured clickable lantern carrying a full detail card */
    releaseWishLantern(text, themeKey = 'gold', detail = null) {
        const clean = String(text || '').trim().slice(0, 64);
        if (!clean) return;
        const shortText = clean.length > 26 ? `${clean.slice(0, 24).trim()}…` : clean;
        const fullDetail = detail || this._buildFallbackDetail(clean, themeKey);

        // Alternate left/right flank lane so newly released lanterns stay clear of center 3D text
        const featuredList = this.lanterns.filter((l) => l.featured);
        const leftCount = featuredList.filter((l) => l.side === 'left').length;
        const side = leftCount <= featuredList.length * 0.5 ? 'left' : 'right';
        const laneX = this._pickFlankX(side, true);

        const lantern = this._makeLantern(shortText, themeKey, {
            featured: true,
            side,
            laneX,
            detail: fullDetail,
            x: laneX,
            y: this.h - 26,
            scale: this.w < 720 ? 1.04 : 1.14,
            vy: -26,
            highlightTimer: 8.0,
        });

        // Trim oldest featured lantern cleanly so total featured labels stay capped (3 mobile / 4 desktop)
        const maxFeat = this._maxFeatured();
        if (featuredList.length >= maxFeat) {
            const oldestIdx = this.lanterns.findIndex((l) => l.featured);
            if (oldestIdx !== -1) this.lanterns.splice(oldestIdx, 1);
        }
        this.lanterns.push(lantern);

        // Persist user wish locally
        try {
            const raw = localStorage.getItem(WISH_STORAGE_KEY);
            const prev = raw ? JSON.parse(raw) : [];
            const next = [{ text: shortText, theme: themeKey, detail: fullDetail }, ...(Array.isArray(prev) ? prev : [])].slice(0, 4);
            localStorage.setItem(WISH_STORAGE_KEY, JSON.stringify(next));
        } catch {}

        // Gentle celebratory golden ember trail on release
        for (let i = 0; i < 24; i++) {
            const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
            const spd = 35 + Math.random() * 110;
            this.sparks.push({
                x: laneX, y: this.h - 26,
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

    _pointHitsLantern(L, x, y) {
        if (!L.featured) return false;
        if (Math.hypot(x - L.x, y - L.y) < 34 * L.scale) return true;
        const r = L._pillRect;
        if (r && x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 4 && y <= r.y + r.h + 4) return true;
        return false;
    }

    isHoveringLantern(x, y) {
        if (!this.showLanternTags) return false;
        for (let i = this.lanterns.length - 1; i >= 0; i--) {
            if (this._pointHitsLantern(this.lanterns[i], x, y)) return true;
        }
        return false;
    }

    /** Tap a featured lantern (or its pill tag) — returns the lantern object so caller can open detail card */
    hitTestLantern(x, y) {
        if (!this.showLanternTags) return null;
        for (let i = this.lanterns.length - 1; i >= 0; i--) {
            const L = this.lanterns[i];
            if (this._pointHitsLantern(L, x, y)) {
                L.highlightTimer = 4.0;
                return L;
            }
        }
        return null;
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

    /** Release a subtle wave of ambient background lanterns along outer flanks */
    launchLanternWave(count = 3) {
        const themes = ['gold', 'crimson', 'jade'];
        const maxAmb = this._maxAmbient() + 1;
        const n = Math.min(count, this.w < 720 ? 3 : 4);
        for (let i = 0; i < n; i++) {
            const side = i % 2 === 0 ? 'left' : 'right';
            const laneX = this._pickFlankX(side, false);
            const L = this._makeLantern('', themes[i % themes.length], {
                featured: false,
                side,
                laneX,
                x: laneX,
                y: this.h * 0.88 + i * 26,
                scale: 0.56 + (i % 2) * 0.12,
                vy: -(20 + Math.random() * 10),
            });
            this.lanterns.push(L);
        }
        // Keep ambient count restrained so sky never crowds the 3D centerpiece
        let ambSeen = 0;
        for (let i = this.lanterns.length - 1; i >= 0; i--) {
            if (!this.lanterns[i].featured) {
                ambSeen++;
                if (ambSeen > maxAmb) this.lanterns.splice(i, 1);
            }
        }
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
        const isMobile = this.w < 720;
        // Draw ambient lanterns first, then featured clickable Wish Letter Lanterns on top
        const ordered = [
            ...this.lanterns.filter((l) => !l.featured),
            ...this.lanterns.filter((l) => l.featured),
        ];

        for (const L of ordered) {
            // Soft spring pull keeps each lantern gracefully near its flank corridor (avoiding center 3D text!)
            const springX = (L.laneX - L.x) * (L.featured ? 0.65 : 0.35);
            const swayX = Math.sin(time * 0.72 + L.phase) * (L.featured ? 11 : 9);
            L.x += (springX + swayX) * dt;
            L.y += L.vy * dt;
            if (L.highlightTimer > 0) L.highlightTimer = Math.max(0, L.highlightTimer - dt);

            // Ease freshly launched fast lanterns into gentle serene cruising speed
            if (L.featured && L.vy < -18) {
                L.vy += (-15 - L.vy) * (1 - Math.exp(-dt * 1.4));
            }

            // Gentle upward wrap once past top edge
            if (L.y < -70) {
                L.y = waterY + 24;
                L.laneX = this._pickFlankX(L.side, L.featured);
                L.x = L.laneX;
                L.vy = L.featured ? -(13 + Math.random() * 4) : -(11 + Math.random() * 9);
            }

            const isHovered = L.featured && this.showLanternTags && this._pointHitsLantern(L, this._hoverPos.x, this._hoverPos.y);
            L._pillRect = null;
            const sc = L.scale * (isHovered ? 1.14 : 1.0);
            const w = 22 * sc;
            const h = 30 * sc;
            const flicker = 0.88 + 0.12 * Math.sin(time * 9 + L.phase);

            // Softly fade ambient lanterns slightly for depth hierarchy
            const baseAlpha = L.featured ? 1.0 : 0.66;

            ctx.save();
            ctx.globalAlpha = baseAlpha;
            ctx.translate(L.x, L.y);
            ctx.rotate(Math.sin(time * 0.9 + L.phase) * 0.055);

            // Subtle pulsing interactive golden beacon halo on featured lanterns
            if (L.featured && this.showLanternTags) {
                const pulse = (time * 0.65 + L.phase * 0.3) % 1;
                const ringR = (18 + pulse * 20) * sc;
                ctx.strokeStyle = `rgba(255, 218, 138, ${((1 - pulse) * (isHovered ? 0.65 : 0.38)).toFixed(3)})`;
                ctx.lineWidth = isHovered ? 1.6 : 1.1;
                ctx.beginPath();
                ctx.arc(0, 0, ringR, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Outer warm glow
            const glowR = (L.featured ? 50 : 38) * sc * flicker;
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
            ctx.fillStyle = `rgba(255, 250, 224, ${(0.9 * flicker).toFixed(2)})`;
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

            // Always-visible sleek clickable pill tag on Featured Wish Lanterns (hidden during 10s countdown/kick)
            if (L.featured && this.showLanternTags && L.text && L.y > 76 && L.y < waterY - 12) {
                const label = `✦ ${L.text} ↗`;
                ctx.save();
                ctx.font = isMobile
                    ? '500 11px "Be Vietnam Pro", system-ui, sans-serif'
                    : '500 12px "Be Vietnam Pro", system-ui, sans-serif';
                const tw = ctx.measureText(label).width;
                const pw = tw + (isMobile ? 18 : 22);
                const ph = isMobile ? 24 : 27;
                const px = Math.max(8, Math.min(this.w - pw - 8, L.x - pw * 0.5));
                const py = Math.max(58, L.y - h * 0.72 - ph);

                // Softly reduce pill opacity if it crosses directly over the middle 3D text band (unless hovered!)
                const inCenterBand =
                    py + ph > this.h * 0.37 &&
                    py < this.h * 0.59 &&
                    px + pw > this.w * 0.28 &&
                    px < this.w * 0.72;
                const edgeFade = Math.min(1, (L.y - 76) / 60, (waterY - 12 - L.y) / 60);
                const pillAlpha = (isHovered || L.highlightTimer > 0)
                    ? 1.0
                    : Math.max(0.15, edgeFade * (inCenterBand ? 0.38 : 0.92));

                L._pillRect = { x: px, y: py, w: pw, h: ph };

                ctx.globalAlpha = pillAlpha;
                ctx.fillStyle = isHovered ? 'rgba(54, 10, 24, 0.94)' : 'rgba(20, 5, 13, 0.80)';
                ctx.strokeStyle = isHovered ? 'rgba(255, 226, 158, 0.95)' : 'rgba(255, 210, 125, 0.48)';
                ctx.lineWidth = isHovered ? 1.35 : 1;
                ctx.beginPath();
                ctx.roundRect(px, py, pw, ph, ph * 0.5);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = isHovered ? '#ffffff' : '#fff5dc';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(label, px + pw * 0.5, py + ph * 0.5 + 0.5);
                ctx.restore();
            }
        }
    }
}
