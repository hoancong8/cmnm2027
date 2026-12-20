/**
 * scene3d.js — Three.js 42,000-particle Imperial New Year 2027 3D Engine
 *
 * Modes:
 *   - 'year'      : Monumental edge-lit 3D "2027" + twin golden ribbons + star crown
 *   - 'blessings' : Auto-cycling edge-lit Vietnamese New Year wishes (full diacritics)
 *   - 'blossom'   : Sculpted 3D 5-petal golden Hoa Mai blossom + ornate imperial lattice ring
 *   - 'lanterns'  : Cathedral of 18 sculpted 3D glowing Kongming sky lanterns
 *   - 'countdown' : Real-time colossal 3D countdown digits (10 → 1) for Giao Thua Finale
 *
 * Also renders a velvet obsidian-crimson 3D sky dome, twinkling golden stars,
 * drifting 3D Hoa Mai / Hoa Dao petals, golden astrolabe rings, and expanding shockwaves.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const IS_MOBILE = window.innerWidth < 768;
const PARTICLE_COUNT = IS_MOBILE ? 22000 : 42000;
const STAR_COUNT = IS_MOBILE ? 1500 : 2800;
const PETAL_COUNT = IS_MOBILE ? 120 : 220;
const BASE_FOV = 58;

// Imperial Vermilion, Molten Gold & Lucky Jade palette
const PALETTE = [
    new THREE.Color('#99112b'), // deep imperial lacquer red
    new THREE.Color('#e11d48'), // festive vermilion crimson
    new THREE.Color('#ff6b35'), // lantern tangerine
    new THREE.Color('#f59e0b'), // burnished gold
    new THREE.Color('#ffd27d'), // champagne molten gold
    new THREE.Color('#fff4d6'), // luminous ivory spark
    new THREE.Color('#ff9ec4'), // soft hoa dao peach blossom
];

const BLESSINGS = [
    { wide: 'CHÚC MỪNG NĂM MỚI', tall: ['CHÚC MỪNG', 'NĂM MỚI'] },
    { wide: 'XUÂN ĐINH MÙI 2027', tall: ['XUÂN ĐINH MÙI', '2027'] },
    { wide: 'AN KHANG THỊNH VƯỢNG', tall: ['AN KHANG', 'THỊNH VƯỢNG'] },
    { wide: 'VẠN SỰ NHƯ Ý', tall: ['VẠN SỰ', 'NHƯ Ý'] },
];

const _cA = new THREE.Color();
const _cB = new THREE.Color();
const _oneVec = new THREE.Vector3(1, 1, 1);

function samplePalette(t, jitter = 0.06) {
    const c = Math.max(0, Math.min(0.999, t + (Math.random() - 0.5) * jitter));
    const s = c * (PALETTE.length - 1);
    const idx = Math.floor(s);
    const frac = s - idx;
    _cA.copy(PALETTE[idx]);
    _cB.copy(PALETTE[Math.min(PALETTE.length - 1, idx + 1)]);
    return _cA.lerp(_cB, frac);
}

function createGlowDiscTexture(size = 64) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const h = size * 0.5;
    const g = ctx.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0.0, 'rgba(255,255,255,1)');
    g.addColorStop(0.24, 'rgba(255,248,228,0.9)');
    g.addColorStop(0.55, 'rgba(255,204,120,0.28)');
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
}

function createBlossomPetalTexture(size = 64) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const cx = size * 0.5;
    const cy = size * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.35);
    const g = ctx.createRadialGradient(0, -4, 2, 0, 0, size * 0.42);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.65, 'rgba(255,244,218,0.88)');
    g.addColorStop(1, 'rgba(255,220,160,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.22, size * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
}

export class NewYearScene3D {
    constructor(canvasEl) {
        this.canvas = canvasEl;
        this.count = PARTICLE_COUNT;
        this.mode = 'year';
        this.blessingIndex = 0;
        this._blessingTimer = 0;
        this._userDragged = false;
        this._lastW = window.innerWidth;

        this._discTex = createGlowDiscTexture(64);
        this._petalTex = createBlossomPetalTexture(64);

        this._curPos = new Float32Array(this.count * 3);
        this._curCol = new Float32Array(this.count * 3);
        this._targetPos = new Float32Array(this.count * 3);
        this._targetCol = new Float32Array(this.count * 3);

        this._cache = new Map();
        this._digitCache = new Map();
        this._onBlessingChange = null;

        this._baseSize = IS_MOBILE ? 2.15 : 2.1;
        this._targetSize = this._baseSize;
        this._targetOpacity = 0.82;
        this._swirl = 1.1;
        this._fovBoost = 0;
        this._camGoal = null;
        this._targetGoal = null;
        this._bloomTarget = { strength: 0.56, radius: 0.52, threshold: 0.54 };

        this._mouseX = 0;
        this._mouseY = 0;

        this._initRendererAndScene();
        this._initSkyDome();
        this._initStarfield();
        this._initDriftingPetals();
        this._initParticles();
        this._initRings();
        this._initShockwaves();

        window.addEventListener('resize', () => this._onResize());
        window.addEventListener('mousemove', (e) => {
            this._mouseX = (e.clientX / window.innerWidth) * 2 - 1;
            this._mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
        }, { passive: true });
    }

    onBlessingChange(cb) {
        this._onBlessingChange = cb;
    }

    _initRendererAndScene() {
        const w = window.innerWidth;
        const h = window.innerHeight;

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            powerPreference: 'high-performance',
            alpha: false,
        });
        this.renderer.setSize(w, h);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.04;

        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x090208, 0.0005);

        this.camera = new THREE.PerspectiveCamera(BASE_FOV, w / h, 0.5, 3800);
        this.camera.position.set(0, 14, this.fitWidthDist(340, 560, 0.8));

        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(w, h),
            this._bloomTarget.strength,
            this._bloomTarget.radius,
            this._bloomTarget.threshold
        );
        this.composer.addPass(this.bloomPass);
        this.composer.addPass(new OutputPass());

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.055;
        this.controls.enablePan = false;
        this.controls.mouseButtons.RIGHT = null;
        this.controls.rotateSpeed = 0.68;
        this.controls.minDistance = 135;
        this.controls.maxDistance = 1280;

        this.controls.addEventListener('start', () => {
            this._camGoal = null;
            this._targetGoal = null;
            this._userDragged = true;
        });

        this.group = new THREE.Group();
        this.scene.add(this.group);
    }

    _initSkyDome() {
        this._skyUniforms = {
            uTime: { value: 0 },
            uFinale: { value: 0 },
        };
        const geo = new THREE.SphereGeometry(2600, 40, 28);
        const mat = new THREE.ShaderMaterial({
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            uniforms: this._skyUniforms,
            vertexShader: /* glsl */ `
                varying vec3 vDir;
                void main() {
                    vDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: /* glsl */ `
                uniform float uTime;
                uniform float uFinale;
                varying vec3 vDir;

                void main() {
                    vec3 d = normalize(vDir);
                    float y = d.y;

                    // Linear-space deep obsidian midnight sky (OutputPass applies sRGB gamma)
                    vec3 zenith  = vec3(0.0014, 0.0007, 0.0036);
                    vec3 midSky  = vec3(0.0085, 0.0016, 0.0052);
                    vec3 horizon = vec3(0.036, 0.0055, 0.0075);
                    vec3 goldRim = vec3(0.075, 0.026, 0.005);

                    vec3 col = mix(horizon, midSky, smoothstep(-0.16, 0.22, y));
                    col = mix(col, zenith, smoothstep(0.14, 0.72, y));

                    // Warm temple-lantern glow hugging the lower river horizon
                    float hBand = exp(-pow((y + 0.14) * 5.8, 2.0));
                    col += goldRim * hBand * (0.45 + uFinale * 0.42);

                    // Subtle deep crimson & golden cosmic wisps (keeps sky dark & high-contrast)
                    vec3 cA = normalize(vec3(sin(uTime * 0.06) * 0.24 - 0.28, 0.08, -0.94));
                    vec3 cB = normalize(vec3(cos(uTime * 0.05) * 0.26 + 0.30, 0.16, -0.90));
                    float gA = pow(max(dot(d, cA), 0.0), 4.0);
                    float gB = pow(max(dot(d, cB), 0.0), 4.4);
                    col += vec3(0.032, 0.0035, 0.009) * gA * (0.55 + uFinale * 0.45);
                    col += vec3(0.042, 0.016, 0.003) * gB * (0.50 + uFinale * 0.45);

                    // Crisp moonlit halo in upper-right night sky
                    vec3 moonDir = normalize(vec3(0.54, 0.42, -0.73));
                    float mDot = max(dot(d, moonDir), 0.0);
                    col += vec3(0.75, 0.56, 0.28) * (pow(mDot, 96.0) * 0.22 + pow(mDot, 14.0) * 0.022);

                    // Subtle anti-banding grain
                    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
                    col += (grain - 0.5) * 0.0012;

                    gl_FragColor = vec4(col, 1.0);
                }
            `,
        });
        this._skyDome = new THREE.Mesh(geo, mat);
        this.scene.add(this._skyDome);
        this._finaleGlowTarget = 0;
    }

    _initStarfield() {
        const pos = new Float32Array(STAR_COUNT * 3);
        const col = new Float32Array(STAR_COUNT * 3);
        this._starBase = new Float32Array(STAR_COUNT * 3);
        this._starPhase = new Float32Array(STAR_COUNT);
        const tints = [
            new THREE.Color('#fff6e0'),
            new THREE.Color('#ffd68a'),
            new THREE.Color('#ffd0dc'),
            new THREE.Color('#f7f0ff'),
        ];

        for (let i = 0; i < STAR_COUNT; i++) {
            const i3 = i * 3;
            const r = 480 + Math.random() * 1650;
            const th = Math.random() * Math.PI * 2;
            const ph = Math.acos(Math.random() * 2 - 1);
            pos[i3] = r * Math.sin(ph) * Math.cos(th);
            pos[i3 + 1] = r * Math.cos(ph);
            pos[i3 + 2] = r * Math.sin(ph) * Math.sin(th);

            const t = tints[i % tints.length];
            const b = 0.28 + Math.pow(Math.random(), 1.7) * 0.72;
            col[i3] = this._starBase[i3] = t.r * b;
            col[i3 + 1] = this._starBase[i3 + 1] = t.g * b;
            col[i3 + 2] = this._starBase[i3 + 2] = t.b * b;
            this._starPhase[i] = Math.random() * Math.PI * 2;
        }

        this._starGeo = new THREE.BufferGeometry();
        this._starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        this._starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        this._starMat = new THREE.PointsMaterial({
            map: this._discTex,
            size: IS_MOBILE ? 3.8 : 4.4,
            vertexColors: true,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
        });
        this._stars = new THREE.Points(this._starGeo, this._starMat);
        this.scene.add(this._stars);
    }

    /** Drifting golden Hoa Mai & soft pink Hoa Dao spring blossom petals */
    _initDriftingPetals() {
        const pos = new Float32Array(PETAL_COUNT * 3);
        const col = new Float32Array(PETAL_COUNT * 3);
        this._petalVel = new Float32Array(PETAL_COUNT * 3);
        this._petalPhase = new Float32Array(PETAL_COUNT);

        const mai = new THREE.Color('#ffd05b');
        const maiLight = new THREE.Color('#ffe99e');
        const dao = new THREE.Color('#ff8fb8');

        for (let i = 0; i < PETAL_COUNT; i++) {
            const i3 = i * 3;
            pos[i3] = (Math.random() - 0.5) * 620;
            pos[i3 + 1] = (Math.random() - 0.5) * 420;
            pos[i3 + 2] = (Math.random() - 0.5) * 320;

            this._petalVel[i3] = -8 - Math.random() * 14;
            this._petalVel[i3 + 1] = -10 - Math.random() * 14;
            this._petalVel[i3 + 2] = (Math.random() - 0.5) * 6;
            this._petalPhase[i] = Math.random() * Math.PI * 2;

            const c = i % 3 === 0 ? dao : (i % 2 === 0 ? mai : maiLight);
            col[i3] = c.r * 0.85;
            col[i3 + 1] = c.g * 0.85;
            col[i3 + 2] = c.b * 0.85;
        }

        this._petalGeo = new THREE.BufferGeometry();
        this._petalGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        this._petalGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        this._petalMat = new THREE.PointsMaterial({
            map: this._petalTex,
            size: IS_MOBILE ? 5.2 : 6.0,
            vertexColors: true,
            transparent: true,
            opacity: 0.62,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
        });
        this._petals = new THREE.Points(this._petalGeo, this._petalMat);
        this.scene.add(this._petals);
    }

    _initParticles() {
        this._geo = new THREE.BufferGeometry();
        this._geo.setAttribute('position', new THREE.BufferAttribute(this._curPos, 3));
        this._geo.setAttribute('color', new THREE.BufferAttribute(this._curCol, 3));
        this._mat = new THREE.PointsMaterial({
            map: this._discTex,
            size: this._baseSize,
            vertexColors: true,
            transparent: true,
            opacity: this._targetOpacity,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
        });
        this._points = new THREE.Points(this._geo, this._mat);
        this.group.add(this._points);
    }

    _initRings() {
        this._rings = [];
        const specs = [
            { r: 175, color: 0xffd27d, opacity: 0.16, rx: 1.28, rz: 0.18, speed: 0.09 },
            { r: 210, color: 0xe11d48, opacity: 0.12, rx: 1.06, rz: -0.28, speed: -0.06 },
        ];
        for (const s of specs) {
            const pts = [];
            for (let i = 0; i <= 128; i++) {
                const a = (i / 128) * Math.PI * 2;
                pts.push(new THREE.Vector3(Math.cos(a) * s.r, Math.sin(a) * s.r, 0));
            }
            const geo = new THREE.BufferGeometry().setFromPoints(pts);
            const mat = new THREE.LineBasicMaterial({
                color: s.color,
                transparent: true,
                opacity: s.opacity,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            });
            const line = new THREE.Line(geo, mat);
            line.rotation.set(s.rx, 0, s.rz);
            this.scene.add(line);
            this._rings.push({ line, mat, baseOpacity: s.opacity, speed: s.speed });
        }
        this._targetRingMul = 0.55;
    }

    _initShockwaves() {
        this._shockwaves = [];
        this._shockGeo = new THREE.RingGeometry(0.92, 1.0, 72);
    }

    spawnShockwave(colorHex = 0xffd27d, maxScale = 290, duration = 1.2, opacity = 0.48, yOffset = 6) {
        const mat = new THREE.MeshBasicMaterial({
            color: colorHex,
            side: THREE.DoubleSide,
            transparent: true,
            opacity,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        const mesh = new THREE.Mesh(this._shockGeo, mat);
        mesh.position.set(0, yOffset, 0);
        mesh.scale.setScalar(8);
        this.scene.add(mesh);
        this._shockwaves.push({ mesh, mat, age: 0, duration, maxScale, baseOpacity: opacity });
    }

    /** Precompute all 4 festive 3D modes once fonts are ready */
    buildAllFormations() {
        this._cache.set('year', this._sampleText3D('2027', {
            maxFont: 248,
            letterSpacing: '22px',
            worldScale: 0.34,
            yOff: 8,
            ribbonSpan: 195,
            isYear: true,
        }));

        this._blessingSets = BLESSINGS.map((item) => {
            const isPortrait = window.innerHeight > window.innerWidth * 1.05;
            return this._sampleText3D(isPortrait ? item.tall : item.wide, {
                maxFont: isPortrait ? 154 : 158,
                letterSpacing: isPortrait ? '8px' : '9px',
                worldScale: isPortrait ? 0.30 : 0.31,
                yOff: 4,
                ribbonSpan: isPortrait ? 175 : 215,
            });
        });

        this._cache.set('blossom', this._buildHoaMaiBlossom());
        this._cache.set('lanterns', this._buildSkyLanternCloud());

        // Seed initial explosion into "2027"
        const yearSet = this._cache.get('year');
        this._targetPos.set(yearSet.pos);
        this._targetCol.set(yearSet.col);
        for (let i = 0; i < this.count * 3; i++) {
            this._curPos[i] = yearSet.pos[i] * 0.14;
            this._curCol[i] = yearSet.col[i];
        }
        this._geo.attributes.position.needsUpdate = true;
        this._geo.attributes.color.needsUpdate = true;
        this.setMode('year', true);
    }

    /** Edge-lit 3D serif text sampler — supports 1-line (desktop) & 2-line stacked (portrait mobile) */
    _sampleText3D(textOrLines, opts = {}) {
        const lines = Array.isArray(textOrLines) ? textOrLines : [String(textOrLines || '2027')];
        const isMulti = lines.length > 1;
        const pos = new Float32Array(this.count * 3);
        const col = new Float32Array(this.count * 3);
        const cw = isMulti ? 1120 : 1440;
        const ch = isMulti ? 460 : 360;
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        ctx.clearRect(0, 0, cw, ch);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#ffffff';
        ctx.lineJoin = 'round';

        let fontSize = opts.maxFont || 168;
        if ('letterSpacing' in ctx) ctx.letterSpacing = opts.letterSpacing || '10px';
        let measured = 0;
        while (fontSize > 48) {
            ctx.font = `700 ${fontSize}px "Cormorant Garamond", Georgia, "Times New Roman", serif`;
            measured = Math.max(...lines.map((l) => ctx.measureText(l).width));
            if (measured <= cw - 90) break;
            fontSize -= 6;
        }
        ctx.lineWidth = Math.max(3.2, fontSize * 0.028);
        if (isMulti) {
            const lineGap = fontSize * 1.12;
            const startY = ch * 0.5 - ((lines.length - 1) * lineGap) * 0.5 + 4;
            lines.forEach((line, idx) => {
                const ly = startY + idx * lineGap;
                ctx.strokeText(line, cw * 0.5, ly);
                ctx.fillText(line, cw * 0.5, ly);
            });
        } else {
            ctx.strokeText(lines[0], cw * 0.5, ch * 0.5 + 8);
            ctx.fillText(lines[0], cw * 0.5, ch * 0.5 + 8);
        }

        const data = ctx.getImageData(0, 0, cw, ch).data;
        const edgePts = [];
        const fillPts = [];
        const step = 2;
        const alphaAt = (x, y) => {
            if (x < 0 || y < 0 || x >= cw || y >= ch) return 0;
            return data[(y * cw + x) * 4 + 3];
        };

        for (let y = 0; y < ch; y += step) {
            for (let x = 0; x < cw; x += step) {
                if (alphaAt(x, y) <= 115) continue;
                const isEdge =
                    alphaAt(x - step, y) <= 115 ||
                    alphaAt(x + step, y) <= 115 ||
                    alphaAt(x, y - step) <= 115 ||
                    alphaAt(x, y + step) <= 115;
                if (isEdge) edgePts.push(x, y);
                else fillPts.push(x, y);
            }
        }

        const edgeTotal = edgePts.length / 2;
        const fillTotal = fillPts.length / 2;
        const worldScale = opts.worldScale || 0.31;
        const yOff = opts.yOff ?? 8;
        const spanHalf = Math.min(220, Math.max(125, measured * worldScale * 0.56));
        const densityScale = IS_MOBILE ? 1.18 : 1.0;

        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;
            const bucket = i % 100;

            if (bucket < 36 && (edgeTotal > 0 || fillTotal > 0)) {
                // Molten champagne-gold razor-sharp contour
                const arr = edgeTotal > 0 ? edgePts : fillPts;
                const tot = edgeTotal > 0 ? edgeTotal : fillTotal;
                const pick = ((i * 7919) % tot) * 2;
                const px = arr[pick];
                const py = arr[pick + 1];

                pos[i3] = (px - cw * 0.5 + (Math.random() - 0.5) * 0.65) * worldScale;
                pos[i3 + 1] = -(py - ch * 0.5 + (Math.random() - 0.5) * 0.65) * worldScale + yOff;
                pos[i3 + 2] = 5 + (Math.random() - 0.5) * 4.5;

                const u = px / cw;
                const c = samplePalette(0.56 + u * 0.28, 0.08);
                const isGlint = (i % 13 === 0);
                const boost = (isGlint ? 1.16 : 0.72 + Math.random() * 0.14) * densityScale;
                col[i3] = c.r * boost;
                col[i3 + 1] = c.g * boost;
                col[i3 + 2] = c.b * boost;
            } else if (bucket < 64 && (fillTotal > 0 || edgeTotal > 0)) {
                // Deep crimson-amber 3D extruded body behind the golden outline
                const arr = fillTotal > 0 ? fillPts : edgePts;
                const tot = fillTotal > 0 ? fillTotal : edgeTotal;
                const pick = ((i * 6271) % tot) * 2;
                const px = arr[pick];
                const py = arr[pick + 1];

                const zDepth = Math.random();
                pos[i3] = (px - cw * 0.5 + (Math.random() - 0.5) * 1.1) * worldScale;
                pos[i3 + 1] = -(py - ch * 0.5 + (Math.random() - 0.5) * 1.1) * worldScale + yOff;
                pos[i3 + 2] = 3 - zDepth * 16;

                const u = px / cw;
                const c = samplePalette(0.14 + u * 0.40, 0.08);
                const boost = (1 - zDepth * 0.48) * 0.48 * densityScale;
                col[i3] = c.r * boost;
                col[i3 + 1] = c.g * boost;
                col[i3 + 2] = c.b * boost;
            } else if (bucket < 84) {
                // Twin sweeping imperial golden-dragon & vermilion stardust ribbons
                const ribbon = i & 1;
                const t = Math.random() * Math.PI * 2;
                const rx = Math.max(opts.ribbonSpan || 195, spanHalf + 54) + ribbon * 24 + Math.sin(t * 3) * 12;
                const rz = 92 + ribbon * 22;
                const spread = (Math.random() - 0.5) * 14;
                const px = Math.cos(t) * (rx + spread);
                const pz = Math.sin(t) * (rz + spread);
                const py = Math.sin(t * 2 + ribbon * 1.4) * 18 + (Math.random() - 0.5) * 6;

                const tiltZ = ribbon === 0 ? 0.22 : -0.19;
                const tiltX = ribbon === 0 ? 0.32 : -0.26;
                const y1 = py * Math.cos(tiltX) - pz * Math.sin(tiltX);
                const z1 = py * Math.sin(tiltX) + pz * Math.cos(tiltX);
                pos[i3] = px * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
                pos[i3 + 1] = px * Math.sin(tiltZ) + y1 * Math.cos(tiltZ) + yOff;
                pos[i3 + 2] = z1 - 14;

                const c = samplePalette(ribbon === 0 ? 0.72 : 0.22, 0.14);
                const boost = 0.44 + Math.random() * 0.42;
                col[i3] = c.r * boost;
                col[i3 + 1] = c.g * boost;
                col[i3 + 2] = c.b * boost;
            } else if (bucket < 89) {
                if (bucket < 87) {
                    // Glowing 8-point imperial sunburst star crown above the text
                    const arm = Math.floor(Math.random() * 8);
                    const ang = (arm / 8) * Math.PI * 2;
                    const maxD = arm % 2 === 0 ? (opts.isYear ? 34 : 26) : 16;
                    const dist = Math.pow(Math.random(), 1.55) * maxD;
                    const perp = ang + Math.PI * 0.5;
                    const jitter = (Math.random() - 0.5) * (1 - dist / maxD) * 2.4;
                    const topY = isMulti ? 88 : (opts.isYear ? 76 : 62);
                    pos[i3] = Math.cos(ang) * dist * 1.15 + Math.cos(perp) * jitter;
                    pos[i3 + 1] = topY + Math.sin(ang) * dist + Math.sin(perp) * jitter;
                    pos[i3 + 2] = 6 + (Math.random() - 0.5) * 2.2;
                    const c = samplePalette(0.78, 0.08);
                    const boost = 0.8 + (1 - dist / maxD) * 0.42;
                    col[i3] = c.r * boost;
                    col[i3 + 1] = c.g * boost;
                    col[i3 + 2] = c.b * boost;
                } else {
                    // Graceful golden filigree arc framing the bottom
                    const u = Math.random() * 2 - 1;
                    pos[i3] = u * spanHalf;
                    pos[i3 + 1] = (isMulti ? -78 : (opts.isYear ? -56 : -44)) + Math.cos(u * Math.PI * 0.5) * 7 + (Math.random() - 0.5) * 1.6;
                    pos[i3 + 2] = 4 + (Math.random() - 0.5) * 2.5;
                    const edgeFade = 1 - Math.abs(u) * 0.72;
                    const c = samplePalette(0.68, 0.12);
                    const boost = 0.56 * edgeFade + Math.random() * 0.24;
                    col[i3] = c.r * boost;
                    col[i3 + 1] = c.g * boost;
                    col[i3 + 2] = c.b * boost;
                }
            } else {
                // Ambient floating festival gold embers
                pos[i3] = (Math.random() - 0.5) * 580;
                pos[i3 + 1] = (Math.random() - 0.5) * 320;
                pos[i3 + 2] = (Math.random() - 0.5) * 220 - 20;
                const c = samplePalette(0.45 + Math.random() * 0.45, 0.14);
                const boost = 0.3 + Math.random() * 0.46;
                col[i3] = c.r * boost;
                col[i3 + 1] = c.g * boost;
                col[i3 + 2] = c.b * boost;
            }
        }

        return {
            label: lines.join(' '),
            pos,
            col,
            width: Math.max(245, measured * worldScale + 48),
        };
    }

    /** Mode 3: Sculpted 3D 5-petal Golden Hoa Mai Blossom + Imperial Lattice Ring */
    _buildHoaMaiBlossom() {
        const pos = new Float32Array(this.count * 3);
        const col = new Float32Array(this.count * 3);
        const yOff = 4;
        const densityScale = IS_MOBILE ? 1.18 : 1.0;

        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;
            const bucket = i % 100;
            let x = 0, y = 0, z = 0, c, boost;

            if (bucket < 56) {
                // 5 plush rounded golden Hoa Mai petals curving slightly forward like a real blossom
                const petal = Math.floor(Math.random() * 5);
                const baseAng = (petal / 5) * Math.PI * 2 + Math.PI * 0.5;
                const isRim = bucket < 20;
                const theta = Math.random() * Math.PI * 2;
                const rNorm = isRim ? (0.93 + Math.random() * 0.08) : Math.sqrt(Math.random()) * 0.94;

                // Plump rounded petal local coords (length along +X, width along Y)
                const lx = (0.5 + 0.5 * Math.cos(theta)) * rNorm * 82 + 16;
                const ly = Math.sin(theta) * rNorm * 38 * (0.65 + 0.35 * (lx / 98));
                // Gentle 3D petal cupping forward & outward
                const lz = Math.sin((lx / 98) * Math.PI) * 16 - (ly * ly) * 0.008 + (Math.random() - 0.5) * 3.5;

                const ca = Math.cos(baseAng);
                const sa = Math.sin(baseAng);
                x = lx * ca - ly * sa;
                y = lx * sa + ly * ca + yOff;
                z = lz;

                const tipFade = Math.min(1, lx / 96);
                c = isRim
                    ? samplePalette(0.74 + tipFade * 0.14, 0.06)
                    : samplePalette(0.46 + tipFade * 0.24, 0.08);
                boost = (isRim ? 0.84 : 0.34 + tipFade * 0.16) * densityScale;
            } else if (bucket < 70) {
                // Bursting 3D stamens & crimson-gold pistil center
                const stalk = Math.floor(Math.random() * 24);
                const ang = (stalk / 24) * Math.PI * 2 + (stalk % 2) * 0.12;
                const isTip = Math.random() < 0.34;
                const u = isTip ? (0.92 + Math.random() * 0.1) : Math.random() * 0.92;
                const r = 4 + u * 26;
                x = Math.cos(ang) * r + (Math.random() - 0.5) * (isTip ? 2.4 : 0.9);
                y = Math.sin(ang) * r + yOff + (Math.random() - 0.5) * (isTip ? 2.4 : 0.9);
                z = 10 + Math.sin(u * Math.PI * 0.72) * 26 + (Math.random() - 0.5) * 2.0;

                c = isTip ? samplePalette(0.84, 0.06) : samplePalette(0.24 + u * 0.3, 0.08);
                boost = (isTip ? 0.96 : 0.48) * densityScale;
            } else if (bucket < 86) {
                // Ornate twin golden-crimson traditional halo rings around the blossom
                const isOuter = (i & 1) === 0;
                const a = Math.random() * Math.PI * 2;
                const rBase = isOuter ? 128 : 114;
                const wave = Math.sin(a * 10) * 3.5;
                const r = rBase + wave + (Math.random() - 0.5) * 1.8;
                x = Math.cos(a) * r;
                y = Math.sin(a) * r + yOff;
                z = -10 + Math.sin(a * 5) * 5 + (Math.random() - 0.5) * 3;
                c = samplePalette(isOuter ? 0.68 : 0.22, 0.08);
                boost = (isOuter ? 0.66 : 0.48) * densityScale;
            } else {
                // Swirling golden pollen & floating pink hoa dao sparkles
                const a = Math.random() * Math.PI * 2;
                const r = 135 + Math.random() * 145;
                x = Math.cos(a) * r;
                y = (Math.random() - 0.5) * 230 + yOff;
                z = (Math.random() - 0.5) * 170;
                c = samplePalette(Math.random() < 0.3 ? 0.96 : 0.66, 0.12);
                boost = 0.34 + Math.random() * 0.38;
            }

            pos[i3] = x;
            pos[i3 + 1] = y;
            pos[i3 + 2] = z;
            col[i3] = c.r * boost;
            col[i3 + 1] = c.g * boost;
            col[i3 + 2] = c.b * boost;
        }

        return { label: 'HOA MAI VÀNG 2027', pos, col, width: 285 };
    }

    /** Mode 4: Cathedral of 18 sculpted 3D glowing Kongming Sky Lanterns */
    _buildSkyLanternCloud() {
        const pos = new Float32Array(this.count * 3);
        const col = new Float32Array(this.count * 3);
        const densityScale = IS_MOBILE ? 1.15 : 1.0;

        // Hero center lantern + 17 surrounding depth-layered lanterns
        const lanterns = [
            { x: 0, y: 12, z: 24, s: 1.45, tint: 0.52 },
            { x: -115, y: 38, z: -20, s: 0.95, tint: 0.36 },
            { x: 118, y: 44, z: -15, s: 0.98, tint: 0.58 },
            { x: -72, y: -36, z: 36, s: 0.85, tint: 0.46 },
            { x: 82, y: -32, z: 40, s: 0.88, tint: 0.34 },
            { x: -175, y: -12, z: -65, s: 0.78, tint: 0.50 },
            { x: 178, y: -8, z: -60, s: 0.80, tint: 0.44 },
            { x: -50, y: 84, z: -70, s: 0.74, tint: 0.60 },
            { x: 56, y: 88, z: -85, s: 0.72, tint: 0.42 },
            { x: 0, y: -74, z: -45, s: 0.76, tint: 0.48 },
            { x: -145, y: 86, z: -110, s: 0.65, tint: 0.56 },
            { x: 152, y: 82, z: -115, s: 0.66, tint: 0.38 },
            { x: -210, y: 48, z: -120, s: 0.60, tint: 0.50 },
            { x: 215, y: 42, z: -125, s: 0.58, tint: 0.46 },
            { x: -92, y: -88, z: -90, s: 0.62, tint: 0.40 },
            { x: 98, y: -84, z: -95, s: 0.62, tint: 0.54 },
            { x: -24, y: 120, z: -140, s: 0.54, tint: 0.62 },
            { x: 32, y: 118, z: -145, s: 0.54, tint: 0.44 },
        ];

        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;
            const bucket = i % 100;

            if (bucket < 86) {
                // Allocate ~20% to the hero center lantern and distribute the rest across the sky
                const idx = bucket < 20 ? 0 : 1 + (i % (lanterns.length - 1));
                const L = lanterns[idx];
                const h = 44 * L.s;
                const u = Math.random(); // 0 = bottom rim, 1 = top dome
                const ang = Math.random() * Math.PI * 2;
                let lx, ly, lz, c, boost;

                if (Math.random() < 0.14) {
                    // Warm flickering inner flame core near the bottom opening
                    const fr = Math.pow(Math.random(), 0.7) * 7.5 * L.s;
                    const fh = Math.random() * 11 * L.s;
                    lx = Math.cos(ang) * fr;
                    ly = -h * 0.42 + fh;
                    lz = Math.sin(ang) * fr;
                    c = samplePalette(0.84, 0.06);
                    boost = 1.05 * densityScale;
                } else {
                    // Classic tapered Kongming lantern silhouette (wider upper body, rounded crown)
                    const profile = u > 0.82
                        ? Math.cos(((u - 0.82) / 0.18) * Math.PI * 0.5) * 18.5
                        : 11.5 + Math.sin(u * Math.PI * 0.82) * 8.2;
                    const r = profile * L.s;
                    // Subtle 4-rib paper creases
                    const rib = 1 + Math.abs(Math.cos(ang * 2)) * 0.06;
                    lx = Math.cos(ang) * r * rib;
                    ly = (u - 0.5) * h;
                    lz = Math.sin(ang) * r * rib;

                    // Bright golden-amber bottom lit by flame, deepening to warm vermilion at top
                    const heat = 1 - u;
                    c = samplePalette(L.tint - 0.28 + heat * 0.42, 0.08);
                    boost = (0.32 + heat * 0.44) * densityScale;
                }

                pos[i3] = L.x + lx;
                pos[i3 + 1] = L.y + ly;
                pos[i3 + 2] = L.z + lz;
                col[i3] = c.r * boost;
                col[i3 + 1] = c.g * boost;
                col[i3 + 2] = c.b * boost;
            } else {
                // Distant golden sky embers drifting upward
                pos[i3] = (Math.random() - 0.5) * 560;
                pos[i3 + 1] = (Math.random() - 0.5) * 320;
                pos[i3 + 2] = (Math.random() - 0.5) * 260 - 40;
                const c = samplePalette(0.55 + Math.random() * 0.35, 0.12);
                const boost = 0.28 + Math.random() * 0.4;
                col[i3] = c.r * boost;
                col[i3 + 1] = c.g * boost;
                col[i3 + 2] = c.b * boost;
            }
        }

        return { label: 'ĐÈN TRỜI ƯỚC NGUYỆN', pos, col, width: 340 };
    }

    /** Temporarily disperse countdown particles into a dark golden star-halo while 2026→2027 kick plays */
    scatterForKick() {
        const pos = this._targetPos;
        const col = this._targetCol;
        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;
            const a = Math.random() * Math.PI * 2;
            const r = 155 + Math.pow(Math.random(), 0.75) * 260;
            pos[i3] = Math.cos(a) * r;
            pos[i3 + 1] = Math.sin(a) * r * 0.68 + (Math.random() - 0.5) * 60;
            pos[i3 + 2] = -40 + (Math.random() - 0.5) * 220;
            const c = samplePalette(0.45 + Math.random() * 0.45, 0.12);
            const boost = 0.22 + Math.random() * 0.34;
            col[i3] = c.r * boost;
            col[i3 + 1] = c.g * boost;
            col[i3 + 2] = c.b * boost;
        }
        this.mode = 'scatter';
        this._userDragged = false;
        this._targetSize = IS_MOBILE ? 1.8 : 1.9;
        this._targetOpacity = 0.58;
        this._targetRingMul = 0.55;
        this._swirl = 1.25;
        this._finaleGlowTarget = 0.55;
        this.moveCameraForWidth(340, 355, 0.84, 3.6);
    }

    /** Morph 42k particles into a personalized 3D greeting featuring the user's name! */
    showPersonalGreeting(name) {
        const clean = String(name || '').trim().toUpperCase().slice(0, 20);
        if (!clean) return;
        const set = this._sampleText3D(['CHÚC ' + clean, 'NĂM MỚI 2027'], {
            maxFont: 162,
            letterSpacing: '9px',
            worldScale: 0.30,
            yOff: 4,
            ribbonSpan: 185,
        });
        this._cache.set('personal', set);
        this.mode = 'personal';
        this._userDragged = false;
        this._targetPos.set(set.pos);
        this._targetCol.set(set.col);
        this._targetSize = IS_MOBILE ? 2.0 : 1.95;
        this._targetOpacity = 0.82;
        this._targetRingMul = 0.44;
        this._bloomTarget = { strength: 0.56, radius: 0.52, threshold: 0.54 };
        this._swirl = 1.15;
        this._finaleGlowTarget = 0.65;
        this.punchFov(8);
        this.spawnShockwave(0xffd27d, 320, 1.25, 0.52, 6);
        this.spawnShockwave(0xe11d48, 230, 1.0, 0.36, 6);
        this.moveCameraForWidth(set.width, 355, 0.88, 3.2);
    }

    /** Instant cached 3D numeral for the 10-second Giao Thua Finale */
    showCountdownDigit(n) {
        const key = String(n);
        let set = this._digitCache.get(key);
        if (!set) {
            set = this._sampleText3D(key, {
                maxFont: 280,
                letterSpacing: '8px',
                worldScale: 0.42,
                yOff: 10,
                ribbonSpan: 170,
                isYear: true,
            });
            this._digitCache.set(key, set);
        }
        this.mode = 'countdown';
        this._userDragged = false;
        this._targetPos.set(set.pos);
        this._targetCol.set(set.col);
        this._targetSize = IS_MOBILE ? 2.35 : 2.3;
        this._targetOpacity = 0.86;
        this._targetRingMul = 0.42;
        this._bloomTarget = { strength: 0.62, radius: 0.55, threshold: 0.50 };
        this._swirl = 0.72;
        this._finaleGlowTarget = 0.75;
        this.punchFov(7.5);
        this.spawnShockwave(n <= 3 ? 0xe11d48 : 0xffd27d, 260, 0.82, 0.52, 10);
        this.moveCameraForWidth(set.width, 330, 0.78, 4.5);
    }

    setMode(mode, silent = false) {
        this.mode = mode;
        this._userDragged = false;
        this._finaleGlowTarget = mode === 'year' ? 0.35 : 0.15;

        let set = null;
        if (mode === 'year') {
            set = this._cache.get('year');
            this._targetSize = IS_MOBILE ? 2.15 : 2.1;
            this._targetOpacity = 0.82;
            this._targetRingMul = 0.46;
            this._bloomTarget = { strength: 0.56, radius: 0.52, threshold: 0.54 };
        } else if (mode === 'blessings') {
            this._blessingTimer = 0;
            set = this._blessingSets?.[this.blessingIndex];
            this._targetSize = IS_MOBILE ? 1.95 : 1.88;
            this._targetOpacity = 0.78;
            this._targetRingMul = 0.28;
            this._bloomTarget = { strength: 0.50, radius: 0.48, threshold: 0.56 };
            if (set) this._onBlessingChange?.(this.blessingIndex, set.label, this._blessingSets.length);
        } else if (mode === 'blossom') {
            set = this._cache.get('blossom');
            this._targetSize = IS_MOBILE ? 2.2 : 2.3;
            this._targetOpacity = 0.74;
            this._targetRingMul = 0.70;
            this._bloomTarget = { strength: 0.56, radius: 0.54, threshold: 0.54 };
        } else if (mode === 'lanterns') {
            set = this._cache.get('lanterns');
            this._targetSize = IS_MOBILE ? 2.25 : 2.35;
            this._targetOpacity = 0.76;
            this._targetRingMul = 0.24;
            this._bloomTarget = { strength: 0.58, radius: 0.58, threshold: 0.52 };
        }

        if (set) {
            this._targetPos.set(set.pos);
            this._targetCol.set(set.col);
            this._swirl = silent ? 0.6 : 1.05;
            if (!silent) {
                this.punchFov(6.5);
                this.spawnShockwave(0xffd27d, 310, 1.2, 0.46, 6);
                this.spawnShockwave(0xe11d48, 220, 0.95, 0.34, 6);
            }
            const baseZ = mode === 'blossom' ? 355 : (mode === 'lanterns' ? 370 : 345);
            this.moveCameraForWidth(set.width, baseZ, 0.88, silent ? 2.4 : 3.2);
        }
    }

    selectBlessing(index) {
        if (!this._blessingSets?.length) return;
        this.blessingIndex = ((index % this._blessingSets.length) + this._blessingSets.length) % this._blessingSets.length;
        this._blessingTimer = 0;
        const set = this._blessingSets[this.blessingIndex];
        if (this.mode !== 'blessings') {
            this.setMode('blessings');
            return;
        }
        this._targetPos.set(set.pos);
        this._targetCol.set(set.col);
        this._swirl = 0.58;
        this.spawnShockwave(0xffd27d, 260, 0.95, 0.36, 6);
        this.moveCameraForWidth(set.width, 345, 0.88, 3.2);
        this._onBlessingChange?.(this.blessingIndex, set.label, this._blessingSets.length);
    }

    triggerGrandFinaleExplosion() {
        this._finaleGlowTarget = 1.0;
        this.setMode('year', false);
        this._swirl = 1.65;
        this.punchFov(12);
        this.spawnShockwave(0xffd27d, 380, 1.5, 0.65, 8);
        this.spawnShockwave(0xe11d48, 300, 1.25, 0.52, 8);
        this.spawnShockwave(0xfff4d6, 220, 0.95, 0.48, 8);
    }

    fitWidthDist(worldWidth, baseDist, maxWidthFill = 0.86) {
        const aspect = Math.max(0.36, window.innerWidth / Math.max(1, window.innerHeight));
        const vHalf = Math.tan(THREE.MathUtils.degToRad(BASE_FOV * 0.5));
        const hHalf = vHalf * aspect;
        const needed = (worldWidth * 0.5) / (hHalf * maxWidthFill);
        return Math.min(1150, Math.max(baseDist, needed));
    }

    moveCameraForWidth(worldWidth, baseDist, maxWidthFill = 0.86, rate = 3.0) {
        const z = this.fitWidthDist(worldWidth, baseDist, maxWidthFill);
        this._camGoal = { x: 0, y: 10, z, rate };
        this._targetGoal = { x: 0, y: 4, z: 0, rate };
    }

    punchFov(amount = 6.5) {
        this._fovBoost = Math.min(15, Math.max(this._fovBoost, amount));
    }

    _onResize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (w <= 0 || h <= 0) return;

        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(w, h);
        this.composer.setSize(w, h);
        this.bloomPass.setSize(w, h);

        if (Math.abs(w - this._lastW) > 12) {
            this._lastW = w;
            const cur = this.mode === 'blessings'
                ? this._blessingSets?.[this.blessingIndex]
                : this._cache.get(this.mode === 'countdown' ? 'year' : this.mode);
            if (cur) this.moveCameraForWidth(cur.width, 350, 0.88, 4.5);
        }
    }

    update(delta, time) {
        const dt = Math.min(0.05, Math.max(0.001, delta));
        this._skyDome.position.copy(this.camera.position);
        this._skyUniforms.uTime.value = time;
        this._skyUniforms.uFinale.value += (this._finaleGlowTarget - this._skyUniforms.uFinale.value) * (1 - Math.exp(-dt * 1.4));

        // Particle morphing + vortex swirl + golden shimmer wave
        const rate = this.mode === 'countdown' ? 6.4 : 3.6;
        const pk = 1 - Math.exp(-dt * rate);
        const ck = 1 - Math.exp(-dt * 3.0);
        const swirl = this._swirl;
        this._swirl *= Math.exp(-dt * 2.5);

        const curP = this._curPos;
        const tgtP = this._targetPos;
        const curC = this._curCol;
        const tgtC = this._targetCol;
        const hasShimmer = this.mode === 'year' || this.mode === 'blessings' || this.mode === 'countdown' || this.mode === 'personal';
        const shimmerX = ((time * 185) % 660) - 330;

        if (swirl > 0.015) {
            const ang = swirl * dt * 2.1;
            const cs = Math.cos(ang);
            const sn = Math.sin(ang);
            for (let i = 0; i < this.count; i++) {
                const i3 = i * 3;
                const rx = curP[i3] * cs - curP[i3 + 2] * sn;
                const rz = curP[i3] * sn + curP[i3 + 2] * cs;
                curP[i3] = rx + (tgtP[i3] - rx) * pk;
                curP[i3 + 1] += (tgtP[i3 + 1] - curP[i3 + 1]) * pk;
                curP[i3 + 2] = rz + (tgtP[i3 + 2] - rz) * pk;

                curC[i3] += (tgtC[i3] - curC[i3]) * ck;
                curC[i3 + 1] += (tgtC[i3 + 1] - curC[i3 + 1]) * ck;
                curC[i3 + 2] += (tgtC[i3 + 2] - curC[i3 + 2]) * ck;
            }
        } else if (hasShimmer) {
            for (let i = 0; i < this.count; i++) {
                const i3 = i * 3;
                curP[i3] += (tgtP[i3] - curP[i3]) * pk;
                curP[i3 + 1] += (tgtP[i3 + 1] - curP[i3 + 1]) * pk;
                curP[i3 + 2] += (tgtP[i3 + 2] - curP[i3 + 2]) * pk;

                const d = curP[i3] - curP[i3 + 1] * 0.42 - shimmerX;
                const wave = Math.exp(-(d * d) / 1450) * 0.44;
                curC[i3] += (tgtC[i3] + wave * 1.0 - curC[i3]) * ck;
                curC[i3 + 1] += (tgtC[i3 + 1] + wave * 0.82 - curC[i3 + 1]) * ck;
                curC[i3 + 2] += (tgtC[i3 + 2] + wave * 0.42 - curC[i3 + 2]) * ck;
            }
        } else {
            for (let i = 0; i < this.count * 3; i++) {
                curP[i] += (tgtP[i] - curP[i]) * pk;
                curC[i] += (tgtC[i] - curC[i]) * ck;
            }
        }

        this._geo.attributes.position.needsUpdate = true;
        this._geo.attributes.color.needsUpdate = true;

        const mk = 1 - Math.exp(-dt * 4.0);
        this._baseSize += (this._targetSize - this._baseSize) * mk;
        this._mat.opacity += (this._targetOpacity - this._mat.opacity) * mk;
        this._mat.size = this._baseSize * (1 + Math.sin(time * 2.5) * 0.04);

        // Cloud orientation per mode
        if (this.mode === 'blossom') {
            this.group.rotation.z += dt * 0.14;
            const normY = Math.atan2(Math.sin(this.group.rotation.y), Math.cos(this.group.rotation.y));
            this.group.rotation.y = normY + (Math.sin(time * 0.45) * 0.22 - normY) * mk;
            this.group.rotation.x += (Math.sin(time * 0.32) * 0.12 - this.group.rotation.x) * mk;
            this.group.scale.setScalar(1 + Math.sin(time * 1.4) * 0.025);
        } else if (this.mode === 'lanterns') {
            this.group.rotation.y += dt * 0.07;
            this.group.rotation.z += (0 - this.group.rotation.z) * mk;
            this.group.rotation.x += (Math.sin(time * 0.3) * 0.04 - this.group.rotation.x) * mk;
            this.group.position.y = Math.sin(time * 0.8) * 5;
            this.group.scale.lerp(_oneVec, mk);
        } else {
            this.group.position.y += (0 - this.group.position.y) * mk;
            this.group.rotation.z += (0 - this.group.rotation.z) * mk;
            if (!this._userDragged) {
                const sway = Math.sin(time * 0.5) * 0.085;
                const normY = Math.atan2(Math.sin(this.group.rotation.y), Math.cos(this.group.rotation.y));
                this.group.rotation.y = normY + (sway - normY) * (1 - Math.exp(-dt * 3.5));
                this.group.rotation.x += (Math.sin(time * 0.38) * 0.025 - this.group.rotation.x) * mk;
            }
            this.group.scale.lerp(_oneVec, mk);

            if (this.mode === 'blessings' && this._blessingSets?.length > 1) {
                this._blessingTimer += dt;
                if (this._blessingTimer >= 4.6) {
                    this.selectBlessing(this.blessingIndex + 1);
                }
            }
        }

        // Twinkling stars + mouse parallax
        this._stars.rotation.y += dt * 0.01;
        const pk2 = 1 - Math.exp(-dt * 2.2);
        this._stars.position.x += (-this._mouseX * 24 - this._stars.position.x) * pk2;
        this._stars.position.y += (-this._mouseY * 16 - this._stars.position.y) * pk2;
        const scol = this._starGeo.attributes.color.array;
        for (let i = 0; i < STAR_COUNT; i += 2) {
            const tw = 0.62 + 0.38 * Math.sin(time * 1.9 + this._starPhase[i]);
            const i3 = i * 3;
            scol[i3] = this._starBase[i3] * tw;
            scol[i3 + 1] = this._starBase[i3 + 1] * tw;
            scol[i3 + 2] = this._starBase[i3 + 2] * tw;
        }
        this._starGeo.attributes.color.needsUpdate = true;

        // Drifting 3D Hoa Mai & Hoa Dao petals
        const pArr = this._petalGeo.attributes.position.array;
        for (let i = 0; i < PETAL_COUNT; i++) {
            const i3 = i * 3;
            const flutter = Math.sin(time * 1.8 + this._petalPhase[i]) * 14 * dt;
            pArr[i3] += this._petalVel[i3] * dt + flutter;
            pArr[i3 + 1] += this._petalVel[i3 + 1] * dt;
            pArr[i3 + 2] += this._petalVel[i3 + 2] * dt;
            if (pArr[i3 + 1] < -215 || pArr[i3] < -320) {
                pArr[i3] = 260 + Math.random() * 80 - Math.random() * 340;
                pArr[i3 + 1] = 205 + Math.random() * 40;
                pArr[i3 + 2] = (Math.random() - 0.5) * 300;
            }
        }
        this._petalGeo.attributes.position.needsUpdate = true;

        // Astrolabe rings & shockwaves
        for (const r of this._rings) {
            r.line.rotation.z += dt * r.speed;
            r.mat.opacity += (r.baseOpacity * this._targetRingMul - r.mat.opacity) * (1 - Math.exp(-dt * 2.5));
        }

        for (let i = this._shockwaves.length - 1; i >= 0; i--) {
            const sw = this._shockwaves[i];
            sw.age += dt;
            if (sw.age >= sw.duration) {
                this.scene.remove(sw.mesh);
                sw.mat.dispose();
                this._shockwaves.splice(i, 1);
                continue;
            }
            const t = sw.age / sw.duration;
            sw.mesh.scale.setScalar(10 + sw.maxScale * (1 - Math.pow(1 - t, 3)));
            sw.mat.opacity = sw.baseOpacity * Math.pow(1 - t, 2.0);
        }

        // Camera smooth glide & FOV punch
        if (this._camGoal) {
            const ck2 = 1 - Math.exp(-dt * this._camGoal.rate);
            this.camera.position.x += (this._camGoal.x - this.camera.position.x) * ck2;
            this.camera.position.y += (this._camGoal.y - this.camera.position.y) * ck2;
            this.camera.position.z += (this._camGoal.z - this.camera.position.z) * ck2;
            if (this._targetGoal) {
                this.controls.target.x += (this._targetGoal.x - this.controls.target.x) * ck2;
                this.controls.target.y += (this._targetGoal.y - this.controls.target.y) * ck2;
                this.controls.target.z += (this._targetGoal.z - this.controls.target.z) * ck2;
            }
            const dSq =
                Math.pow(this._camGoal.x - this.camera.position.x, 2) +
                Math.pow(this._camGoal.y - this.camera.position.y, 2) +
                Math.pow(this._camGoal.z - this.camera.position.z, 2);
            if (dSq < 0.25) {
                this.camera.position.set(this._camGoal.x, this._camGoal.y, this._camGoal.z);
                if (this._targetGoal) this.controls.target.set(this._targetGoal.x, this._targetGoal.y, this._targetGoal.z);
                this._camGoal = null;
                this._targetGoal = null;
            }
        }

        if (this._fovBoost > 0.02) {
            this._fovBoost *= Math.exp(-dt * 4.5);
            this.camera.fov = BASE_FOV + this._fovBoost;
            this.camera.updateProjectionMatrix();
        } else if (this.camera.fov !== BASE_FOV) {
            this._fovBoost = 0;
            this.camera.fov = BASE_FOV;
            this.camera.updateProjectionMatrix();
        }

        // Smooth bloom tuning
        const bk = 1 - Math.exp(-dt * 3.0);
        this.bloomPass.strength += (this._bloomTarget.strength - this.bloomPass.strength) * bk;
        this.bloomPass.radius += (this._bloomTarget.radius - this.bloomPass.radius) * bk;
        this.bloomPass.threshold += (this._bloomTarget.threshold - this.bloomPass.threshold) * bk;

        this.controls.update();
        this.composer.render();
    }
}
