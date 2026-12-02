export const FIGHTERS = {
    thor: {name: 'Thor', maxHealth: 100, maxStamina: 100, maxEnergy: 100, walkSpeed: 3.2, dashSpeed: 9.5, jumpVelocity: -11, gravity: 0.55, color: 0x2f6bd6},
    doom: {name: 'Doctor Doom', maxHealth: 100, maxStamina: 100, maxEnergy: 100, walkSpeed: 2.4, dashSpeed: 7.5, jumpVelocity: -10, gravity: 0.55, color: 0x2f7d3a}
};

export const MOVES = {
    lightPunch:  {damage: 8,  reach: 150, active: 150, windup: 400, hitstun: 200, recoilMs: 180, cooldown: 300, blockMultiplier: 0.2, label: '轻拳'},
    heavyPunch:  {damage: 16, reach: 170, active: 200, windup: 600, hitstun: 400, recoilMs: 260, cooldown: 600, blockMultiplier: 0.2, label: '重拳'},
    kick:        {damage: 12, reach: 185, active: 250, windup: 450, hitstun: 300, recoilMs: 220, cooldown: 450, blockMultiplier: 0.2, label: '腿击'},
    hammerThrow: {damage: 24, reach: 9999, active: 300, windup: 800, hitstun: 500, recoilMs: 340, cooldown: 800, blockMultiplier: 0.35, label: '雷神之锤投掷', projectile: true},
    lightning:   {damage: 36, reach: 260, active: 250, windup: 1000, hitstun: 700, recoilMs: 420, cooldown: 1200, blockMultiplier: 0.5, label: '闪电攻击'}
};

export const AI = {
    decisionInterval: 480, approachRange: 420, attackRange: 200, retreatHealthGap: 25,
    guardChanceBase: 0.3,
    counterChance: 0.35, aggressionMax: 0.6, aggressionMin: 0.35
};

export const STAMINA = {
    max: 100, blockHitCost: 15, regenPerMs: 0.025, guardBreakStunMs: 600
};

export const ENERGY = {
    max: 100, gainHit: 10, gainReceived: 5
};

export const ROUND = {
    timerSeconds: 99, introFlashMs: 700, koBannerMs: 2200
};

export const PALETTE = {
    mkRed: 0xc0161b, mkGold: 0xf5c542, mkBlack: 0x0a0a0a,
    hpBack: 0x2a2a2a, hpFill: 0x39d353, hpFillLow: 0xe0483a,
    cockpit: 0x1a2233, space: 0x04040e,
    starship: 0xc9d2dc, starshipDark: 0x8a97a6, flame: 0xffb347
};
