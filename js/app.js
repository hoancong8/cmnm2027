/**
 * app.js — Orchestrator for Chúc Mừng Năm Mới 2027 · Xuân Đinh Mùi
 * Coordinates the 3D 42k-particle engine, 6-type physics fireworks + wish lanterns,
 * dual solar/lunar live countdown, 10-second Giao Thừa Grand Finale choreography,
 * Lì Xì fortune draw + PNG postcard download, and Web Audio soundscape.
 */

import { NewYearScene3D } from './scene3d.js';
import { FireworksOverlay } from './fireworks.js';
import { FestiveAudio } from './audio.js';
import {
    ENVELOPES,
    drawRandomFortune,
    renderGreetingCardCanvas,
    drawPersonalWish,
    renderPersonalWishCardCanvas,
} from './fortunes.js';

const TARGETS = {
    solar: {
        label: 'Tết Dương Lịch 2027',
        date: new Date(2027, 0, 1, 0, 0, 0),   // 01/01/2027 00:00:00 local time
    },
    lunar: {
        label: 'Tết Nguyên Đán Đinh Mùi',
        date: new Date(2027, 1, 6, 0, 0, 0),   // 06/02/2027 00:00:00 local time
    },
};

function waitForFonts(timeoutMs = 750) {
    if (!document.fonts || !document.fonts.ready) return Promise.resolve();
    const loads = [
        document.fonts.load('700 72px "Cormorant Garamond"').catch(() => {}),
        document.fonts.load('italic 700 64px "Cormorant Garamond"').catch(() => {}),
    ];
    return Promise.race([
        Promise.all(loads).then(() => document.fonts.ready),
        new Promise((res) => setTimeout(res, timeoutMs)),
    ]);
}

function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove('is-visible'), 2800);
}

