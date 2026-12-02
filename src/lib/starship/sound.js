// Procedural sound effects via Web Audio API -- no external audio assets,
// so nothing can be missing at runtime.
const Ctx = (typeof window !== 'undefined' && window.AudioContext) ?
    window.AudioContext : (typeof window !== 'undefined' && window.webkitAudioContext);
let audioCtx = null;
const ensureCtx = () => {
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    return audioCtx;
};

const playTone = (freq, type = 'sine', duration = 0.1, volume = 0.12, when = 0) => {
    const ctx = ensureCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
};

export const sfx = {
    launch: () => {
        const ctx = ensureCtx();
        if (!ctx) return;
        const t = ctx.currentTime;
        for (let i = 0; i < 4; i++) {
            playTone(60 + i * 40, 'sawtooth', 0.5, 0.1, i * 0.06);
        }
        playTone(220, 'sawtooth', 1.2, 0.15, 0);
    },
    punch: () => playTone(110, 'square', 0.07, 0.18),
    heavy: () => playTone(70, 'square', 0.12, 0.22),
    kick: () => playTone(90, 'square', 0.09, 0.18),
    hammer: () => playTone(55, 'sawtooth', 0.25, 0.25),
    lightning: () => playTone(880, 'square', 0.15, 0.2),
    block: () => playTone(440, 'sine', 0.06, 0.1),
    hit: () => playTone(130, 'sawtooth', 0.1, 0.25),
    ko: () => {
        playTone(150, 'sawtooth', 0.6, 0.25);
        playTone(110, 'sawtooth', 0.6, 0.25, 0.5);
    },
    fight: () => {
        playTone(440, 'square', 0.12, 0.2);
        playTone(554, 'square', 0.12, 0.2, 0.12);
        playTone(659, 'square', 0.3, 0.25, 0.24);
    },
    win: () => {
        playTone(523, 'square', 0.15, 0.2);
        playTone(659, 'square', 0.15, 0.2, 0.15);
        playTone(784, 'square', 0.3, 0.25, 0.3);
    },
    menu: () => playTone(800, 'sine', 0.05, 0.08)
};
