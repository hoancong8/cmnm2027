/**
 * app.js — Orchestrator for Chúc Mừng Năm Mới 2027 · Xuân Đinh Mùi
 * Coordinates the 3D 42k-particle engine, 6-type physics fireworks + wish lanterns,
 * dual solar/lunar live countdown, 10-second Giao Thừa Grand Finale choreography,
 * Lì Xì fortune draw + PNG postcard download, and Web Audio soundscape.
 */

import { NewYearScene3D } from './scene3d.js';
import { FireworksOverlay } from './fireworks.js';
import { FestiveAudio } from './audio.js';
import { ENVELOPES, drawRandomFortune, renderGreetingCardCanvas } from './fortunes.js';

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
    let finaleTimers = [];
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

    // ── 3D Scene Mode Buttons & Blessing Dots ─────────────────────────────────
    const modeBtns = [...document.querySelectorAll('.dock-btn[data-mode]')];
    const blessingBar = document.getElementById('blessing-bar');
    const bDots = [...document.querySelectorAll('.b-dot')];

    const activateMode = (mode) => {
        scene3d.setMode(mode);
        modeBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.mode === mode));
        if (blessingBar) blessingBar.hidden = mode !== 'blessings';
        audio.playChime(modeBtns.findIndex((b) => b.dataset.mode === mode) + 2);
    };

    modeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            ensureAudioOnGesture();
            activateMode(btn.dataset.mode);
        });
    });

    scene3d.onBlessingChange((idx) => {
        bDots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
    });

    bDots.forEach((dot, i) => {
        dot.addEventListener('click', () => {
            ensureAudioOnGesture();
            scene3d.selectBlessing(i);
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
    const finaleSkipBtn = document.getElementById('btn-finale-skip');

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
    };

    function triggerMidnightArrival() {
        if (finaleEyebrow) finaleEyebrow.textContent = '✦ 00:00:00 · GIAO THỪA 2027 ✦';
        if (finaleHud) finaleHud.hidden = false;
        if (finaleBanner) finaleBanner.hidden = false;
        if (finaleFooter) finaleFooter.hidden = false;
        if (finaleSkipBtn) finaleSkipBtn.hidden = true;
        refreshFinaleSoundTip();

        // Act A (0s): Temple gong + golden cross-flare + 2027 supernova + mirrored curtain + golden rain + 5 rising lanterns
        setFinaleCaption('✦ Khoảnh khắc vàng chào đón năm mới 2027 ✦');
        audio.playMidnightGong();
        scene3d.triggerGrandFinaleExplosion();
        fireworks.setFinaleMode(true);

        // Act B (5.5s): Sculpted 3D Golden Hoa Mai blossom blooms in center stage + symmetric barrage
        finaleTimers.push(setTimeout(() => {
            if (!finaleRunning) return;
            scene3d.setMode('blossom', false);
            fireworks.launchSymmetryCurtain();
            fireworks.launchGoldenRain(48);
            setFinaleCaption('✦ Cánh mai vàng khai xuân đại cát ✦');
        }, 5500));

        // Act C (10.5s): Crisp stacked 3D Vietnamese blessing ("AN KHANG THỊNH VƯỢNG") + grand salvo
        finaleTimers.push(setTimeout(() => {
            if (!finaleRunning) return;
            scene3d.blessingIndex = 2;
            scene3d.setMode('blessings', false);
            fireworks.launchSalvo(9);
            setFinaleCaption('✦ Kính chúc một năm mới rực rỡ & bình an ✦');
        }, 10500));

        // Act D (15.5s): Return to blazing 2027 + lantern wave, settle into gentle ongoing fireworks
        finaleTimers.push(setTimeout(() => {
            if (!finaleRunning) return;
            scene3d.setMode('year', false);
            fireworks.launchLanternWave(4);
            fireworks.launchGoldenRain(45);
            fireworks.setFinaleMode(false);
            fireworks.autoEnabled = true;
            setFinaleCaption('✦ Chạm bầu trời để tiếp tục bắn pháo hoa · Chúc mừng 2027 ✦');
        }, 15500));
    }

    const startTenSecondFinale = () => {
        if (finaleRunning) return;
        ensureAudioOnGesture();
        closeAllModals();
        clearFinaleTimers();

        finaleRunning = true;
        document.body.classList.add('is-countdown-live');
        if (blessingBar) blessingBar.hidden = true;
        if (finaleHud) finaleHud.hidden = false;
        if (finaleBanner) finaleBanner.hidden = true;
        if (finaleFooter) finaleFooter.hidden = true;
        if (finaleSkipBtn) finaleSkipBtn.hidden = false;
        if (finaleEyebrow) finaleEyebrow.textContent = '✦ ĐẾM NGƯỢC GIAO THỪA 2027 ✦';
        refreshFinaleSoundTip();

        fireworks.autoEnabled = false;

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
            triggerMidnightArrival();
        }, 10000));
    };

    const endFinaleView = () => {
        clearFinaleTimers();
        finaleRunning = false;
        document.body.classList.remove('is-countdown-live');
        if (finaleHud) finaleHud.hidden = true;
        if (finaleBanner) finaleBanner.hidden = true;
        if (finaleFooter) finaleFooter.hidden = true;
        if (finaleSoundTip) finaleSoundTip.hidden = true;
        fireworks.setFinaleMode(false);
        fireworks.autoEnabled = true;
        activateMode('year');
    };

    document.getElementById('btn-finale')?.addEventListener('click', startTenSecondFinale);
    document.getElementById('btn-finale-done')?.addEventListener('click', endFinaleView);
    finaleSkipBtn?.addEventListener('click', endFinaleView);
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
        // Tap a floating lantern first to read its wish; otherwise shoot a firework there!
        if (!fireworks.hitTestLantern(e.clientX, e.clientY)) {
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

    // ── Keyboard Shortcuts ────────────────────────────────────────────────────
    window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.key === 'Escape') {
            if (finaleRunning) endFinaleView();
            else closeAllModals();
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