async function main() {
    const loadScreen = document.getElementById('loading-screen');
    const loadBar = document.getElementById('loading-bar');
    const loadText = document.getElementById('loading-text');
    const setLoad = (pct, text) => {
        if (loadBar) loadBar.style.width = `${pct}%`;
        if (loadText && text) loadText.textContent = text;
    };

    setLoad(18, 'Khởi tạo không gian 3D & pháo hoa...');
    const audio = new FestiveAudio();
    const scene3d = new NewYearScene3D(document.getElementById('webgl-canvas'));
    const fireworks = new FireworksOverlay(document.getElementById('fireworks-canvas'), { audio });

    // Start render loop immediately so preloader fade reveals a live exploding sky
    let lastTime = 0;
    function animate(ts) {
        requestAnimationFrame(animate);
        const time = ts * 0.001;
        if (lastTime === 0) lastTime = time;
        const delta = Math.min(0.05, Math.max(0.001, time - lastTime));
        lastTime = time;

        scene3d.update(delta, time);
        fireworks.updateAndRender(delta, time);
    }
    requestAnimationFrame(animate);

    setLoad(46, 'Đang dệt chữ 2027, Hoa Mai & Đèn Trời 3D...');
    await waitForFonts(750);
    scene3d.buildAllFormations();

    setLoad(92, 'Sẵn sàng khai xuân 2027!');

    // Check URL personalization (?to=...&from=...)
    const params = new URLSearchParams(location.search);
    const paramTo = (params.get('to') || '').trim().slice(0, 32);
    const paramFrom = (params.get('from') || '').trim().slice(0, 32);
    if (paramTo) {
        const sub = document.getElementById('brand-sub');
        if (sub) sub.textContent = `Kính chúc ${paramTo}`;
        const fSub = document.getElementById('finale-sub');
        if (fSub) fSub.textContent = `Kính chúc ${paramTo} · An Khang Thịnh Vượng · Vạn Sự Như Ý`;
        const inTo = document.getElementById('input-to');
        if (inTo) inTo.value = paramTo;
    }
    if (paramFrom) {
        const inFrom = document.getElementById('input-from');
        if (inFrom) inFrom.value = paramFrom;
    }

    // ── Sound Button & First-Gesture Audio Unlock ─────────────────────────────
    const btnSound = document.getElementById('btn-sound');
    const syncSoundUI = () => {
        if (!btnSound) return;
        btnSound.classList.toggle('is-active', audio.enabled);
        btnSound.setAttribute('aria-pressed', String(audio.enabled));
        btnSound.setAttribute('title', audio.enabled ? 'Tắt âm thanh (M)' : 'Bật âm thanh (M)');
    };

    const ensureAudioOnGesture = () => {
        if (!audio.enabled && !audio.userMuted) {
            audio.setEnabled(true, false);
            syncSoundUI();
        }
    };

    btnSound?.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.setEnabled(!audio.enabled, true);
        syncSoundUI();
        showToast(audio.enabled ? 'Đã bật âm thanh pháo hoa & nhạc xuân' : 'Đã tắt âm thanh');
    });

    // ── Dual Live Countdown (Solar 01/01/2027 ↔ Lunar Đinh Mùi 06/02/2027) ───
    let cdMode = 'solar';
    let midnightFired = false;
    let finaleRunning = false;
    let countdownLocked = false;
    let finaleTimers = [];
    let kickRafId = null;
    const tabSolar = document.getElementById('tab-solar');
    const tabLunar = document.getElementById('tab-lunar');
    const elD = document.getElementById('cd-days');
    const elH = document.getElementById('cd-hours');
    const elM = document.getElementById('cd-mins');
    const elS = document.getElementById('cd-secs');

    const updateCountdown = () => {
        const target = TARGETS[cdMode].date.getTime();
        const diff = Math.max(0, target - Date.now());
        const totalSec = Math.floor(diff / 1000);
        const days = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        const mins = Math.floor((totalSec % 3600) / 60);
        const secs = totalSec % 60;

        if (elD) elD.textContent = String(days).padStart(2, '0');
        if (elH) elH.textContent = String(hours).padStart(2, '0');
        if (elM) elM.textContent = String(mins).padStart(2, '0');
        if (elS) elS.textContent = String(secs).padStart(2, '0');

        if (diff === 0 && !midnightFired && !finaleRunning) {
            midnightFired = true;
            triggerMidnightArrival();
        }
    };

    tabSolar?.addEventListener('click', () => {
        cdMode = 'solar';
        tabSolar.classList.add('is-active');
        tabSolar.setAttribute('aria-selected', 'true');
        tabLunar?.classList.remove('is-active');
        tabLunar?.setAttribute('aria-selected', 'false');
        updateCountdown();
    });

    tabLunar?.addEventListener('click', () => {
        cdMode = 'lunar';
        tabLunar.classList.add('is-active');
        tabLunar.setAttribute('aria-selected', 'true');
        tabSolar?.classList.remove('is-active');
        tabSolar?.setAttribute('aria-selected', 'false');
        updateCountdown();
    });

    updateCountdown();
    setInterval(updateCountdown, 500);

    // ── 3D Scene Mode Buttons, Blessing Dots & Periodic Auto-Cycle ────────────
    const modeBtns = [...document.querySelectorAll('.dock-btn[data-mode]')];
    const btnAutoCycle = document.getElementById('btn-auto-cycle');
    const blessingBar = document.getElementById('blessing-bar');
    const bDots = [...document.querySelectorAll('.b-dot')];

    let autoCycleEnabled = true;
    let finaleScriptedActive = false;
    let personalSkyName = paramTo || '';
    let autoCycleTimer = null;

    const AUTO_CYCLE_MS = 8500;
    const MANUAL_PAUSE_MS = 12500;
    const FINALE_MODE_CAPTIONS = {
        year: '✦ Rực rỡ chào đón năm mới 2027 ✦',
        blessings: '✦ Chúc một năm mới An Khang · Thịnh Vượng ✦',
        blossom: '✦ Cánh mai vàng khai xuân đại cát ✦',
        lanterns: '✦ Đèn trời Khổng Minh mang ngàn ước nguyện ✦',
    };

    const getAutoSequence = () => (
        personalSkyName
            ? ['year', 'personal', 'blossom', 'blessings', 'lanterns']
            : ['year', 'blossom', 'blessings', 'lanterns']
    );

    const anyModalVisible = () => (
        (lixiModal && !lixiModal.hidden) ||
        (lanternModal && !lanternModal.hidden) ||
        (wishModal && !wishModal.hidden)
    );

    const scheduleAutoCycle = (delayMs = AUTO_CYCLE_MS) => {
        if (autoCycleTimer) {
            clearTimeout(autoCycleTimer);
            autoCycleTimer = null;
        }
        if (!autoCycleEnabled) return;
        autoCycleTimer = setTimeout(() => {
            autoCycleTimer = null;
            if (!autoCycleEnabled) return;
            // Defer cleanly while countdown/kick/scripted finale or any modal is open
            if (countdownLocked || finaleScriptedActive || anyModalVisible()) {
                scheduleAutoCycle(2500);
                return;
            }
            const seq = getAutoSequence();
            const curIdx = seq.indexOf(scene3d.mode);
            const nextMode = seq[(curIdx + 1) % seq.length];

            if (nextMode === 'personal' && personalSkyName) {
                scene3d.showPersonalGreeting(personalSkyName);
                modeBtns.forEach((b) => b.classList.remove('is-active'));
                if (blessingBar) blessingBar.hidden = true;
                if (finaleRunning) setFinaleCaption(`✦ Gửi tặng ${personalSkyName} bầu trời pháo hoa 2027 ✦`);
            } else {
                if (nextMode === 'blessings') {
                    scene3d.blessingIndex = (scene3d.blessingIndex + 1) % 4;
                }
                activateMode(nextMode, { fromAuto: true });
                if (finaleRunning) {
                    setFinaleCaption(FINALE_MODE_CAPTIONS[nextMode] || '✦ Chúc Mừng Năm Mới 2027 ✦');
                }
            }
            scheduleAutoCycle(AUTO_CYCLE_MS);
        }, delayMs);
    };

    const activateMode = (mode, { fromAuto = false } = {}) => {
        scene3d.setMode(mode);
        modeBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.mode === mode));
        if (blessingBar) blessingBar.hidden = finaleRunning || mode !== 'blessings';
        audio.playChime(modeBtns.findIndex((b) => b.dataset.mode === mode) + 2);
        if (!fromAuto) scheduleAutoCycle(MANUAL_PAUSE_MS);
    };

    modeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            ensureAudioOnGesture();
            activateMode(btn.dataset.mode);
        });
    });

    btnAutoCycle?.addEventListener('click', () => {
        ensureAudioOnGesture();
        autoCycleEnabled = !autoCycleEnabled;
        btnAutoCycle.classList.toggle('is-auto-on', autoCycleEnabled);
        btnAutoCycle.setAttribute('aria-pressed', String(autoCycleEnabled));
        if (autoCycleEnabled) {
            scheduleAutoCycle(AUTO_CYCLE_MS);
            showToast('Đã bật tự đổi mô hình 3D định kỳ');
        } else {
            if (autoCycleTimer) { clearTimeout(autoCycleTimer); autoCycleTimer = null; }
            showToast('Đã tạm dừng tự đổi mô hình 3D');
        }
    });

    // Give user extra time whenever they orbit/drag the 3D scene manually
    scene3d.controls.addEventListener('start', () => {
        if (autoCycleEnabled && !countdownLocked && !finaleScriptedActive) {
            scheduleAutoCycle(MANUAL_PAUSE_MS);
        }
    });

    scene3d.onBlessingChange((idx) => {
        bDots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
    });

    bDots.forEach((dot, i) => {
        dot.addEventListener('click', () => {
            ensureAudioOnGesture();
            scene3d.selectBlessing(i);
            scheduleAutoCycle(MANUAL_PAUSE_MS);
        });
    });

    // ── Salvo Barrage Button ──────────────────────────────────────────────────
    document.getElementById('btn-salvo')?.addEventListener('click', () => {
        ensureAudioOnGesture();
        fireworks.launchSalvo(9);
        scene3d.punchFov(5);
        scene3d.spawnShockwave(0xffd27d, 260, 1.0, 0.36, 8);
    });

    // ── 10-Second Giao Thừa Grand Finale Choreography ─────────────────────────
    const finaleHud = document.getElementById('finale-hud');
    const finaleEyebrow = document.getElementById('finale-eyebrow');
    const finaleBanner = document.getElementById('finale-banner');
    const finaleFooter = document.getElementById('finale-footer');
    const finaleCaption = document.getElementById('finale-caption');
    const finaleSoundTip = document.getElementById('btn-finale-sound');

    const setFinaleCaption = (txt) => {
        if (!finaleCaption) return;
        finaleCaption.style.opacity = '0';
        setTimeout(() => {
            if (!finaleRunning) return;
            finaleCaption.textContent = txt;
            finaleCaption.style.opacity = '1';
        }, 220);
    };

    const refreshFinaleSoundTip = () => {
        if (!finaleSoundTip) return;
        finaleSoundTip.hidden = !finaleRunning || !audio.isSuspended();
    };

    // Silently unlock audio on the very first click/tap/keydown anywhere
    const onFirstUnlock = () => {
        audio.unlock();
        syncSoundUI();
        setTimeout(refreshFinaleSoundTip, 60);
    };
    window.addEventListener('pointerdown', onFirstUnlock, { passive: true });
    window.addEventListener('keydown', onFirstUnlock, { passive: true });
    finaleSoundTip?.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.userMuted = false;
        audio.unlock();
        syncSoundUI();
        refreshFinaleSoundTip();
    });

    const clearFinaleTimers = () => {
        finaleTimers.forEach((id) => clearTimeout(id));
        finaleTimers = [];
        if (kickRafId !== null) {
            cancelAnimationFrame(kickRafId);
            kickRafId = null;
        }
        const stage = document.getElementById('kick-stage');
        if (stage) {
            stage.hidden = true;
            stage.classList.remove('is-dissolving');
        }
        document.body.classList.remove('is-kick-shake');
    };

    /**
     * Viral 2026 → '7' leaps & flying-kicks '6' off into orbit → '2027' victory bounce!
     * Frame-synced with live fireworks sparks, impact hit-stop, screen shake & audio SFX.
     */
    function playYearKickSequence(onComplete) {
        const stage = document.getElementById('kick-stage');
        const kd2a = document.getElementById('kd-2a');
        const kd0 = document.getElementById('kd-0');
        const kd2b = document.getElementById('kd-2b');
        const kd6 = document.getElementById('kd-6');
        const kd7 = document.getElementById('kd-7');
        const tag = document.getElementById('kick-tag');

        if (!stage || !kd6 || !kd7) {
            onComplete?.();
            return;
        }

        // Disperse 3D particles into dark swirling gold halo behind the kick showdown
        scene3d.scatterForKick();
        if (finaleEyebrow) finaleEyebrow.textContent = '✦ TẠM BIỆT 2026 · CHÀO ĐÓN 2027 ✦';

        stage.hidden = false;
        stage.classList.remove('is-dissolving');
        kd7.classList.remove('is-crowned');
        if (tag) tag.textContent = 'Tạm biệt 2026...';

        const statics = [kd2a, kd0, kd2b];
        const vw = window.innerWidth;
        const startX7 = Math.min(460, vw * 0.58 + 110);
        const t0 = performance.now();

        let whooshPlayed = false;
        let impactFired = false;
        let dingFired = false;
        let crownFired = false;
        let dissolveFired = false;
        let frameIdx = 0;

        const easeOutBack = (t) => {
            const c1 = 1.70158;
            const c3 = c1 + 1;
            return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        };
        const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
        const easeInCubic = (t) => t * t * t;

        const centerOf = (el) => {
            const r = el.getBoundingClientRect();
            return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
        };

        const tick = (now) => {
            if (!finaleRunning) {
                kickRafId = null;
                return;
            }
            const s = (now - t0) / 1000;
            frameIdx++;

            // ── 1. Entrance of "2026" (0.00s → 0.55s) ────────────────────────
            if (s < 0.55) {
                const u = Math.min(1, s / 0.45);
                const pop = easeOutBack(u);
                const yIn = (1 - easeOutCubic(u)) * 38;
                statics.forEach((el, idx) => {
                    const du = Math.max(0, Math.min(1, (s - idx * 0.04) / 0.4));
                    const dp = easeOutBack(du);
                    if (el) {
                        el.style.opacity = String(Math.min(1, du * 1.8));
                        el.style.transform = `translate3d(0, ${(1 - easeOutCubic(du)) * 34}px, 0) scale(${dp.toFixed(3)})`;
                    }
                });
                kd6.style.opacity = String(Math.min(1, u * 1.8));
                kd6.style.transform = `translate3d(0, ${yIn.toFixed(1)}px, 0) scale(${pop.toFixed(3)})`;
                kd7.style.opacity = '0';
                kd7.style.transform = `translate3d(${startX7}px, 0, 0)`;
            }

            // ── 2. '6' shivers nervously & '7' hops in to wind up (0.55s → 1.28s) ──
            else if (s < 1.28) {
                statics.forEach((el) => {
                    if (el) {
                        el.style.opacity = '1';
                        el.style.transform = 'translate3d(0,0,0) scale(1)';
                    }
                });

                // Cute nervous shiver on '6'
                const shiver = Math.sin(s * 54) * (s > 0.85 ? 4.2 : 1.8);
                const tilt6 = Math.sin(s * 34) * (s > 0.85 ? 5 : 2);
                kd6.style.opacity = '1';
                kd6.style.transform = `translate3d(${shiver.toFixed(1)}px, 0, 0) rotate(${tilt6.toFixed(1)}deg)`;

                // '7' enters with an athletic run-hop and leans back in wind-up!
                if (s < 0.96) {
                    const u = (s - 0.55) / 0.41;
                    const x7 = startX7 * (1 - easeOutCubic(u)) + 115 * easeOutCubic(u);
                    const hopY = -Math.sin(u * Math.PI) * 56;
                    const lean = -14 + u * 28;
                    kd7.style.opacity = String(Math.min(1, u * 3));
                    kd7.style.transform = `translate3d(${x7.toFixed(1)}px, ${hopY.toFixed(1)}px, 0) rotate(${lean.toFixed(1)}deg) scale(1.04, 0.96)`;
                    if (frameIdx % 2 === 0) {
                        const c7 = centerOf(kd7);
                        fireworks.spawnKickTrail(c7.x, c7.y, true);
                    }
                } else {
                    // Coiled wind-up anticipation + blazing flying lunge into '6'!
                    if (!whooshPlayed) {
                        whooshPlayed = true;
                        audio.playKickWhoosh();
                        if (tag) tag.textContent = 'SỐ 7 TỚI ĐÂY!';
                    }
                    const u = (s - 0.96) / 0.32;
                    if (u < 0.38) {
                        // Wind-up lean back + squash
                        const wu = u / 0.38;
                        const x7 = 115 + wu * 28;
                        kd7.style.opacity = '1';
                        kd7.style.transform = `translate3d(${x7.toFixed(1)}px, ${(wu * 8).toFixed(1)}px, 0) rotate(${(14 + wu * 18).toFixed(1)}deg) scale(${(1.12).toFixed(2)}, ${(0.86).toFixed(2)})`;
                    } else {
                        // Blazing flying side-kick lunge straight into '6'!
                        const ku = (u - 0.38) / 0.62;
                        const easeK = easeInCubic(ku);
                        const x7 = 143 * (1 - easeK) + 18 * easeK;
                        const y7 = -Math.sin(ku * Math.PI) * 34;
                        const rot7 = 32 - ku * 58; // snaps to -26deg flying kick angle!
                        kd7.style.opacity = '1';
                        kd7.style.transform = `translate3d(${x7.toFixed(1)}px, ${y7.toFixed(1)}px, 0) rotate(${rot7.toFixed(1)}deg) skewX(${(-ku * 14).toFixed(1)}deg) scale(${(1.18).toFixed(2)}, ${(0.92).toFixed(2)})`;
                        const c7 = centerOf(kd7);
                        fireworks.spawnKickTrail(c7.x, c7.y, true);
                    }
                }
            }

            // ── 3. IMPACT HIT-STOP + SCREEN SHAKE + '6' YEETED INTO ORBIT (1.28s → 2.65s) ──
            else if (s < 2.65) {
                if (!impactFired) {
                    impactFired = true;
                    const c6 = centerOf(kd6);
                    fireworks.spawnKickImpact(c6.x, c6.y);
                    audio.playKickImpact();
                    scene3d.punchFov(9);
                    scene3d.spawnShockwave(0xffd27d, 260, 0.85, 0.55, 4);
                    document.body.classList.remove('is-kick-shake');
                    void document.body.offsetWidth;
                    document.body.classList.add('is-kick-shake');
                    if (tag) tag.textContent = 'ĐÁ VĂNG 2026 · CHÀO 2027!';
                }

                const dtHit = s - 1.28;

                // Sympathy recoil jolt on "2 0 2" from the kick shockwave
                const recoil = dtHit < 0.32 ? -Math.sin((dtHit / 0.32) * Math.PI) * 14 : 0;
                statics.forEach((el, idx) => {
                    if (!el) return;
                    const factor = 0.5 + idx * 0.28;
                    el.style.transform = `translate3d(${(recoil * factor).toFixed(1)}px, 0, 0) rotate(${(recoil * 0.35).toFixed(1)}deg)`;
                });

                // 65ms impact hit-stop squash before '6' launches spinning off-screen!
                if (dtHit < 0.07) {
                    kd6.style.transform = 'translate3d(-12px, -4px, 0) scale(0.62, 1.38) rotate(-18deg)';
                    kd7.style.transform = 'translate3d(14px, -10px, 0) rotate(-26deg) skewX(-14deg) scale(1.22, 0.86)';
                } else {
                    // Parabolic tumbling gravity launch of '6' soaring HIGH UP-LEFT over "202" into orbit!
                    const ft = Math.min(1, (dtHit - 0.07) / 0.96);
                    const flyX = -12 - ft * (vw * 0.56 + 180);
                    const flyY = -520 * ft + 260 * ft * ft;
                    const spin6 = -18 - ft * 880;
                    const sc6 = Math.max(0.08, 1 - ft * 0.92);
                    const op6 = ft > 0.78 ? Math.max(0, 1 - (ft - 0.78) / 0.22) : 1;
                    kd6.style.opacity = op6.toFixed(3);
                    kd6.style.transform = `translate3d(${flyX.toFixed(1)}px, ${flyY.toFixed(1)}px, 0) rotate(${spin6.toFixed(1)}deg) scale(${sc6.toFixed(3)})`;

                    if (ft < 0.88 && frameIdx % 2 === 0) {
                        const c6 = centerOf(kd6);
                        fireworks.spawnKickTrail(c6.x, c6.y, false);
                    }
                    if (ft >= 0.84 && !dingFired) {
                        dingFired = true;
                        const c6 = centerOf(kd6);
                        const dx = Math.max(24, Math.min(vw - 24, c6.x));
                        const dy = Math.max(24, Math.min(window.innerHeight - 24, c6.y));
                        fireworks.spawnStarDing(dx, dy);
                        audio.playStarDing();
                    }

                    // Victorious elastic squash-and-stretch landing of '7' directly into the '6' slot!
                    const lt = Math.min(1, (dtHit - 0.07) / 0.56);
                    const lx = 14 * (1 - easeOutCubic(lt));
                    const ly = -Math.sin(lt * Math.PI) * 26 * (1 - lt * 0.5);
                    const rot7 = -26 * (1 - easeOutBack(lt));
                    const sx7 = lt < 0.55 ? 1 + Math.sin((lt / 0.55) * Math.PI) * 0.22 : 1 - Math.sin(((lt - 0.55) / 0.45) * Math.PI) * 0.08;
                    const sy7 = lt < 0.55 ? 1 - Math.sin((lt / 0.55) * Math.PI) * 0.18 : 1 + Math.sin(((lt - 0.55) / 0.45) * Math.PI) * 0.08;
                    kd7.style.opacity = '1';
                    kd7.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) rotate(${rot7.toFixed(1)}deg) scale(${sx7.toFixed(3)}, ${sy7.toFixed(3)})`;

                    if (lt >= 0.95 && !crownFired) {
                        crownFired = true;
                        kd7.classList.add('is-crowned');
                        const c7 = centerOf(kd7);
                        fireworks.spawnCelebrationBurst(c7.x, c7.y);
                        if (tag) tag.textContent = '✦ CHÀO MỪNG NĂM MỚI 2027 ✦';
                    }
                }
            }

            // ── 4. Seamless Golden Dissolve into 42,000-Particle 3D "2027" Finale! ──
            else {
                if (!dissolveFired) {
                    dissolveFired = true;
                    stage.classList.add('is-dissolving');
                    document.body.classList.remove('is-kick-shake');
                    onComplete?.();
                }
                if (s >= 3.35) {
                    stage.hidden = true;
                    stage.classList.remove('is-dissolving');
                    kickRafId = null;
                    return;
                }
            }

            kickRafId = requestAnimationFrame(tick);
        };

        kickRafId = requestAnimationFrame(tick);
    }

    function triggerMidnightArrival() {
        countdownLocked = false;
        finaleScriptedActive = true;
        if (finaleEyebrow) finaleEyebrow.textContent = '✦ 00:00:00 · GIAO THỪA 2027 ✦';
        if (finaleHud) finaleHud.hidden = false;
        if (finaleBanner) finaleBanner.hidden = false;
        if (finaleFooter) finaleFooter.hidden = true; // Reveals smoothly 2s after the midnight explosion
        refreshFinaleSoundTip();

        // Act A (0s): Temple gong + golden cross-flare + 2027 supernova + mirrored curtain + golden rain + lanterns
        audio.playMidnightGong();
        scene3d.triggerGrandFinaleExplosion();
        fireworks.setShowLanternTags(true);
        fireworks.setFinaleMode(true);

        // Reveal the glowing "Nhận Lời Chúc 2027" CTA right as the explosion blossoms
        finaleTimers.push(setTimeout(() => {
            if (!finaleRunning) return;
            if (finaleFooter) finaleFooter.hidden = false;
            setFinaleCaption('✦ Bấm nút bên dưới để nhận lời chúc riêng dành cho bạn ✦');
        }, 2000));

        // Act B (6s): Sculpted 3D Golden Hoa Mai blossom blooms in center stage + symmetric barrage
        finaleTimers.push(setTimeout(() => {
            if (!finaleRunning) return;
            if (scene3d.mode !== 'personal') scene3d.setMode('blossom', false);
            fireworks.launchSymmetryCurtain();
            fireworks.launchGoldenRain(48);
            setFinaleCaption('✦ Cánh mai vàng khai xuân đại cát ✦');
        }, 6000));

        // Act C (11.5s): Crisp stacked 3D Vietnamese blessing ("AN KHANG THỊNH VƯỢNG") + grand salvo
        finaleTimers.push(setTimeout(() => {
            if (!finaleRunning) return;
            if (scene3d.mode !== 'personal') {
                scene3d.blessingIndex = 2;
                scene3d.setMode('blessings', false);
            }
            fireworks.launchSalvo(9);
            setFinaleCaption('✦ Kính chúc một năm mới rực rỡ & bình an ✦');
        }, 11500));

        // Act D (16.5s): Return to blazing 2027 (or keep personalized name if active) + hand over to continuous periodic 3D morphs
        finaleTimers.push(setTimeout(() => {
            if (!finaleRunning) return;
            finaleScriptedActive = false;
            if (scene3d.mode !== 'personal') scene3d.setMode('year', false);
            fireworks.launchLanternWave(4);
            fireworks.launchGoldenRain(45);
            fireworks.setFinaleMode(false);
            fireworks.autoEnabled = true;
            setFinaleCaption('✦ Chạm bầu trời để bắn pháo hoa · Mô hình 3D tự chuyển định kỳ ✦');
            scheduleAutoCycle(AUTO_CYCLE_MS);
        }, 16500));
    }

    const startTenSecondFinale = () => {
        if (finaleRunning) return;
        ensureAudioOnGesture();
        closeAllModals();
        clearFinaleTimers();

        finaleRunning = true;
        countdownLocked = true;
        finaleScriptedActive = true;
        document.body.classList.add('is-countdown-live');
        if (blessingBar) blessingBar.hidden = true;
        if (finaleHud) finaleHud.hidden = false;
        if (finaleBanner) finaleBanner.hidden = true;
        if (finaleFooter) finaleFooter.hidden = true;
        if (finaleEyebrow) finaleEyebrow.textContent = '✦ ĐẾM NGƯỢC GIAO THỪA 2027 ✦';
        refreshFinaleSoundTip();

        fireworks.autoEnabled = false;
        fireworks.setShowLanternTags(false);

        for (let step = 0; step < 10; step++) {
            const num = 10 - step;
            finaleTimers.push(setTimeout(() => {
                scene3d.showCountdownDigit(num);
                audio.playCountdownTick(num);
                // Rising anticipation rockets on odd/final seconds
                if (num <= 3 || num % 2 === 0) {
                    const x = window.innerWidth * (num % 2 === 0 ? 0.22 : 0.78);
                    fireworks.launchTo(x, window.innerHeight * 0.28, num <= 3 ? 'ring' : 'peony');
                }
            }, step * 1000));
        }

        finaleTimers.push(setTimeout(() => {
            playYearKickSequence(() => {
                if (finaleRunning) triggerMidnightArrival();
            });
        }, 10000));
    };

    const endFinaleView = () => {
        clearFinaleTimers();
        finaleRunning = false;
        countdownLocked = false;
        finaleScriptedActive = false;
        document.body.classList.remove('is-countdown-live');
        if (finaleHud) finaleHud.hidden = true;
        if (finaleBanner) finaleBanner.hidden = true;
        if (finaleFooter) finaleFooter.hidden = true;
        if (finaleSoundTip) finaleSoundTip.hidden = true;
        fireworks.setFinaleMode(false);
        fireworks.autoEnabled = true;
        fireworks.setShowLanternTags(true);
        activateMode('year', { fromAuto: true });
        scheduleAutoCycle(AUTO_CYCLE_MS);
    };

    document.getElementById('btn-finale')?.addEventListener('click', startTenSecondFinale);
    document.getElementById('btn-finale-done')?.addEventListener('click', endFinaleView);
    document.getElementById('btn-finale-lixi')?.addEventListener('click', () => {
        endFinaleView();
        openLixiModal();
    });
    document.getElementById('btn-finale-lantern')?.addEventListener('click', () => {
        endFinaleView();
        openLanternModal();
    });
    document.getElementById('btn-finale-salvo')?.addEventListener('click', () => {
        ensureAudioOnGesture();
        fireworks.launchSymmetryCurtain();
        fireworks.launchGoldenRain(36);
        scene3d.punchFov(5);
    });

    // ── Sky Click / Tap-to-Firework & Lantern Inspect (clean drag guard) ─────
    const glCanvas = document.getElementById('webgl-canvas');
    let downPt = null;

    glCanvas?.addEventListener('pointerdown', (e) => {
        downPt = { x: e.clientX, y: e.clientY, t: performance.now() };
    }, { passive: true });

    window.addEventListener('pointermove', (e) => {
        fireworks.setPointer(e.clientX, e.clientY);
        if (glCanvas) {
            glCanvas.style.cursor = fireworks.isHoveringLantern(e.clientX, e.clientY) ? 'pointer' : 'grab';
        }
        if (e.shiftKey && e.buttons === 1) {
            fireworks.spawnSparkler(e.clientX, e.clientY);
        }
    }, { passive: true });

    glCanvas?.addEventListener('pointerup', (e) => {
        if (!downPt) return;
        const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
        const elapsed = performance.now() - downPt.t;
        downPt = null;
        if (dist > 9 || elapsed > 420) return;

        ensureAudioOnGesture();
        // Tap a featured lantern (or its pill tag) to open its full detailed wish card!
        const hitLantern = fireworks.hitTestLantern(e.clientX, e.clientY);
        if (hitLantern && hitLantern.detail) {
            fireworks.spawnCelebrationBurst(hitLantern.x, hitLantern.y);
            audio.playLixiOpen();
            openLanternDetailCard(hitLantern.detail);
        } else {
            fireworks.launchTo(e.clientX, e.clientY);
        }
    });

    // ── Modal 1: Rút Bao Lì Xì & In Thiệp PNG ────────────────────────────────
    const lixiModal = document.getElementById('lixi-modal');
    const envGrid = document.getElementById('envelope-grid');
    const fortuneBox = document.getElementById('fortune-box');
    const lixiDesc = document.getElementById('lixi-desc');
    let currentFortune = null;

    const buildEnvelopes = () => {
        if (!envGrid) return;
        envGrid.innerHTML = '';
        ENVELOPES.forEach((env) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lixi-env';
            btn.innerHTML = `
                <span class="env-seal">${env.han}</span>
                <span class="env-label">${env.label}</span>
                <span class="env-sub">${env.sub}</span>
            `;
            btn.addEventListener('click', (e) => {
                ensureAudioOnGesture();
                const rect = btn.getBoundingClientRect();
                fireworks.spawnCelebrationBurst(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
                audio.playLixiOpen();
                showDrawnFortune(drawRandomFortune(currentFortune?.title || ''));
            });
            envGrid.appendChild(btn);
        });
    };

    const showDrawnFortune = (f) => {
        currentFortune = f;
        if (envGrid) envGrid.hidden = true;
        if (lixiDesc) lixiDesc.hidden = true;
        if (fortuneBox) fortuneBox.hidden = false;

        const rEl = document.getElementById('fortune-rank');
        const tEl = document.getElementById('fortune-title');
        const pEl = document.getElementById('fortune-poem');
        const aEl = document.getElementById('fortune-advice');
        const nEl = document.getElementById('fortune-num');
        const cEl = document.getElementById('fortune-color');

        if (rEl) rEl.textContent = f.rank;
        if (tEl) tEl.textContent = f.title;
        if (pEl) pEl.innerHTML = f.poem.map((l) => `<div>${l}</div>`).join('');
        if (aEl) aEl.textContent = f.advice;
        if (nEl) nEl.textContent = `Số may mắn: ${f.luckyNum}`;
        if (cEl) cEl.textContent = `Sắc xuân: ${f.luckyColor}`;
    };

    const resetLixiView = () => {
        if (envGrid) envGrid.hidden = false;
        if (lixiDesc) lixiDesc.hidden = false;
        if (fortuneBox) fortuneBox.hidden = true;
    };

    const openLixiModal = () => {
        ensureAudioOnGesture();
        resetLixiView();
        if (lixiModal) lixiModal.hidden = false;
        scene3d.controls.enabled = false;
    };

    const closeAllModals = () => {
        if (lixiModal) lixiModal.hidden = true;
        if (lanternModal) lanternModal.hidden = true;
        if (wishModal) wishModal.hidden = true;
        scene3d.controls.enabled = true;
    };

    buildEnvelopes();
    document.getElementById('btn-open-lixi')?.addEventListener('click', openLixiModal);
    document.getElementById('lixi-close')?.addEventListener('click', closeAllModals);
    document.getElementById('btn-redraw-lixi')?.addEventListener('click', resetLixiView);
    lixiModal?.addEventListener('click', (e) => { if (e.target === lixiModal) closeAllModals(); });

    document.getElementById('btn-download-card')?.addEventListener('click', () => {
        if (!currentFortune) return;
        const to = document.getElementById('input-to')?.value || '';
        const from = document.getElementById('input-from')?.value || '';
        const canvas = renderGreetingCardCanvas({ fortune: currentFortune, recipient: to, sender: from });
        const link = document.createElement('a');
        link.download = 'thiep-chuc-tet-2027.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
        showToast('Đã tải thiệp Chúc Tết 2027 (PNG)!');
    });

    document.getElementById('btn-copy-link')?.addEventListener('click', async () => {
        const to = (document.getElementById('input-to')?.value || '').trim();
        const from = (document.getElementById('input-from')?.value || '').trim();
        const url = new URL(location.href);
        url.search = '';
        if (to) url.searchParams.set('to', to);
        if (from) url.searchParams.set('from', from);
        try {
            await navigator.clipboard.writeText(url.toString());
            showToast('Đã sao chép link thiệp chúc Tết!');
        } catch {
            showToast('Link đã sẵn sàng trên thanh địa chỉ!');
        }
    });

    // ── Modal 2: Thả Đèn Trời Ước Nguyện ─────────────────────────────────────
    const lanternModal = document.getElementById('lantern-modal');
    const wishInput = document.getElementById('input-wish');
    const themeBtns = [...document.querySelectorAll('.theme-pick')];
    let selectedLanternTheme = 'gold';

    themeBtns.forEach((b) => {
        b.addEventListener('click', () => {
            selectedLanternTheme = b.dataset.ltheme || 'gold';
            themeBtns.forEach((o) => o.classList.toggle('is-active', o === b));
        });
    });

    const openLanternModal = () => {
        ensureAudioOnGesture();
        if (lanternModal) lanternModal.hidden = false;
        scene3d.controls.enabled = false;
        setTimeout(() => wishInput?.focus(), 80);
    };

    document.getElementById('btn-open-lantern')?.addEventListener('click', openLanternModal);
    document.getElementById('lantern-close')?.addEventListener('click', closeAllModals);
    lanternModal?.addEventListener('click', (e) => { if (e.target === lanternModal) closeAllModals(); });

    const submitWishLantern = () => {
        const txt = (wishInput?.value || '').trim();
        if (!txt) {
            showToast('Hãy viết một điều ước trước khi thả đèn nhé!');
            wishInput?.focus();
            return;
        }
        ensureAudioOnGesture();
        fireworks.releaseWishLantern(txt, selectedLanternTheme);
        if (wishInput) wishInput.value = '';
        closeAllModals();
        showToast('Đèn trời ước nguyện của bạn đang bay lên!');
    };

    document.getElementById('btn-release-lantern')?.addEventListener('click', submitWishLantern);
    wishInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') submitWishLantern();
    });

    // ── Modal 3: Nhận Lời Chúc Cá Nhân Hóa (Nhập tên → Random lời chúc) ──────
    const wishModal = document.getElementById('wish-modal');
    const wishHeading = document.getElementById('wish-heading');
    const wishStepInput = document.getElementById('wish-step-input');
    const wishStepResult = document.getElementById('wish-step-result');
    const wishNameInput = document.getElementById('wish-name-input');
    const wishNameErr = document.getElementById('wish-name-err');
    const wishTagEl = document.getElementById('wish-tag');
    const wishGreetingEl = document.getElementById('wish-greeting');
    const wishBodyEl = document.getElementById('wish-body');
    const wishCoupletEl = document.getElementById('wish-couplet');
    const btnWishSky = document.getElementById('btn-wish-sky');
    const btnWishReroll = document.getElementById('btn-wish-reroll');
    const btnWishRename = document.getElementById('btn-wish-rename');
    let currentPersonalWish = null;

    if (paramTo && wishNameInput) wishNameInput.value = paramTo;

    const escapeHtml = (s) => String(s)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');

    const renderWishResult = (wish, { fromLantern = false } = {}) => {
        currentPersonalWish = wish;
        const isPersonal = wish.isPersonal !== false;
        if (wishHeading) {
            wishHeading.textContent = fromLantern ? 'Lời Chúc Từ Đèn Trời 2027' : 'Nhận Lời Chúc Riêng Của Bạn';
        }
        if (wishStepInput) wishStepInput.hidden = true;
        if (wishStepResult) {
            wishStepResult.hidden = false;
            wishStepResult.style.animation = 'none';
            void wishStepResult.offsetWidth;
            wishStepResult.style.animation = '';
        }
        if (wishTagEl) wishTagEl.textContent = wish.tag;
        if (wishGreetingEl) wishGreetingEl.textContent = wish.greeting;
        if (wishBodyEl) {
            const safeBody = escapeHtml(wish.body);
            const safeName = escapeHtml(wish.name || '');
            wishBodyEl.innerHTML = (isPersonal && safeName)
                ? safeBody.split(safeName).join(`<span class="wish-name-hl">${safeName}</span>`)
                : safeBody;
        }
        if (wishCoupletEl) wishCoupletEl.textContent = wish.couplet;

        // Adapt modal actions cleanly for personal wish vs floating sky lantern wish
        if (btnWishSky) btnWishSky.hidden = !isPersonal;
        if (btnWishReroll) btnWishReroll.hidden = !isPersonal;
        if (btnWishRename) {
            btnWishRename.textContent = isPersonal ? 'Đổi tên' : 'Nhận chúc mang tên bạn ✦';
            btnWishRename.classList.toggle('pill-btn--gold', !isPersonal);
        }

        if (isPersonal && wish.name) {
            personalSkyName = wish.name;
            const fSub = document.getElementById('finale-sub');
            if (fSub) fSub.textContent = `Kính chúc ${wish.name} · An Khang Thịnh Vượng · Vạn Sự Như Ý`;
            const bSub = document.getElementById('brand-sub');
            if (bSub) bSub.textContent = `Kính chúc ${wish.name}`;
        }
    };

    const openLanternDetailCard = (detail) => {
        ensureAudioOnGesture();
        closeAllModals();
        renderWishResult(detail, { fromLantern: true });
        if (wishModal) wishModal.hidden = false;
        scene3d.controls.enabled = false;
    };

    const openWishModal = (forceInputStep = true) => {
        ensureAudioOnGesture();
        closeAllModals();
        if (wishHeading) wishHeading.textContent = 'Nhận Lời Chúc Riêng Của Bạn';
        if (wishNameErr) wishNameErr.hidden = true;
        if (forceInputStep || !currentPersonalWish) {
            if (wishStepInput) wishStepInput.hidden = false;
            if (wishStepResult) wishStepResult.hidden = true;
        }
        if (wishModal) wishModal.hidden = false;
        scene3d.controls.enabled = false;
        if (forceInputStep) setTimeout(() => wishNameInput?.focus(), 80);
    };

    const confirmPersonalWish = () => {
        const rawName = (wishNameInput?.value || '').trim();
        if (!rawName) {
            if (wishNameErr) wishNameErr.hidden = false;
            wishNameInput?.classList.remove('is-shake');
            void wishNameInput?.offsetWidth;
            wishNameInput?.classList.add('is-shake');
            wishNameInput?.focus();
            return;
        }
        if (wishNameErr) wishNameErr.hidden = true;
        ensureAudioOnGesture();
        const wish = drawPersonalWish(rawName, currentPersonalWish?.rawGreeting || '');
        renderWishResult(wish);

        // Celebratory fireworks + golden rain + sparkling guzheng chime!
        audio.playLixiOpen();
        fireworks.launchSymmetryCurtain();
        fireworks.launchGoldenRain(54);
        scene3d.spawnShockwave(0xffd27d, 300, 1.2, 0.48, 6);
    };

    document.getElementById('btn-receive-wish')?.addEventListener('click', () => openWishModal(true));
    document.getElementById('btn-open-wish')?.addEventListener('click', () => openWishModal(true));
    document.getElementById('wish-close')?.addEventListener('click', closeAllModals);
    wishModal?.addEventListener('click', (e) => { if (e.target === wishModal) closeAllModals(); });

    document.getElementById('btn-confirm-wish')?.addEventListener('click', confirmPersonalWish);
    wishNameInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') confirmPersonalWish();
    });
    wishNameInput?.addEventListener('input', () => {
        if (wishNameErr) wishNameErr.hidden = true;
    });

    document.getElementById('btn-wish-reroll')?.addEventListener('click', () => {
        if (!currentPersonalWish) return;
        ensureAudioOnGesture();
        const nextWish = drawPersonalWish(currentPersonalWish.name, currentPersonalWish.rawGreeting);
        renderWishResult(nextWish);
        audio.playLixiOpen();
        fireworks.launchGoldenRain(32);
    });

    document.getElementById('btn-wish-rename')?.addEventListener('click', () => {
        if (wishHeading) wishHeading.textContent = 'Nhận Lời Chúc Riêng Của Bạn';
        if (wishStepInput) wishStepInput.hidden = false;
        if (wishStepResult) wishStepResult.hidden = true;
        setTimeout(() => {
            wishNameInput?.focus();
            wishNameInput?.select();
        }, 60);
    });

    document.getElementById('btn-wish-download')?.addEventListener('click', () => {
        if (!currentPersonalWish) return;
        const canvas = renderPersonalWishCardCanvas(currentPersonalWish);
        const slug = currentPersonalWish.name
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/gi, 'd')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'ban';
        const link = document.createElement('a');
        link.download = `loi-chuc-2027-${slug}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        showToast(`Đã tải thiệp chúc riêng cho ${currentPersonalWish.name}!`);
    });

    document.getElementById('btn-wish-sky')?.addEventListener('click', () => {
        if (!currentPersonalWish) return;
        const n = currentPersonalWish.name;
        personalSkyName = n;
        const detailCopy = { ...currentPersonalWish, isPersonal: true };
        closeAllModals();
        scene3d.showPersonalGreeting(n);
        fireworks.setShowLanternTags(true);
        fireworks.releaseWishLantern(`Chúc ${n} · 2027`, 'gold', detailCopy);
        fireworks.launchSymmetryCurtain();
        fireworks.launchGoldenRain(48);
        setFinaleCaption(`✦ Gửi tặng ${n} bầu trời pháo hoa 2027 ✦`);
        showToast(`Đã thắp sáng tên ${n} và thả đèn mang lời chúc!`);
        scheduleAutoCycle(MANUAL_PAUSE_MS);
    });

    // ── Keyboard Shortcuts ────────────────────────────────────────────────────
    window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.key === 'Escape') {
            const anyModalOpen =
                (lixiModal && !lixiModal.hidden) ||
                (lanternModal && !lanternModal.hidden) ||
                (wishModal && !wishModal.hidden);
            if (anyModalOpen) closeAllModals();
            else if (finaleRunning && !countdownLocked) endFinaleView();
        } else if (e.key === 'm' || e.key === 'M') {
            audio.setEnabled(!audio.enabled, true);
            syncSoundUI();
        } else if (e.key === ' ') {
            e.preventDefault();
            ensureAudioOnGesture();
            fireworks.launchSalvo(7);
        }
    });

    // ── Reveal Live Scene & Auto-Start 10s Giao Thừa + Sound ────────────────
    setLoad(100, 'Sẵn sàng đếm ngược Giao Thừa 2027!');
    setTimeout(() => {
        loadScreen?.classList.add('is-leaving');
        setTimeout(() => {
            if (loadScreen) {
                loadScreen.style.display = 'none';
                loadScreen.setAttribute('aria-hidden', 'true');
            }
        }, 850);

        // Attempt immediate audio start + launch straight into 10s Giao Thừa experience
        audio.setEnabled(true, false);
        syncSoundUI();
        startTenSecondFinale();
        setTimeout(refreshFinaleSoundTip, 180);
    }, 320);
}

main().catch((err) => {
    console.error('Fatal error in New Year 2027 app:', err);
    const loadText = document.getElementById('loading-text');
    if (loadText) loadText.textContent = 'Có lỗi xảy ra. Vui lòng tải lại trang.';
});
