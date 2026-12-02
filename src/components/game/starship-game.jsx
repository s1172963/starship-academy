import React, {useEffect, useRef} from 'react';
import Phaser from 'phaser';
import {gameBridge} from '../../lib/starship/bridge';
import {FIGHTERS, MOVES, AI, ROUND, PALETTE, STAMINA, ENERGY} from '../../lib/starship/config';
import {sfx} from '../../lib/starship/sound';

// Cache-busting token so replaced images in assets/ are always re-fetched (no stale browser cache).
const ASSET_V = '?v=' + Date.now();

export default function StarshipGame () {
    const root = useRef(null);
    useEffect(() => {
        if (!root.current) return undefined;
        const game = new Phaser.Game({
            type: Phaser.AUTO,
            parent: root.current,
            width: 960,
            height: 640,
            backgroundColor: '#04040e',
            scale: {mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH},
            render: {pixelArt: false},
            scene: [IntroScene, FightScene]
        });

        const onRestart = () => {
            try {
                if (game.scene.isActive('Fight')) game.scene.stop('Fight');
                game.scene.start('Intro');
            } catch (e) { /* scene may not be ready yet */ }
        };
        gameBridge.on('restart', onRestart);

        return () => {
            gameBridge.off('restart', onRestart);
            game.destroy(true);
        };
    }, []);
    return (
        <div
            className="starship-game"
            ref={root}
            style={{position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: '#04040e', display: 'block', overflow: 'hidden'}}
        />
    );
}

/* ------------------------------------------------------------------ */
/*  Intro: 真实星舰试飞 -> 舱内破窗 -> 白闪转场                      */
/* ------------------------------------------------------------------ */

class IntroScene extends Phaser.Scene {
    constructor () {
        super('Intro');
    }
    preload () {
        // Optional drop-in assets (see assets/README.txt). Missing files fall back to vector art.
        this.load.on('loaderror', () => { /* swallow missing optional assets */ });
        this.load.image('introArt', 'assets/intro.png' + ASSET_V);
    }
    create () {
        const {width, height} = this.scale;
        this.cameras.main.setBackgroundColor('#020208');

        this.hasIntroArt = this.textures.exists('introArt');
        this.introKey = 'introArt';
        if (this.hasIntroArt) {
            const img = this.add.image(width / 2, height / 2, this.introKey).setDepth(4);
            const sc = Math.max(width / img.width, height / img.height);
            img.setScale(sc);
            this.introImage = img;
        }

        // 星空背景。
        this.stars = [];
        for (let i = 0; i < 150; i++) {
            const s = this.add.circle(
                Phaser.Math.Between(0, width), Phaser.Math.Between(0, height),
                Phaser.Math.FloatBetween(0.5, 2.5), PALETTE.mkGold, 0.7
            );
            s.setDepth(0);
            s.speed = Phaser.Math.FloatBetween(0.3, 1.5);
            this.stars.push(s);
        }

        // 星舰（更精细的不锈钢船体 + 鳍翼 + 尾焰）。
        this.ship = this.add.container(width / 2, height + 200).setDepth(10);
        const hull = this.add.graphics();
        hull.fillStyle(0xd8e0e6, 1);
        hull.lineStyle(3, 0x8a97a6, 1);
        hull.fillRoundedRect(-64, -34, 128, 68, 10);
        hull.strokeRoundedRect(-64, -34, 128, 68, 10);
        // 环带。
        hull.fillStyle(0xffffff, 0.9);
        hull.fillRect(-48, -10, 96, 20);
        // 鳍翼。
        hull.fillStyle(0xb8c4cc, 1);
        hull.fillTriangle(40, 0, 86, 46, 40, 90);
        hull.fillTriangle(-40, 0, -86, 46, -40, 90);
        // 顶部天线。
        hull.fillStyle(0x9aa7b2, 1);
        hull.fillRect(-3, -52, 6, 34);
        this.ship.add(hull);

        this.flame = this.add.graphics().setDepth(9);
        if (this.hasIntroArt) {
            this.ship.setVisible(false);
            this.flame.setVisible(false);
            for (const s of this.stars) s.setVisible(false);
        }

        this.title = this.add.text(width / 2, height / 2 - 60, '星舰第 15 次试飞（教学情境）', {
            fontFamily: 'monospace', fontSize: '26px', color: '#c9d2dc'
        }).setOrigin(0.5).setDepth(25).setAlpha(0);

        this.sub = this.add.text(width / 2, height / 2 - 20, '', {
            fontFamily: 'monospace', fontSize: '17px', color: '#8a97a6'
        }).setOrigin(0.5).setDepth(25).setAlpha(0);

        this.phase = 'idle';
        this.phaseTimer = 0;
        this.flash = this.add.rectangle(width / 2, height / 2, width, height, 0xffffff)
            .setDepth(120).setAlpha(0);
        this.started = false;

        this.standby = this.add.text(width / 2, height / 2, '拖入并运行“游戏开始”积木以进入战斗', {
            fontFamily: 'monospace', fontSize: '18px', color: '#c9d2dc'
        }).setOrigin(0.5).setDepth(35).setAlpha(0.9);

        this._onCommand = ev => {
            if (!this.started && ev.cmd === 'startGame') {
                this.started = true;
                this.standby.setVisible(false);
                this.enterFight();
            }
        };
        gameBridge.on('command', this._onCommand);
        // A program that starts with the "Cinematic Flight" hat finishes the DOM
        // video and emits flightReady; make sure the fight actually begins.
        this._onFlightReady = () => {
            if (!this.started) {
                this.started = true;
                if (this.standby) this.standby.setVisible(false);
                this.enterFight();
            }
        };
        gameBridge.on('flightReady', this._onFlightReady);
        this.events.once('shutdown', () => {
            gameBridge.off('command', this._onCommand);
            gameBridge.off('flightReady', this._onFlightReady);
        });
        window.__SA_INTRO = () => this.phase;
    }

    update (t, dt) {
        const {width, height} = this.scale;
        for (const s of this.stars) {
            s.y += s.speed * 0.12;
            if (s.y > height) s.y = 0;
        }
        if (this.phase === 'idle') return;
        this.phaseTimer += dt;

        if (this.phase === 'launch') {
            if (this.hasIntroArt) {
                if (this.introImage) this.introImage.setAlpha(Math.min(1, this.phaseTimer / 600));
                if (this.phaseTimer > 2600) {
                    this.phase = 'space';
                    this.phaseTimer = 0;
                    this.sub.setText('超重型助推器携星舰升空，进入近地轨道').setAlpha(1);
                    this.tweens.add({targets: this.title, alpha: 1, duration: 700});
                }
                return;
            }
            this.flame.clear();
            this.flame.fillStyle(0xffb347, 1);
            const f = Math.sin(this.phaseTimer * 0.025) * 10 + 24;
            this.flame.fillEllipse(-44, 22, f, 30);
            this.flame.fillEllipse(44, 22, f, 30);
            // 发烟。
            if (this.phaseTimer % 120 < 40) {
                const smoke = this.add.circle(this.ship.x + Phaser.Math.Between(-20, 20),
                    this.ship.y + 40, Phaser.Math.Between(6, 14), 0xffffff, 0.35).setDepth(8);
                this.tweens.add({targets: smoke, alpha: 0, y: smoke.y - 40, duration: 700, onComplete: () => smoke.destroy()});
            }

            if (this.ship.y > height * 0.5) {
                this.ship.y -= 1.5;
            } else {
                this.phase = 'space';
                this.phaseTimer = 0;
                this.sub.setText('超重型助推器携星舰升空，进入近地轨道').setAlpha(1);
                this.tweens.add({targets: this.title, alpha: 1, duration: 900});
            }
            return;
        }

        if (this.phase === 'space') {
            if (this.hasIntroArt) {
                if (this.phaseTimer > 1400) {
                    this.phase = 'cockpit';
                    this.phaseTimer = 0;
                    this.cockpitTimer = 0;
                    this.shattered = false;
                    if (this.introImage) this.introImage.setVisible(false);
                    this.title.setText('舱内视角：透过前挡风玻璃').setAlpha(1);
                    this.sub.setText('星舰滑行入太空，视角切至舱内').setAlpha(1);
                    this.buildCockpit();
                }
                return;
            }
            this.ship.y -= 0.5;
            this.ship.alpha = Phaser.Math.Clamp(1 - (this.phaseTimer / 2400), 0, 1);
            if (this.phaseTimer > 2400) {
                this.phase = 'cockpit';
                this.phaseTimer = 0;
                this.cockpitTimer = 0;
                this.shattered = false;
                this.ship.setVisible(false);
                this.flame.setVisible(false);
                this.title.setText('舱内视角：透过前挡风玻璃').setAlpha(1);
                this.sub.setText('星舰滑行入太空，视角切至舱内').setAlpha(1);
                this.buildCockpit();
            }
            return;
        }

        if (this.phase === 'cockpit') {
            this.cockpitTimer += dt;
            if (this.cockpitTimer > 3400 && !this.shattered) {
                this.shattered = true;
                this.shatterWindow();
            }
            this.updateCockpit(dt);
            return;
        }
    }

    buildCockpit () {
        const {width, height} = this.scale;
        this.cockpit = this.add.container(0, 0).setDepth(15);
        const wall = this.add.graphics();
        wall.fillStyle(PALETTE.cockpit, 1);
        wall.fillRect(0, height * 0.6, width, height * 0.4);
        wall.fillRect(0, height * 0.55, width, 8);
        this.cockpit.add(wall);
        this.windshield = this.add.rectangle(width / 2, height * 0.28, width * 0.9, height * 0.42, 0x141e30, 0.9)
            .setStrokeStyle(5, 0x4a6a9a).setDepth(16).setOrigin(0.5);
        this.cockpit.add(this.windshield);
        this.thorOut = this.add.circle(width * 0.38, height * 0.22, 26, 0x2f6bd6).setDepth(17);
        this.doomOut = this.add.circle(width * 0.62, height * 0.22, 26, 0x2f7d3a).setDepth(17);
        this.cockpit.add([this.thorOut, this.doomOut]);
        this.outsideTimer = 0;
        sfx.lightning();
    }

    updateCockpit (dt) {
        const {width, height} = this.scale;
        this.outsideTimer += dt;
        const a = this.outsideTimer * 0.0018;
        const cx = width / 2, cy = height * 0.22, r = 110;
        this.thorOut.x = cx + Math.cos(a) * r;
        this.thorOut.y = cy + Math.sin(a) * r * 0.6;
        this.doomOut.x = cx + Math.cos(a + Math.PI) * r;
        this.doomOut.y = cy + Math.sin(a + Math.PI) * r * 0.6;
        if (this.outsideTimer % 900 < 160) {
            sfx.punch();
        }
    }

    shatterWindow () {
        const {width, height} = this.scale;
        sfx.hit();
        this.cracks = this.add.graphics().setDepth(18).lineStyle(3, 0xffffff, 0.95);
        for (let i = 0; i < 6; i++) {
            const x1 = Phaser.Math.Between(width * 0.28, width * 0.72);
            const y1 = Phaser.Math.Between(height * 0.14, height * 0.42);
            this.cracks.moveTo(x1, y1);
            for (let j = 0; j < 5; j++) {
                this.cracks.lineTo(
                    x1 + Phaser.Math.Between(-70, 70),
                    y1 + Phaser.Math.Between(40, 110)
                );
            }
        }
        this.tweens.add({
            targets: this.flash, alpha: 1, duration: ROUND.introFlashMs / 2,
            onComplete: () => {
                this.tweens.add({targets: this.flash, alpha: 0, duration: ROUND.introFlashMs / 2});
            }
        });
        this.time.delayedCall(ROUND.introFlashMs, () => this.enterFight(true));
    }

    enterFight (fromFlight = false) {
        if (this.cockpit) this.cockpit.setVisible(false);
        if (this.windshield) this.windshield.setVisible(false);
        if (this.introImage) this.introImage.setVisible(false);
        if (fromFlight) gameBridge.emit('flightReady');
        if (this.scene.isActive('Fight')) this.scene.stop('Fight');
        this.scene.launch('Fight');
        this.scene.sleep();
    }
}

/* ------------------------------------------------------------------ */
/*  Fight: Mortal Kombat-style versus brawler                          */
/* ------------------------------------------------------------------ */

class FightScene extends Phaser.Scene {
    constructor () {
        super('Fight');
    }
    preload () {
        // Optional drop-in art (see assets/README.txt). Missing files fall back to vector fighters.
        this.load.on('loaderror', () => { /* swallow missing optional assets */ });
        this.load.image('thorArt', 'assets/thor.png' + ASSET_V);
        this.load.image('doomArt', 'assets/doom.png' + ASSET_V);
        this.load.image('arena', 'assets/arena.png' + ASSET_V);
    }
    create () {
        const {width, height} = this.scale;
        this.cameras.main.setBackgroundColor('#0a0a0a');
        this.w = width;
        this.h = height;

        this.thorKey = this.textures.exists('thorArt') ? 'thorArt' : null;
        this.doomKey = this.textures.exists('doomArt') ? 'doomArt' : null;
        this.arenaKey = this.textures.exists('arena') ? 'arena' : null;

        // 背景：暗黑格斗场。
        const bg = this.add.graphics();
        bg.fillStyle(0x0f0f0f, 1);
        bg.fillRect(0, 0, width, height * 0.62);
        bg.fillStyle(0x1a1a1a, 1);
        bg.fillRect(0, height * 0.62, width, height * 0.38);
        for (let i = 0; i < 5; i++) {
            const x = width * (0.08 + i * 0.21);
            bg.fillStyle(0x111111, 1);
            bg.fillRect(x - 8, height * 0.26, 16, height * 0.36);
        }
        if (this.arenaKey) {
            const a = this.add.image(width / 2, height / 2, this.arenaKey).setDepth(1);
            const sc = Math.max(width / a.width, height / a.height);
            a.setScale(sc);
        }

        // ---------- MK 风格 HUD ----------
        this.hud = this.add.container(0, 0).setDepth(200);
        const pad = 56;
        const barW = width * 0.34;
        const barH = 26;

        // 左侧头像框 + 名字。
        this.p1Avatar = this.add.circle(pad + 30, pad + 22, 24, FIGHTERS.thor.color).setDepth(201);
        this.p1Name = this.add.text(pad + 66, pad + 6, 'THOR', {
            fontFamily: 'monospace', fontSize: '16px', color: '#b8d4ff'
        }).setDepth(201);
        this.p1HpText = this.add.text(pad + 66, pad + 26, '100 / 100', {
            fontFamily: 'monospace', fontSize: '13px', color: '#8ea3c9'
        }).setDepth(201);

        // P1 血条（顶部左）。
        this.p1Back = this.add.rectangle(pad, pad + 46, barW, barH, 0x222222).setOrigin(0, 0).setDepth(201);
        this.p1Fill = this.add.rectangle(pad, pad + 46, barW, barH, 0x4fc3ff).setOrigin(0, 0).setDepth(202);

        // 中央计时器 + MK 标志。
        this.mkLogo = this.add.text(width / 2, pad + 10, 'MK', {
            fontFamily: 'monospace', fontSize: '30px', color: PALETTE.mkGold
        }).setOrigin(0.5).setDepth(201).setAlpha(0.6);
        this.timerText = this.add.text(width / 2, pad + 42, `TIME ${ROUND.timerSeconds}`, {
            fontFamily: 'monospace', fontSize: '26px', color: PALETTE.mkGold
        }).setOrigin(0.5).setDepth(201);

        // P2 血条（顶部右）。
        this.p2Back = this.add.rectangle(width - pad - barW, pad + 46, barW, barH, 0x222222).setOrigin(0, 0).setDepth(201);
        this.p2Fill = this.add.rectangle(width - pad - barW, pad + 46, barW, barH, PALETTE.hpFill).setOrigin(0, 0).setDepth(202);

        // 右侧头像框 + 名字（镜像）。
        this.p2Avatar = this.add.circle(width - pad - 30, pad + 22, 24, FIGHTERS.doom.color).setDepth(201);
        this.p2Name = this.add.text(width - pad - 96, pad + 6, 'DOOM', {
            fontFamily: 'monospace', fontSize: '16px', color: '#b8d4ff'
        }).setOrigin(1, 0).setDepth(201);
        this.p2HpText = this.add.text(width - pad - 96, pad + 26, '100 / 100', {
            fontFamily: 'monospace', fontSize: '13px', color: '#8ea3c9'
        }).setOrigin(1, 0).setDepth(201);

        // ---- 耐力条 + 能量条（P1 左 / P2 右） ----
        const subW = barW * 0.62;
        const subH = 9;
        this.p1StaBack = this.add.rectangle(pad, pad + 74, subW, subH, 0x1d2a3a).setOrigin(0, 0).setDepth(201);
        this.p1StaFill = this.add.rectangle(pad, pad + 74, subW, subH, 0x4aa3ff).setOrigin(0, 0).setDepth(202);
        this.p1EnBack = this.add.rectangle(pad, pad + 87, subW, subH, 0x2a2410).setOrigin(0, 0).setDepth(201);
        this.p1EnFill = this.add.rectangle(pad, pad + 87, subW, subH, PALETTE.mkGold).setOrigin(0, 0).setDepth(202);
        this.p2StaBack = this.add.rectangle(width - pad - subW, pad + 74, subW, subH, 0x1d2a3a).setOrigin(0, 0).setDepth(201);
        this.p2StaFill = this.add.rectangle(width - pad - subW, pad + 74, subW, subH, 0x4aa3ff).setOrigin(0, 0).setDepth(202);
        this.p2EnBack = this.add.rectangle(width - pad - subW, pad + 87, subW, subH, 0x2a2410).setOrigin(0, 0).setDepth(201);
        this.p2EnFill = this.add.rectangle(width - pad - subW, pad + 87, subW, subH, PALETTE.mkGold).setOrigin(0, 0).setDepth(202);
        this.specialHint = this.add.text(width / 2, pad + 78, '', {
            fontFamily: 'monospace', fontSize: '15px', color: '#ffdf6b', stroke: '#000', strokeThickness: 3
        }).setOrigin(0.5).setDepth(203);

        // ---- 操作提示（双人键位） ----
        this.controlHint = this.add.text(width / 2, height - 12,
            'P1: A/D 移动 · W 跳 · S 格挡  |  P2: ←/→ 移动 · ↑ 跳 · ↓ 格挡  |  P1 招式 J轻 K重 L腿 U锤 I必杀  ·  P2 招式 1轻 2重 3腿 4锤 5必杀',
            {fontFamily: 'monospace', fontSize: '11px', color: '#5f6f86'}).setOrigin(0.5, 1).setDepth(203);

        // ---- 连击计数 ----
        this.comboText = this.add.text(width / 2, height * 0.30, '', {
            fontFamily: 'monospace', fontSize: '34px', color: '#ffdf6b', stroke: '#000', strokeThickness: 5
        }).setOrigin(0.5).setDepth(206).setAlpha(0);
        this.comboCount = 0;
        this.comboOwner = null;
        this.comboAt = 0;

        // ---------- 角色 ----------
        this.thor = this.makeThor(width * 0.28, height * 0.80);
        this.doom = this.makeDoom(width * 0.72, height * 0.80);
        this.thor.facing = 1;
        this.doom.facing = -1;
        this.thor.hpStun = 0;
        this.thor.recoil = 0;
        this.thor.coolDown = 0;
        this.thor.attacking = false;
        this.thor.blocking = false;
        this.thor.blockTimer = 0;
        this.thor.onGround = true;
        this.doom.hpStun = 0;
        this.doom.recoil = 0;
        this.doom.coolDown = 0;
        this.doom.attacking = false;
        this.doom.blocking = false;
        this.doom.blockTimer = 0;
        this.doom.onGround = true;
        this.add.existing(this.thor);
        this.add.existing(this.doom);

        // ---------- 双人键位操控 ----------
        this.keys = {
            p1: this.input.keyboard.addKeys('A,D,W,S,J,K,L,U,I'),
            p2: this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,ONE,TWO,THREE,FOUR,FIVE')
        };
        // Stop arrow keys / space from scrolling the page while playing.
        this.input.keyboard.addCapture('A,D,W,S,J,K,L,U,I,LEFT,RIGHT,UP,DOWN,ONE,TWO,THREE,FOUR,FIVE,SPACE');
        this.p1MoveDir = 0;
        this.p2MoveDir = 0;

        // 大横幅（FIGHT!/K.O.）与副标题。
        this.banner = this.add.text(width / 2, height * 0.40, '', {
            fontFamily: 'monospace', fontSize: '72px', color: '#c0161b',
            stroke: '#000000', strokeThickness: 8
        }).setOrigin(0.5).setDepth(210).setAlpha(0);
        this.subBanner = this.add.text(width / 2, height * 0.52, '', {
            fontFamily: 'monospace', fontSize: '22px', color: '#f5c542',
            stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5).setDepth(210).setAlpha(0);

        this.hbGraphics = this.add.graphics().setDepth(55);

        this.thorHp = FIGHTERS.thor.maxHealth;
        this.doomHp = FIGHTERS.doom.maxHealth;
        this.thorStamina = FIGHTERS.thor.maxStamina;
        this.doomStamina = FIGHTERS.doom.maxStamina;
        this.thorEnergy = 0;
        this.doomEnergy = 0;
        this.updateAllBars();
        this.thor.coolDown = 0;
        this.doom.coolDown = 0;
        this.thorBlocking = false;
        this.doomBlocking = false;
        this.roundTimer = ROUND.timerSeconds;
        this.timerAcc = 0;
        this.phase = 'banner';
        this.result = null;
        this.resultTimer = 0;
        this.aiAcc = 0;
        this.commands = [];
        this.paused = false;
        this.doom.atkCool = 0;
        this.hitStopMs = 0;
        this.lastSpecialUse = 0;
        this._inputCalls = 0;
        this.fightFx = {hitStop: 70, shakeDuration: 110, shakeIntensity: 0.006};
        this.comboCount = 0;
        this.comboOwner = null;
        this.comboAt = 0;
        this.comboText.setAlpha(0);

        this._onCommand = (ev) => {
            const {cmd, data} = ev;
            if (cmd === 'pause') { this.paused = true; this.tweens.pauseAll(); return; }
            if (cmd === 'resume') { this.paused = false; this.tweens.resumeAll(); return; }
            if (cmd === 'resetFight') { this._onReset(); return; }
            if (this.phase !== 'fight' && this.phase !== 'gameover') return;
            if (cmd === 'startGame') { if (this.phase === 'gameover') this._onReset(); return; }
            this.commands.push({cmd, data, t: this.time.now});
        };
        gameBridge.on('command', this._onCommand);
        this._onReset = () => {
            this.tweens.killTweensOf([this.banner, this.subBanner, this.comboText]);
            this.hitStopMs = 0;
            this.commands = [];
            this.aiAcc = 0;
            this.thorHp = FIGHTERS.thor.maxHealth;
            this.doomHp = FIGHTERS.doom.maxHealth;
            this.thorStamina = FIGHTERS.thor.maxStamina;
            this.doomStamina = FIGHTERS.doom.maxStamina;
            this.thorEnergy = 0;
            this.doomEnergy = 0;
            this.updateAllBars();
            this.roundTimer = ROUND.timerSeconds;
            this.timerText.setText(`TIME ${this.roundTimer}`);
            this.result = null;
            this.banner.setAlpha(0);
            this.subBanner.setAlpha(0);
            this.thor.x = this.w * 0.28; this.thor.y = this.h * 0.80;
            this.doom.x = this.w * 0.72; this.doom.y = this.h * 0.80;
            this.thor.setPosition(this.thor.x, this.thor.y);
            this.doom.setPosition(this.doom.x, this.doom.y);
            this.thor.hitbox = null; this.doom.hitbox = null;
            this.thor.attacking = false; this.doom.attacking = false;
            this.thor.attackTimer = 0; this.doom.attackTimer = 0;
            this.thor.moveKey = null; this.doom.moveKey = null;
            this.thor.vx = 0; this.doom.vx = 0;
            this.thor.vy = 0; this.doom.vy = 0;
            this.thor.dashTimer = 0; this.doom.dashTimer = 0;
            this.setHammerVisible(true);
            this.thor.hpStun = 0; this.doom.hpStun = 0;
            this.thor.recoil = 0; this.doom.recoil = 0;
            this.thor.blocking = false; this.doom.blocking = false;
            this.thor.invuln = 0; this.doom.invuln = 0;
            this.doom.atkCool = 0;
            this.paused = false;
            this.tweens.resumeAll();
            this.thor.coolDown = 0; this.doom.coolDown = 0;
            this.comboCount = 0; this.comboOwner = null; this.comboAt = 0;
            this.comboText.setAlpha(0);
            if (this.phase === 'gameover') {
                this.phase = 'fight';
            }
        };
        gameBridge.on('reset', this._onReset);
        this.events.once('shutdown', () => {
            gameBridge.off('command', this._onCommand);
            gameBridge.off('reset', this._onReset);
        });

        gameBridge.readState = () => ({
            phase: this.phase,
            thorTouchingDoom: Phaser.Math.Distance.Between(
                this.thor.x, this.thor.y, this.doom.x, this.doom.y
            ) < 190,
            doomBlocking: !!this.doom.blocking
        });
        window.__SA_STATE = () => ({
            phase: this.phase,
            thorHp: this.thorHp,
            doomHp: this.doomHp,
            roundTimer: this.roundTimer,
            result: this.result,
            thorX: Math.round(this.thor.x),
            doomX: Math.round(this.doom.x),
            thorAttacking: !!this.thor.attacking,
            doomAttacking: !!this.doom.attacking,
            doomMoveKey: this.doom.moveKey || null,
            thorStun: Math.round(this.thor.hpStun || 0),
            doomStun: Math.round(this.doom.hpStun || 0),
            doomAtkCool: Math.round(this.doom.coolDown || 0),
            thorHp2: this.thorHp,
            thorStamina: Math.round(this.thorStamina),
            doomStamina: Math.round(this.doomStamina),
            thorEnergy: Math.round(this.thorEnergy),
            doomEnergy: Math.round(this.doomEnergy),
            combo: this.comboCount,
            thorCool: Math.round(this.thor.coolDown || 0),
            doomCool: Math.round(this.doom.coolDown || 0),
            thorRecoil: Math.round(this.thor.recoil || 0),
            thorStun2: Math.round(this.thor.hpStun || 0),
            doomRecoil: Math.round(this.doom.recoil || 0),
            inputCalls: (this._inputCalls || 0) + 1,
            thorBlocking: !!this.thor.blocking,
            doomBlocking: !!this.doom.blocking,
            thorFigX: this.thor.figure ? +(this.thor.figure.x).toFixed(2) : null,
            thorFigY: this.thor.figure ? +(this.thor.figure.y).toFixed(2) : null,
            thorFigRot: this.thor.figure ? +(this.thor.figure.rotation).toFixed(3) : null,
            doomFigX: this.doom.figure ? +(this.doom.figure.x).toFixed(2) : null
        });
        window.__SA_ATTACK_TEST = () => {
            this.thor.x = this.doom.x - 140;
            this.thor.setPosition(this.thor.x, this.thor.y);
            this.doomBlocking = false;
            this.doom.blocking = false;
            this.doThorMove('heavyPunch');
            return true;
        };
        window.__SA_GUARD_TEST = () => ({ p1S: !!this.keys?.p1?.S?.isDown, p1Blocking: !!this.thor?.blocking });
        window.__SA_JOINTS = () => {
            const r = a => a ? +a.rotation.toFixed(3) : null;
            const t = this.thor.j || {};
            return {armFu: r(t.armF_u), armFl: r(t.armF_l), legFu: r(t.legF_u), bodyR: r(t.chest),
                headR: r(t.head), attacking: !!this.thor.attacking, moveKey: this.thor.moveKey || null};
        };

        this.showBanner('FIGHT!', PALETTE.mkRed, 1400, () => {
            this.phase = 'fight';
            sfx.fight();
            gameBridge.emit('fightReady');
        });
    }

    safeSetText (textObj, str) {
        if (textObj && typeof textObj.setText === 'function') {
            textObj.setText(str);
        }
    }

    /* ---------- 详细角色绘制（有图用图，无图退回矢量） ---------- */
    makeFigure (x, y, key, role) {
        const container = this.add.container(x, y).setDepth(30);
        const img = this.add.image(0, 0, key);
        const targetH = this.h * 0.46;
        const scale = targetH / img.height;
        img.setScale(scale);
        img.setOrigin(0.5, 0.94); // feet sit near the fighter's anchor point
        container.add(img);
        container.role = role;
        container.hitbox = null;
        container.tx = null;
        container.figure = img;
        img.__baseScale = scale;
        return container;
    }

    /* ---------- 程序化动作（单张图也能动）：待机/移动/出招/受击/格挡 ---------- */
    animateFigure (actor) {
        const j = actor.j;
        if (!j) return;
        const now = this.time.now;
        const mv = MOVES[actor.moveKey] || {};
        const total = Math.max(1, mv.windup + mv.active);
        const elapsed = actor.attacking ? Math.max(0, total - actor.attackTimer) : 0;
        const phase = actor.role === 'doom' ? 1.7 : 0.2;
        const stance = Math.sin(now * 0.006 + phase);
        let pose = {bodyR: 0, headR: 0, armFU: -0.2, armFL: -0.25, armBU: 0.2, armBL: -0.35,
            legFU: 0.08, legFL: 0.08, legBU: -0.08, legBL: 0.12, capeR: 0, bob: stance * 1.4, lean: 0};

        if (actor.blocking) {
            pose = {...pose, bodyR: -0.2, headR: 0.18, armFU: -1.05, armFL: -0.9, armBU: -0.8, armBL: -0.5,
                legFU: 0.25, legBU: -0.3, bob: 2, lean: -4};
        } else if (actor.vx && Math.abs(actor.vx) > 0.2) {
            const stride = Math.sin(now * 0.018 + phase);
            pose = {...pose, bodyR: stride * 0.08, armFU: -0.35 - stride * 0.55, armBU: 0.25 + stride * 0.55,
                legFU: stride * 0.6, legBU: -stride * 0.6, legFL: Math.max(0, -stride) * 0.7,
                legBL: Math.max(0, stride) * 0.7, bob: Math.abs(stride) * 3};
        }

        if (actor.attacking) {
            const p = Phaser.Math.Clamp(elapsed / total, 0, 1);
            let keyframes;
            if (actor.moveKey === 'kick') {
                keyframes = [
                    {at:0, bodyR:-0.15, armFU:0.2, armFL:-0.9, legFU:0.15, legFL:-0.1, legBU:0.1, capeR:0.1, bob:1, lean:-4},
                    {at:0.36, bodyR:0.15, armFU:-0.5, armFL:-0.4, legFU:-0.9, legFL:0.15, legBU:0.2, capeR:-0.4, bob:-4, lean:10},
                    {at:0.58, bodyR:0.2, armFU:-0.7, armFL:-0.3, legFU:-1.75, legFL:-0.05, legBU:0.3, capeR:-0.7, bob:-8, lean:20},
                    {at:0.76, bodyR:-0.1, armFU:0.1, armFL:-0.7, legFU:0.3, legFL:0, legBU:-0.2, capeR:0.4, bob:1, lean:-4},
                    {at:1, bodyR:0, armFU:-0.2, armFL:-0.25, legFU:0.08, legFL:0.08, legBU:-0.08, capeR:0, bob:0, lean:0}
                ];
            } else if (actor.moveKey === 'hammerThrow') {
                keyframes = [
                    {at:0, bodyR:-0.18, armFU:-1.4, armFL:-1.7, armBU:0.55, capeR:0.18, bob:0, lean:-8},
                    {at:0.35, bodyR:-0.55, armFU:-2.35, armFL:-1.05, armBU:0.2, capeR:0.5, bob:-3, lean:-16},
                    {at:0.56, bodyR:0.22, armFU:1.05, armFL:0.65, armBU:-0.55, capeR:-0.85, bob:-8, lean:22},
                    {at:0.76, bodyR:0.4, armFU:1.45, armFL:0.35, armBU:-0.3, capeR:-0.45, bob:-5, lean:26},
                    {at:1, bodyR:0, armFU:-0.2, armFL:-0.25, armBU:0.2, capeR:0, bob:0, lean:0}
                ];
            } else if (actor.moveKey === 'lightning') {
                keyframes = [
                    {at:0, bodyR:-0.4, armFU:-1.7, armFL:-1.2, armBU:1.2, armBL:-1.1, legFU:0.4, legBU:-0.35, capeR:0.2, bob:1, lean:-10},
                    {at:0.32, bodyR:-0.72, armFU:-2.55, armFL:-1.7, armBU:1.85, armBL:-1.4, legFU:0.55, legBU:-0.5, capeR:0.7, bob:-4, lean:-18},
                    {at:0.55, bodyR:0.28, armFU:1.6, armFL:-0.2, armBU:-1.7, armBL:0.2, legFU:-0.4, legBU:0.35, capeR:-0.9, bob:-10, lean:22},
                    {at:0.74, bodyR:0.18, armFU:1.15, armFL:0.1, armBU:-1.25, armBL:0.5, capeR:-0.6, bob:-6, lean:17},
                    {at:1, bodyR:0, armFU:-0.2, armFL:-0.25, armBU:0.2, armBL:-0.35, capeR:0, bob:0, lean:0}
                ];
            } else {
                // lightPunch / heavyPunch —— 出拳。
                keyframes = [
                    {at:0, bodyR:0.32, armFU:1.45, armFL:-0.35, armBU:0.85, armBL:-0.5, legFU:0.12, legBU:-0.16, capeR:0.18, bob:1, lean:-9},
                    {at:0.34, bodyR:0.5, armFU:2.05, armFL:-0.85, armBU:1.05, armBL:-0.7, legFU:-0.08, legBU:0.05, capeR:0.42, bob:-3, lean:-15},
                    {at:0.55, bodyR:-0.25, armFU:-1.5, armFL:-0.22, armBU:0.5, armBL:0.15, legFU:-0.32, legBU:0.2, capeR:-0.72, bob:-9, lean:20},
                    {at:0.72, bodyR:-0.12, armFU:-0.7, armFL:0.2, armBU:0.25, armBL:0, legFU:-0.2, legBU:0.12, capeR:-0.35, bob:-3, lean:10},
                    {at:1, bodyR:0, armFU:-0.2, armFL:-0.25, armBU:0.2, armBL:-0.35, legFU:0.08, legBU:-0.08, capeR:0, bob:0, lean:0}
                ];
            }
            pose = this.samplePose(keyframes, p, pose);
        }

        if (actor.recoil > 0 || actor.hpStun > 0) {
            const hit = Math.sin(now * 0.06);
            pose.bodyR = -0.35 + hit * 0.08;
            pose.headR = 0.35;
            pose.armFU = -1.6; pose.armFL = -1.1;
            pose.armBU = 1.1; pose.armBL = -0.8;
            pose.legFU = 0.2; pose.legBU = -0.3;
            pose.capeR = -0.45; pose.bob = 2; pose.lean = -12;
            j.flash.setAlpha(Math.max(0, 0.5 - (actor.hpStun || 0) / 1000));
        } else {
            j.flash.setAlpha(0);
        }

        const rad = a => a || 0;
        j.model.setPosition(pose.lean || 0, pose.bob || 0);
        j.chest.rotation = rad(pose.bodyR);
        j.head.rotation = rad(pose.headR);
        j.cape.rotation = rad(pose.capeR);
        j.armF_u.rotation = rad(pose.armFU);
        j.armF_l.rotation = rad(pose.armFL);
        j.armB_u.rotation = rad(pose.armBU);
        j.armB_l.rotation = rad(pose.armBL);
        j.legF_u.rotation = rad(pose.legFU);
        j.legF_l.rotation = rad(pose.legFL);
        j.legB_u.rotation = rad(pose.legBU);
        j.legB_l.rotation = rad(pose.legBL);
    }

    samplePose (frames, p, base) {
        let a = frames[0], b = frames[frames.length - 1];
        for (let i = 0; i < frames.length - 1; i++) {
            if (p >= frames[i].at && p <= frames[i + 1].at) { a = frames[i]; b = frames[i + 1]; break; }
        }
        const span = Math.max(0.0001, b.at - a.at);
        const t0 = Phaser.Math.Clamp((p - a.at) / span, 0, 1);
        const t = t0 * t0 * (3 - 2 * t0);
        const out = {...base};
        for (const key of Object.keys(base)) {
            if (typeof a[key] === 'number' || typeof b[key] === 'number') {
                const av = a[key] == null ? (base[key] || 0) : a[key];
                const bv = b[key] == null ? (base[key] || 0) : b[key];
                out[key] = av + (bv - av) * t;
            }
        }
        return out;
    }

    showCombo () {
        if (!this.comboText) return;
        const side = this.comboOwner === this.thor ? 0.30 : 0.70;
        this.comboText.setText(`${this.comboCount} HIT`);
        this.comboText.setPosition(this.w * side, this.h * 0.26);
        this.comboText.setColor(this.comboOwner === this.thor ? '#ffdf6b' : '#ff8a8a');
        this.comboText.setAlpha(1).setScale(1.5);
        this.tweens.add({targets: this.comboText, scale: 1, duration: 190, ease: 'Back.easeOut'});
    }

    spawnHitSpark (x, y, color) {
        const ring = this.add.circle(x, y, 12, color, 0.9).setDepth(120);
        this.tweens.add({targets: ring, scale: 3.2, alpha: 0, duration: 240, ease: 'Quad.easeOut', onComplete: () => ring.destroy()});
        const dot = this.add.circle(x, y, 7, 0xffffff, 1).setDepth(121);
        this.tweens.add({targets: dot, scale: 0.2, alpha: 0, duration: 200, onComplete: () => dot.destroy()});
    }

    /* ---------- 多关节骨架：单段肢体 ---------- */
    makeSegment (len, w, color, tipColor = null, tipH = 12, taper = 1) {
        const c = this.add.container(0, 0);
        const g = this.add.graphics();
        g.fillStyle(color, 1);
        // 上宽下窄的胶囊，看起来更像肢体。
        const topW = w, botW = w * taper;
        g.beginPath();
        g.moveTo(-topW / 2, 0);
        g.lineTo(topW / 2, 0);
        g.lineTo(botW / 2, len);
        g.lineTo(-botW / 2, len);
        g.closePath();
        g.fillPath();
        g.fillCircle(0, 0, topW / 2);           // 关节圆头
        g.fillEllipse(0, len, botW, botW * 0.7);
        if (tipColor) { g.fillStyle(tipColor, 1); g.fillRoundedRect(-botW * 0.7, len - tipH, botW * 1.4, tipH, 4); }
        c.add(g);
        return c;
    }

    /* ---------- 构建分层可动骨架（脚底=原点，面向右） ---------- */
    buildSkeleton (x, y, spec) {
        const fighter = this.add.container(x, y).setDepth(30);
        const model = this.add.container(0, 0);
        fighter.add(model);

        const HIP_Y = -72;
        const CHEST_Y = -100;
        const SHO_Y = -26;   // 肩相对胸
        const SHO_X = 30;
        const UP_ARM = 34, LO_ARM = 30;
        const THIGH = 38, SHIN = 34;
        const HIP_X = 14;

        // 披风（最底层，随躯体旋转）。
        const cape = this.add.container(0, CHEST_Y);
        const capeG = this.add.graphics();
        capeG.fillStyle(spec.cape, 0.95);
        capeG.fillTriangle(-46, -44, 46, -44, 58, 84);
        capeG.fillTriangle(-46, -44, -58, 84, 0, 30);
        if (spec.capeOutline) { capeG.lineStyle(3, spec.capeOutline, 0.9); capeG.strokeTriangle(-46, -44, 46, -44, 58, 84); }
        cape.add(capeG);
        model.add(cape);

        // 后腿（髋关节 -> 大腿 -> 小腿 -> 脚）。
        const legB_u = this.makeSegment(THIGH, 22, spec.leg, null, 0, 0.85);
        legB_u.setPosition(-HIP_X, HIP_Y);
        const legB_l = this.makeSegment(SHIN, 18, spec.leg, spec.boot, 10, 0.8);
        legB_l.setPosition(0, THIGH);
        legB_u.add(legB_l);
        model.add(legB_u);

        // 前腿。
        const legF_u = this.makeSegment(THIGH, 22, spec.leg, null, 0, 0.85);
        legF_u.setPosition(HIP_X, HIP_Y);
        const legF_l = this.makeSegment(SHIN, 18, spec.leg, spec.boot, 10, 0.8);
        legF_l.setPosition(0, THIGH);
        legF_u.add(legF_l);

        // 胸/躯干关节（头、双臂随之旋转）。
        const chest = this.add.container(0, CHEST_Y);

        // 后臂。
        const armB_u = this.makeSegment(UP_ARM, 16, spec.arm, null, 0, 0.9);
        armB_u.setPosition(-SHO_X, SHO_Y);
        const armB_l = this.makeSegment(LO_ARM, 14, spec.arm, spec.glove, 10, 0.9);
        armB_l.setPosition(0, UP_ARM);
        armB_u.add(armB_l);
        chest.add(armB_u);

        // 躯干。
        const torso = this.add.graphics();
        torso.fillStyle(spec.body, 1);
        torso.fillRoundedRect(-32, -50, 64, 98, 12);
        torso.fillStyle(spec.chest, 1);
        torso.fillRoundedRect(-22, -44, 44, 30, 8);
        torso.fillStyle(spec.belt, 1);
        torso.fillRect(-24, 30, 48, 14);
        chest.add(torso);

        // 头（独立关节，可点头/受击后仰）。
        const head = this.add.container(0, -54);
        spec.drawHead(this.add.graphics, head);
        chest.add(head);

        // 前臂（最前）。
        const armF_u = this.makeSegment(UP_ARM, 16, spec.arm, null, 0, 0.9);
        armF_u.setPosition(SHO_X, SHO_Y);
        const armF_l = this.makeSegment(LO_ARM, 14, spec.arm, spec.glove, 10, 0.9);
        armF_l.setPosition(0, UP_ARM);
        const handF = this.add.container(0, LO_ARM);
        armF_l.add(handF);
        armF_u.add(armF_l);
        chest.add(armF_u);

        model.add(legF_u);
        model.add(chest);

        // 武器（挂前手）。
        if (spec.weapon) spec.weapon.call(this, handF, armF_l);

        // 受击闪白覆盖层。
        const flash = this.add.graphics();
        flash.fillStyle(0xffffff, 1);
        flash.fillRoundedRect(-40, CHEST_Y - 70, 80, 190, 20);
        flash.setAlpha(0);
        model.add(flash);

        model.setScale(1.7);
        model.__baseScale = 1.7;

        fighter.model = model;
        fighter.figure = model;
        fighter.vectorModel = model;
        fighter.j = {model, cape, chest, head, torso, flash,
            armF_u, armF_l, armB_u, armB_l, legF_u, legF_l, legB_u, legB_l, handF};
        // 兼容旧逻辑引用。
        fighter.actionArm = armF_u;
        fighter.armBack = armB_u;
        fighter.actionLeg = legF_u;
        fighter.legBack = legB_u;
        fighter.role = spec.role;
        fighter.hitbox = null;
        fighter.tx = null;
        fighter.animKey = 'idle';
        fighter.animT = 0;
        return fighter;
    }

    makeThorVector (x, y) {
        return this.buildSkeleton(x, y, {
            role: 'thor',
            cape: 0xc0161b, capeOutline: 0x7a0e12,
            body: 0x2f3a4d, chest: 0x71839a, belt: 0x1e2a3a,
            arm: 0xd2a070, glove: 0x1e2a3a,
            leg: 0x1e2a3a, boot: 0x4a3a2a,
            drawHead: (g, c) => {
                const face = this.add.graphics();
                face.fillStyle(0xd2a070, 1); face.fillCircle(0, 0, 22);
                face.fillStyle(0xe8c868, 1); face.fillCircle(0, -9, 25);      // 金发
                face.fillStyle(0x2f3a4d, 1); face.fillRect(-10, -22, 20, 11); // 额甲
                face.fillStyle(0xd8d8d8, 1);                                  // 头盔翅膀
                face.fillTriangle(-18, -20, -36, -4, -14, -10);
                face.fillTriangle(18, -20, 36, -4, 14, -10);
                face.fillStyle(0x1e2a3a, 1); face.fillRect(-8, -4, 6, 3); face.fillRect(2, -4, 6, 3); // 眼
                c.add(face);
            },
            weapon: (handF, armF_l) => {
                const hammer = this.add.container(0, 4);
                const h = this.add.graphics();
                // 握柄：手掌握在柄的上端，柄向下延伸，锤头置于远端（不再“手握锤头”）。
                h.fillStyle(0x5d4037, 1); h.fillRoundedRect(-4, -8, 8, 66, 2);
                h.fillStyle(0x4a3226, 1); h.fillRect(-4, -8, 3, 66);
                h.fillStyle(0x8a97a6, 1); h.fillRoundedRect(-26, 52, 52, 22, 5);
                h.fillStyle(0x6f7c8a, 1); h.fillRect(-26, 52, 52, 6);
                h.fillStyle(0xb7c2cf, 1); h.fillRect(-2, 52, 4, 22);
                hammer.add(h);
                handF.add(hammer);
                this._thorHammer = hammer;
            }
        });
    }

    makeDoomVector (x, y) {
        return this.buildSkeleton(x, y, {
            role: 'doom',
            cape: 0x2f5f3a, capeOutline: 0x527b58,
            body: 0x5a6a7a, chest: 0x2a3038, belt: 0xb58b3c,
            arm: 0x7a8a9a, glove: 0x4a5a6a,
            leg: 0x4a5a6a, boot: 0x2a3038,
            drawHead: (g, c) => {
                const m = this.add.graphics();
                m.fillStyle(0x2f5f3a, 1); m.fillCircle(0, 0, 30);          // 兜帽
                m.fillStyle(0x1a1a1a, 1); m.fillCircle(0, 3, 22);          // 阴影
                m.fillStyle(0xc8d0d8, 1); m.fillRoundedRect(-16, -7, 32, 20, 5); // 银面具
                m.fillStyle(0x1a1a1a, 1); m.fillRect(-11, 0, 7, 4); m.fillRect(4, 0, 7, 4); // 眼缝
                m.fillStyle(0x9aa4ad, 1); m.fillRect(-2, 4, 4, 8);
                c.add(m);
            }
        });
    }

    makeThor (x, y) {
        return this.makeThorVector(x, y);
        if (this.thorKey) return this.makeFigure(x, y, this.thorKey, 'thor');
        const container = this.add.container(x, y).setDepth(30);
        const g = this.add.graphics();

        // 红色披风。
        g.fillStyle(0xc0161b, 1);
        g.fillRect(-36, 14, 16, 58);
        g.fillRect(20, 14, 16, 58);
        g.fillTriangle(-34, 14, 20, 14, -6, 42);
        g.fillTriangle(34, 14, -20, 14, 6, 42);

        // 身体铠甲（深灰蓝）。
        g.fillStyle(0x2f3a4d, 1);
        g.fillRoundedRect(-20, 8, 40, 52, 6);
        g.fillStyle(0x4a5a70, 1);
        g.fillRect(-12, 10, 24, 14); // 胸甲
        g.fillStyle(0x1e2a3a, 1);
        g.fillRect(-8, 42, 16, 18); // 腰带

        // 头部（金发）。
        g.fillStyle(0xe8c868, 1);
        g.fillCircle(0, -16, 18);
        g.fillStyle(0x2f3a4d, 1);
        g.fillRect(-6, -26, 12, 10); // 前额护甲

        // 头盔翅膀。
        g.fillStyle(0xd8d8d8, 1);
        g.fillTriangle(-16, -20, -28, -8, -12, -12);
        g.fillTriangle(16, -20, 28, -8, 12, -12);

        // 手臂。
        g.fillStyle(0xd2a070, 1);
        g.fillRect(-30, 18, 14, 34);
        g.fillRect(16, 18, 14, 34);
        // 手套。
        g.fillStyle(0x1e2a3a, 1);
        g.fillRect(-30, 50, 14, 12);
        g.fillRect(16, 50, 14, 12);

        // 腿。
        g.fillStyle(0x1e2a3a, 1);
        g.fillRect(-10, 58, 14, 30);
        g.fillRect(-4, 58, 14, 30);
        g.fillStyle(0x4a3a2a, 1);
        g.fillRect(-10, 86, 14, 10);
        g.fillRect(-4, 86, 14, 10);

        container.add(g);

        // 锤子（Thor 的标志性武器，挂在右手侧）。
        const hammer = this.add.graphics().setDepth(31);
        hammer.fillStyle(0x8a97a6, 1);
        hammer.fillRect(22, 52, 34, 14); // 锤头
        hammer.fillStyle(0x5d4037, 1);
        hammer.fillRect(30, 64, 10, 22); // 柄
        container.add(hammer);

        container.role = 'thor';
        container.hitbox = null;
        container.tx = null;
        return container;
    }

    makeDoom (x, y) {
        return this.makeDoomVector(x, y);
        if (this.doomKey) return this.makeFigure(x, y, this.doomKey, 'doom');
        const container = this.add.container(x, y).setDepth(30);
        const g = this.add.graphics();

        // 绿色斗篷。
        g.fillStyle(0x2f7d3a, 1);
        g.fillRect(-38, 14, 18, 60);
        g.fillRect(20, 14, 18, 60);
        g.fillTriangle(-34, 14, 22, 14, -6, 44);
        g.fillTriangle(34, 14, -22, 14, 6, 44);

        // 身体铠甲（金属灰）。
        g.fillStyle(0x5a6a7a, 1);
        g.fillRoundedRect(-20, 10, 40, 52, 4);
        g.fillStyle(0x2a3038, 1);
        g.fillRect(-10, 12, 20, 16); // 胸甲
        g.fillStyle(0x1a1a1a, 1);
        g.fillRect(-8, 44, 16, 18);

        // 斗篷兜帽。
        g.fillStyle(0x2f7d3a, 1);
        g.fillCircle(0, -8, 20);
        g.fillStyle(0x1a1a1a, 1);
        g.fillCircle(0, -4, 12); // 面罩阴影

        // 金属面具（银色）。
        g.fillStyle(0xc8d0d8, 1);
        g.fillRect(-9, -14, 18, 10); // 面具
        g.fillStyle(0x1a1a1a, 1);
        g.fillRect(-5, -10, 10, 4);  // 眼睛缝隙
        g.fillRect(-7, -6, 2, 4);   // 鼻梁
        g.fillRect(5, -6, 2, 4);

        // 手臂（金属）。
        g.fillStyle(0x7a8a9a, 1);
        g.fillRect(-32, 20, 14, 32);
        g.fillRect(18, 20, 14, 32);
        g.fillStyle(0x4a5a6a, 1);
        g.fillRect(-32, 50, 14, 10);
        g.fillRect(18, 50, 14, 10);

        // 腿。
        g.fillStyle(0x4a5a6a, 1);
        g.fillRect(-10, 60, 14, 30);
        g.fillRect(-4, 60, 14, 30);
        g.fillStyle(0x2a3038, 1);
        g.fillRect(-10, 88, 14, 8);
        g.fillRect(-4, 88, 14, 8);

        container.add(g);
        container.role = 'doom';
        container.hitbox = null;
        container.tx = null;
        return container;
    }

    privateHitbox (actor) {
        const mv = MOVES[actor.moveKey] || {};
        const w = Math.min(mv.reach || 60, 220);
        const cx = actor.x + (actor.facing * w / 2);
        const cy = actor.y - 8;
        return new Phaser.Geom.Rectangle(cx - w / 2, cy - 34, w, 68);
    }

    updateAllBars () {
        const tPct = this.thorHp / FIGHTERS.thor.maxHealth;
        const dPct = this.doomHp / FIGHTERS.doom.maxHealth;
        this.p1Fill.scaleX = Phaser.Math.Clamp(tPct, 0, 1);
        this.p1Fill.fillColor = 0x4fc3ff;
        this.p2Fill.scaleX = Phaser.Math.Clamp(dPct, 0, 1);
        this.p2Fill.fillColor = dPct < 0.28 ? PALETTE.hpFillLow : PALETTE.hpFill;
        this.p1HpText.setText(`${Math.max(0, Math.round(this.thorHp))} / ${FIGHTERS.thor.maxHealth}`);
        this.p2HpText.setText(`${Math.max(0, Math.round(this.doomHp))} / ${FIGHTERS.doom.maxHealth}`);

        const tSPct = Phaser.Math.Clamp(this.thorStamina / FIGHTERS.thor.maxStamina, 0, 1);
        const dSPct = Phaser.Math.Clamp(this.doomStamina / FIGHTERS.doom.maxStamina, 0, 1);
        this.p1StaFill.scaleX = Phaser.Math.Clamp(tSPct, 0, 1);
        this.p1StaFill.fillColor = tSPct <= 0 ? 0xff5555 : 0x4aa3ff;
        this.p2StaFill.scaleX = Phaser.Math.Clamp(dSPct, 0, 1);
        this.p2StaFill.fillColor = dSPct <= 0 ? 0xff5555 : 0x4aa3ff;

        const tEPct = Phaser.Math.Clamp(this.thorEnergy / FIGHTERS.thor.maxEnergy, 0, 1);
        const dEPct = Phaser.Math.Clamp(this.doomEnergy / FIGHTERS.doom.maxEnergy, 0, 1);
        this.p1EnFill.scaleX = Phaser.Math.Clamp(tEPct, 0, 1);
        this.p2EnFill.scaleX = Phaser.Math.Clamp(dEPct, 0, 1);

        const thorReady = this.thorEnergy >= FIGHTERS.thor.maxEnergy && !this.thor.attacking && this.thor.hpStun <= 0 && this.thor.recoil <= 0;
        const doomReady = this.doomEnergy >= FIGHTERS.doom.maxEnergy && !this.doom.attacking && this.doom.hpStun <= 0 && this.doom.recoil <= 0;
        const readyHint = (thorReady && doomReady)
            ? 'Energy full: press I (P1) / 5 (P2) for the special ｜ 能量满：按 I / 5 可放必杀（积木“闪电攻击”随时可用）'
            : thorReady
                ? 'Energy full: press I for the special ｜ 能量满：按 I 可放必杀（积木“闪电攻击”随时可用）'
                : doomReady
                    ? 'Energy full: press 5 for the special ｜ 能量满：按 5 可放必杀（积木“闪电攻击”随时可用）'
                    : '';
        this.specialHint.setText(readyHint).setAlpha(thorReady || doomReady ? 1 : 0);
    }

    hurtBox (actor) {
        return new Phaser.Geom.Rectangle(actor.x - 26, actor.y - 32, 52, 64);
    }

    checkEnd () {
        if (this.result) return;
        if (this.thorHp <= 0 || this.doomHp <= 0 || this.roundTimer <= 0) {
            const thorDead = this.thorHp <= 0;
            const doomDead = this.doomHp <= 0;
            if (thorDead || doomDead) gameBridge.emit('koVideo');
            if (thorDead && doomDead) {
                this.showResult('DOUBLE K.O.', PALETTE.mkGold, 'draw');
            } else if (doomDead) {
                this.showResult(this.thorHp === FIGHTERS.thor.maxHealth ? 'FLAWLESS VICTORY' : 'K.O.', PALETTE.mkGold, 'thor');
                sfx.win();
            } else if (thorDead) {
                this.showResult('K.O.', PALETTE.mkRed, 'doom');
            } else if (this.thorHp > this.doomHp) {
                this.showResult('TIME UP · THOR WINS', PALETTE.mkGold, 'thor');
            } else if (this.doomHp > this.thorHp) {
                this.showResult('TIME UP · DOOM WINS', PALETTE.mkRed, 'doom');
            } else {
                this.showResult('TIME UP · DRAW', PALETTE.mkGold, 'draw');
            }
        }
    }

    doThorMove (moveKey, force = false) {
        if (this.paused) return;
        if (!force && (this.thor.hpStun > 0 || this.thor.recoil > 0)) return;
        if (!force && this.thor.coolDown > 0) return;
        if (force) { this.thor.hpStun = 0; this.thor.recoil = 0; }
        this.thor.programStrike = !!force;
        const mv = MOVES[moveKey];
        if (!mv) return;
        if (force && !mv.projectile) {
            const reach = Math.min(mv.reach || 120, 220);
            this.thor.facing = this.doom.x >= this.thor.x ? 1 : -1;
            if (Math.abs(this.thor.x - this.doom.x) > reach - 60) {
                const desired = this.doom.x - this.thor.facing * (reach - 70);
                this.thor.x = Phaser.Math.Clamp(desired, 90, this.w - 90);
                this.thor.setPosition(this.thor.x, this.thor.y);
            }
        }
        this.thor.attacking = true;
        this.thor.attackTimer = mv.windup + mv.active;
        this.thor.moveKey = moveKey;
        this.thor.hitRegistered = false;
        this.thor.coolDown = mv.cooldown;
        if (moveKey === 'lightPunch') sfx.punch();
        else if (moveKey === 'heavyPunch') sfx.heavy();
        else if (moveKey === 'kick') sfx.kick();
        else if (moveKey === 'hammerThrow') sfx.hammer();
        else if (moveKey === 'lightning') sfx.lightning();
        if (moveKey === 'hammerThrow') this.scheduleProjectile('hammer', this.thor, this.doom, mv.windup);
        else if (moveKey === 'lightning') this.scheduleProjectile('lightning', this.thor, this.doom, mv.windup);
    }

    doThorGuard (on) {
        this.thorBlocking = on;
        this.thor.blocking = on;
        if (on) this.thor.blockTimer = 650;
    }

    scheduleProjectile (kind, attacker, victim, windup) {
        attacker.hitRegistered = true; // 该招伤害由投射物/闪电结算，跳过近身判定
        const delay = Math.max(120, (windup || 380) * 0.7);
        this.time.delayedCall(delay, () => {
            if (this.result || this.phase !== 'fight') return;
            if (kind === 'hammer') this.launchHammer(attacker, victim);
            else this.strikeLightning(attacker, victim);
        });
    }

    setHammerVisible (visible) {
        if (this._thorHammer) this._thorHammer.setVisible(visible);
    }

    makeHammerGraphic () {
        const c = this.add.container(0, 0);
        const g = this.add.graphics();
        g.fillStyle(0x5d4037, 1); g.fillRoundedRect(-4, -8, 8, 58, 2);
        g.fillStyle(0x8a97a6, 1); g.fillRoundedRect(-24, 44, 48, 22, 5);
        g.fillStyle(0x6f7c8a, 1); g.fillRect(-24, 44, 48, 6);
        g.fillStyle(0xb7c2cf, 1); g.fillRect(-2, 44, 4, 22);
        c.add(g);
        return c;
    }

    launchHammer (attacker, victim) {
        const startX = attacker.x + attacker.facing * 34;
        const startY = attacker.y - 74;
        if (attacker === this.thor) this.setHammerVisible(false);
        const proj = this.makeHammerGraphic().setDepth(125);
        proj.setPosition(startX, startY).setScale(0.95);
        const targetX = victim.x;
        const targetY = victim.y - 66;
        this.tweens.add({targets: proj, x: targetX, y: targetY, duration: 300, ease: 'Quad.easeIn',
            onUpdate: () => { proj.rotation += 0.5; },
            onComplete: () => {
                this.hammerImpact(victim);
                this.tweens.add({targets: proj,
                    x: attacker.x + attacker.facing * 20, y: attacker.y - 66, duration: 360, ease: 'Quad.easeOut',
                    onUpdate: () => { proj.rotation += 0.6; },
                    onComplete: () => {
                        proj.destroy();
                        if (attacker === this.thor) this.setHammerVisible(true);
                    }
                });
            }
        });
    }

    hammerImpact (victim) {
        const dmg = (MOVES.hammerThrow && MOVES.hammerThrow.damage) || 22;
        this.dealProjectileDamage(victim, dmg, 0.3);
        this.hitStopMs = Math.max(this.hitStopMs, 95);
        this.cameras.main.shake(150, 0.009);
        this.spawnHitSpark(victim.x, victim.y - 70, 0x9fe8ff);
        this.comboBump(victim);
    }

    strikeLightning (attacker, victim) {
        const tx = victim.x;
        const flash = this.add.rectangle(this.w / 2, this.h / 2, this.w, this.h, 0xcfe9ff, 0).setDepth(150);
        this.tweens.add({targets: flash, alpha: {from: 0.55, to: 0}, duration: 280, onComplete: () => flash.destroy()});
        const bolt = this.add.graphics().setDepth(151);
        const drawBolt = () => {
            bolt.clear();
            const pts = [];
            let x = tx, y = 0;
            pts.push([x, y]);
            while (y < victim.y - 50) { x += Phaser.Math.Between(-26, 26); y += Phaser.Math.Between(26, 46); pts.push([x, y]); }
            pts.push([tx, victim.y - 34]);
            const stroke = (w, col, alpha) => {
                bolt.lineStyle(w, col, alpha);
                bolt.beginPath(); bolt.moveTo(pts[0][0], pts[0][1]);
                for (let i = 1; i < pts.length; i++) bolt.lineTo(pts[i][0], pts[i][1]);
                bolt.strokePath();
            };
            stroke(10, 0x6fb6ff, 0.45);
            stroke(4, 0xffffff, 1);
        };
        drawBolt();
        this.time.delayedCall(70, drawBolt);
        this.time.delayedCall(150, drawBolt);
        this.time.delayedCall(260, () => bolt.destroy());

        const dmg = (MOVES.lightning && MOVES.lightning.damage) || 30;
        this.dealProjectileDamage(victim, dmg, 0.5);
        this.hitStopMs = Math.max(this.hitStopMs, 130);
        this.cameras.main.shake(220, 0.014);
        for (let i = 0; i < 3; i++) this.spawnHitSpark(victim.x + Phaser.Math.Between(-30, 30), victim.y - 80 + Phaser.Math.Between(-20, 20), 0xbfe4ff);
        this.comboBump(victim);
    }

    dealProjectileDamage (victim, dmg, blockMult) {
        if ((victim.invuln || 0) > 0) return;
        const staKey = victim === this.thor ? 'thorStamina' : 'doomStamina';
        const guard = victim.blocking && this[staKey] > 0;
        const real = guard ? Math.max(1, Math.round(dmg * blockMult)) : dmg;
        if (guard) {
            this[staKey] = Math.max(0, this[staKey] - STAMINA.blockHitCost);
            sfx.block();
        } else {
            sfx.hit();
        }
        if (victim === this.thor) this.thorHp = Math.max(0, this.thorHp - real);
        else this.doomHp = Math.max(0, this.doomHp - real);
        const vKey = victim === this.thor ? 'thorEnergy' : 'doomEnergy';
        this[vKey] = Phaser.Math.Clamp(this[vKey] + ENERGY.gainReceived, 0, FIGHTERS.thor.maxEnergy);
        if (!(victim === this.thor && this.thor.programStrike && this.thor.attacking)) {
            victim.recoil = Math.max(victim.recoil || 0, 200);
            victim.recoilDir = -(victim.facing || 1);
        }
        this.updateAllBars();
        this.checkEnd();
    }

    comboBump (victim) {
        const owner = victim === this.thor ? this.doom : this.thor;
        const nowMs = this.time.now;
        if (this.comboOwner === owner && nowMs - this.comboAt < 1300) this.comboCount += 1;
        else { this.comboOwner = owner; this.comboCount = 1; }
        this.comboAt = nowMs;
        if (this.comboCount >= 2) this.showCombo();
    }

    aiUpdate (dt) {
        this.aiAcc += dt;
        if (this.aiAcc < AI.decisionInterval) return;
        this.aiAcc = 0;
        const d = Phaser.Math.Distance.Between(
            this.thor.x, this.thor.y, this.doom.x, this.doom.y
        );
        const healthGap = this.doomHp - this.thorHp;
        const ahead = healthGap > AI.retreatHealthGap;

        if (this.thor.attacking && d < 320 && this.doom.coolDown <= 0 && Math.random() < AI.guardChanceBase * 0.4) {
            this.doomBlocking = true;
            this.doom.blocking = true;
            this.doom.blockTimer = 240;
            this.doom.coolDown = 650;
            return;
        }

        const roll = Math.random();
        const canAttack = this.doom.coolDown <= 0;
        const reachMargin = AI.attackRange - 55;
        const energyFull = this.doomEnergy >= FIGHTERS.doom.maxEnergy;
        // 能量未满时不会用“闪电必杀”，改用常规招式。
        const pickMove = () => {
            const keys = energyFull ? Object.keys(MOVES) : Object.keys(MOVES).filter(k => k !== 'lightning');
            return keys[Phaser.Math.Between(0, keys.length - 1)];
        };

        if (d < AI.attackRange && canAttack && roll < AI.aggressionMax) {
            this.doomMove(pickMove());
            this.doomBlocking = false;
            this.doom.blocking = false;
        } else if (ahead && d > AI.approachRange && roll < 0.45) {
            this.doom.vx = this.doom.facing * -FIGHTERS.doom.walkSpeed;
        } else if (d > reachMargin) {
            this.doomBlocking = false;
            this.doom.blocking = false;
            const targetX = this.thor.x - this.doom.facing * reachMargin;
            const dir = targetX > this.doom.x ? 1 : -1;
            if (Math.abs(targetX - this.doom.x) > 30) this.doom.vx = dir * FIGHTERS.doom.walkSpeed;
            else this.doom.vx = 0;
        } else {
            this.doom.vx = 0;
            if (canAttack && roll < AI.aggressionMin) {
                this.doomMove(pickMove());
            }
        }
    }

    doomMove (moveKey) {
        if (this.paused || this.doom.hpStun > 0 || this.doom.recoil > 0) return;
        if (this.doom.coolDown > 0) return;
        const mv = MOVES[moveKey];
        if (!mv) return;
        this.doom.attacking = true;
        this.doom.attackTimer = mv.windup + mv.active;
        this.doom.moveKey = moveKey;
        this.doom.hitRegistered = false;
        this.doom.coolDown = mv.cooldown;
        if (moveKey === 'hammerThrow') this.scheduleProjectile('hammer', this.doom, this.thor, mv.windup);
        else if (moveKey === 'lightning') this.scheduleProjectile('lightning', this.doom, this.thor, mv.windup);
    }

    update (t, dt) {
        if (this.phase === 'banner') return;

        // 顿帧（hit-stop）：命中瞬间短暂冻结双方物理与判定，强化打击感。
        if (this.hitStopMs > 0) {
            this.hitStopMs -= dt;
            this.animateFigure(this.thor);
            this.animateFigure(this.doom);
            return;
        }

        if (this.phase === 'fight') {
            if (!this.paused) {
                this.timerAcc += dt;
                while (this.timerAcc >= 1000) {
                    this.timerAcc -= 1000;
                    this.roundTimer = Math.max(0, this.roundTimer - 1);
                    this.timerText.setText(`TIME ${this.roundTimer}`);
                }
            }
            this.checkEnd();
        }

        // 双方攻击冷却与耐力/能量恢复每帧递减/恢复。
        this.thor.coolDown = Math.max(0, this.thor.coolDown - dt);
        this.doom.coolDown = Math.max(0, this.doom.coolDown - dt);
        this.thorStamina = Phaser.Math.Clamp(this.thorStamina + STAMINA.regenPerMs * dt, 0, FIGHTERS.thor.maxStamina);
        this.doomStamina = Phaser.Math.Clamp(this.doomStamina + STAMINA.regenPerMs * dt, 0, FIGHTERS.doom.maxStamina);

        if (this.phase === 'fight') this.handleInput(dt);
        // 战斗双方始终面对面。
        this.thor.facing = this.doom.x >= this.thor.x ? 1 : -1;
        this.doom.facing = this.thor.x >= this.doom.x ? 1 : -1;

        // 连击计数超时淡出。
        if (this.comboCount >= 2 && this.time.now - this.comboAt > 1300) {
            this.comboCount = 0;
            this.comboText.setAlpha(0);
        }

        while (this.commands.length) {
            const {cmd, data} = this.commands.shift();
            if (cmd === 'moveForward') {
                const d = (data && data.distance) || 60;
                const maxX = this.doom.x - 140;
                this.thor.tx = Phaser.Math.Clamp(this.thor.x + d, 90, Math.max(90, maxX));
            } else if (cmd === 'moveBackward') {
                const d = (data && data.distance) || 60;
                this.thor.tx = Phaser.Math.Clamp(this.thor.x - d, 90, this.w - 90);
            } else if (cmd === 'jump') {
                if (this.thor.onGround) this.thor.vy = FIGHTERS.thor.jumpVelocity;
            } else if (cmd === 'dash') {
                this.thor.vx = this.thor.facing * FIGHTERS.thor.dashSpeed * 1.6;
                this.thor.dashTimer = 220;
            } else if (cmd === 'lightPunch') this.doThorMove('lightPunch', true);
            else if (cmd === 'heavyPunch') this.doThorMove('heavyPunch', true);
            else if (cmd === 'kick') this.doThorMove('kick', true);
            else if (cmd === 'hammerThrow') this.doThorMove('hammerThrow', true);
            else if (cmd === 'lightning') this.doThorMove('lightning', true);
            else if (cmd === 'block') this.doThorGuard(true);
            else if (cmd === 'dodge') {
                this.thor.vx = -this.thor.facing * FIGHTERS.thor.dashSpeed * 1.5;
                this.thor.invuln = 340;
                this.thor.dashTimer = 240;
            }
        }

        this.aiUpdate(dt);
        if (this.paused) {
            this.thor.scaleX = this.thor.facing < 0 ? -1 : 1;
            this.doom.scaleX = this.doom.facing < 0 ? -1 : 1;
            this.hbGraphics.clear();
            return;
        }
        this.updateActor(this.thor, FIGHTERS.thor, dt);
        this.updateActor(this.doom, FIGHTERS.doom, dt);

        if (this.thor.attacking && !this.thor.hitRegistered) {
            if (this.resolveAttack(this.thor, this.doom)) this.thor.hitRegistered = true;
        }
        if (this.doom.attacking && !this.doom.hitRegistered) {
            if (this.resolveAttack(this.doom, this.thor)) this.doom.hitRegistered = true;
        }

        this.thor.setPosition(this.thor.x, this.thor.y);
        this.doom.setPosition(this.doom.x, this.doom.y);
        this.thor.scaleX = this.thor.facing < 0 ? -1 : 1;
        this.doom.scaleX = this.doom.facing < 0 ? -1 : 1;

        this.animateFigure(this.thor);
        this.animateFigure(this.doom);

        // 命中框不再绘制边框（原先攻击时会闪现黄/紫描边，肉眼观感差）。
        this.hbGraphics.clear();
    }

    handleInput (dt) {
        this._inputCalls = (this._inputCalls || 0) + 1;
        const k1 = this.keys.p1;
        const k2 = this.keys.p2;
        const phasing = actor => (actor.hpStun || 0) <= 0 && (actor.recoil || 0) <= 0;

        // P1 移动与格挡（持续状态）。
        this.p1MoveDir = 0;
        if (phasing(this.thor)) {
            if (k1.A.isDown) { this.p1MoveDir = -1; this.thor.facing = -1; }
            else if (k1.D.isDown) { this.p1MoveDir = 1; this.thor.facing = 1; }
            if (k1.S.isDown) this.thor.blockTimer = 260;
            this.thor.blocking = k1.S.isDown || this.thor.blockTimer > 0;
        } else {
            this.thor.blocking = false;
        }
        if (this.thor.dashTimer > 0) this.thor.dashTimer -= dt;
        else this.thor.vx = this.p1MoveDir * FIGHTERS.thor.walkSpeed;

        // P2 移动与格挡。
        this.p2MoveDir = 0;
        if (phasing(this.doom)) {
            if (k2.LEFT.isDown) { this.p2MoveDir = -1; this.doom.facing = -1; }
            else if (k2.RIGHT.isDown) { this.p2MoveDir = 1; this.doom.facing = 1; }
            if (k2.DOWN.isDown) this.doom.blockTimer = 260;
            this.doom.blocking = k2.DOWN.isDown || this.doom.blockTimer > 0;
        } else {
            this.doom.blocking = false;
        }
        if (this.doom.dashTimer > 0) this.doom.dashTimer -= dt;
        else this.doom.vx = this.p2MoveDir * FIGHTERS.doom.walkSpeed;

        // 跳跃（单次触发）。
        if (phasing(this.thor) && Phaser.Input.Keyboard.JustDown(k1.W) && this.thor.onGround) {
            this.thor.vy = FIGHTERS.thor.jumpVelocity;
        }
        if (phasing(this.doom) && Phaser.Input.Keyboard.JustDown(k2.UP) && this.doom.onGround) {
            this.doom.vy = FIGHTERS.doom.jumpVelocity;
        }

        // P1 出招（单次触发）。
        if (phasing(this.thor)) {
            if (Phaser.Input.Keyboard.JustDown(k1.J)) this.doThorMove('lightPunch');
            else if (Phaser.Input.Keyboard.JustDown(k1.K)) this.doThorMove('heavyPunch');
            else if (Phaser.Input.Keyboard.JustDown(k1.L)) this.doThorMove('kick');
            else if (Phaser.Input.Keyboard.JustDown(k1.U)) this.doThorMove('hammerThrow');
            else if (Phaser.Input.Keyboard.JustDown(k1.I)) this.doThorMove('lightning');
        }

        // P2 出招。
        if (phasing(this.doom)) {
            if (Phaser.Input.Keyboard.JustDown(k2.ONE)) this.doomMove('lightPunch');
            else if (Phaser.Input.Keyboard.JustDown(k2.TWO)) this.doomMove('heavyPunch');
            else if (Phaser.Input.Keyboard.JustDown(k2.THREE)) this.doomMove('kick');
            else if (Phaser.Input.Keyboard.JustDown(k2.FOUR)) this.doomMove('hammerThrow');
            else if (Phaser.Input.Keyboard.JustDown(k2.FIVE)) this.doomMove('lightning');
        }
    }

    updateActor (actor, cfg, dt) {
        if (actor.recoil > 0) {
            actor.recoil -= dt;
            actor.x += actor.recoilDir * 3.2;
            actor.hpStun = Math.max(0, actor.hpStun - dt);
            actor.blocking = false;
            actor.blockTimer = 0;
            actor.attacking = false;
            actor.hitbox = null;
            return;
        }
        if (actor.hpStun > 0) {
            actor.hpStun = Math.max(0, actor.hpStun - dt);
            actor.blocking = false;
            actor.blockTimer = Math.max(0, actor.blockTimer - dt);
            actor.attacking = false;
            actor.hitbox = null;
            return;
        }

        // 朝显式目标移动（前进/后退积木）。
        if (actor.tx != null) {
            const dx = actor.tx - actor.x;
            if (Math.abs(dx) <= cfg.walkSpeed) {
                actor.x = actor.tx;
                actor.tx = null;
            } else {
                actor.x += Math.sign(dx) * cfg.walkSpeed;
            }
        }

        const groundY = this.h * 0.82;
        actor.vy = (actor.vy || 0) + cfg.gravity;
        actor.x += (actor.vx || 0);
        actor.y += (actor.vy || 0);
        if (actor.y >= groundY) {
            actor.y = groundY;
            actor.vy = 0;
            actor.onGround = true;
        } else {
            actor.onGround = false;
        }

        if (actor.vx) actor.vx *= 0.92;
        if (Math.abs(actor.vx) < 0.05) actor.vx = 0;

        actor.x = Phaser.Math.Clamp(actor.x, 90, this.w - 90);

        if (actor.attacking) {
            actor.attackTimer -= dt;
            if (actor.attackTimer <= 0) {
                actor.attacking = false;
                actor.hitbox = null;
                actor.vx = 0;
            }
        }

        if (actor.blockTimer > 0) {
            actor.blockTimer -= dt;
            if (actor.blockTimer <= 0) { actor.blocking = false; }
        }
        if (actor.invuln) actor.invuln = Math.max(0, actor.invuln - dt);
    }

    resolveAttack (attacker, victim) {
        const hb = this.hurtBox(victim);
        const hit = Phaser.Geom.Intersects.RectangleToRectangle(this.privateHitbox(attacker), hb);
        if (!hit) return false;
        if ((victim.invuln || 0) > 0) return false;

        const mv = MOVES[attacker.moveKey];
        if (!mv || attacker.attackTimer > mv.active) return false;
        const dmg = mv ? mv.damage : 6;
        const canBlock = victim.blocking && !!mv && (victim === this.thor ? this.thorStamina : this.doomStamina) > 0;
        const guard = canBlock;
        let realDmg = dmg;
        const pierce = attacker === this.thor && attacker.programStrike;
        if (guard && !pierce) {
            const mult = mv ? mv.blockMultiplier : 0.2;
            realDmg = Math.max(1, Math.round(dmg * mult));
            const staminaKey = victim === this.thor ? 'thorStamina' : 'doomStamina';
            this[staminaKey] = Math.max(0, this[staminaKey] - STAMINA.blockHitCost);
            sfx.block();
        } else {
            sfx.hit();
        }

        const aEnergyKey = attacker === this.thor ? 'thorEnergy' : 'doomEnergy';
        const vEnergyKey = victim === this.thor ? 'thorEnergy' : 'doomEnergy';
        this[aEnergyKey] = Phaser.Math.Clamp(this[aEnergyKey] + ENERGY.gainHit, 0, FIGHTERS.thor.maxEnergy);
        this[vEnergyKey] = Phaser.Math.Clamp(this[vEnergyKey] + ENERGY.gainReceived, 0, FIGHTERS.thor.maxEnergy);

        // 打击感：顿帧 + 震屏。
        const heavy = attacker.moveKey === 'heavyPunch' || attacker.moveKey === 'lightning';
        this.hitStopMs = Math.max(this.hitStopMs, heavy ? 110 : guard ? 40 : 70);
        this.cameras.main.shake(heavy ? 160 : 110, heavy ? 0.010 : 0.006);

        // 连击计数：同一攻击者在窗口期内连续命中则累加。
        const nowMs = this.time.now;
        if (this.comboOwner === attacker && nowMs - this.comboAt < 1300 && !guard) {
            this.comboCount += 1;
        } else {
            this.comboOwner = attacker;
            this.comboCount = guard ? 0 : 1;
        }
        this.comboAt = nowMs;
        if (this.comboCount >= 2) this.showCombo();

        if (victim === this.thor) {
            this.applyThorDamage(realDmg, guard, mv);
        } else {
            this.applyDoomDamage(realDmg, guard, mv);
        }

        return true;
    }

    applyThorDamage (damage, guard, mv) {
        if (guard) {
            this.thorHp = Math.max(0, this.thorHp - damage);
            this.thorBlocking = true;
            this.thor.blocking = true;
            this.thor.blockTimer = 260;
        } else {
            this.thorHp = Math.max(0, this.thorHp - damage);
            if (this.thorStamina <= 0) {
                this.thor.hpStun = Math.max(this.thor.hpStun, STAMINA.guardBreakStunMs);
                this.thor.recoil = Math.max(this.thor.recoil, 300);
            }
        }
        this.updateAllBars();
        if (!guard && !(this.thor.programStrike && this.thor.attacking)) {
            this.thor.hpStun = Math.max(this.thor.hpStun, mv ? mv.hitstun : 260);
            this.thor.recoil = Math.max(this.thor.recoil, mv ? mv.recoilMs : 180);
            this.thor.recoilDir = -this.thor.facing;
        }
        this.spawnHitSpark(this.thor.x, this.thor.y - 70, guard ? 0x66ccff : 0xffdd55);
        this.checkEnd();
    }

    applyDoomDamage (damage, guard, mv) {
        if (guard) {
            this.doomHp = Math.max(0, this.doomHp - damage);
            this.doomBlocking = true;
            this.doom.blocking = true;
            this.doom.blockTimer = 260;
        } else {
            this.doomHp = Math.max(0, this.doomHp - damage);
            if (this.doomStamina <= 0) {
                this.doom.hpStun = Math.max(this.doom.hpStun, STAMINA.guardBreakStunMs);
                this.doom.recoil = Math.max(this.doom.recoil, 300);
            }
        }
        this.updateAllBars();
        if (!guard) {
            this.doom.hpStun = Math.max(this.doom.hpStun, mv ? mv.hitstun : 260);
            this.doom.recoil = Math.max(this.doom.recoil, mv ? mv.recoilMs : 180);
            this.doom.recoilDir = -this.doom.facing;
        }
        this.spawnHitSpark(this.doom.x, this.doom.y - 70, guard ? 0x66ccff : 0xffdd55);
        this.checkEnd();
    }

    showBanner (text, color, ms, onEnd) {
        this.banner.setText(text).setColor(color).setAlpha(0);
        this.subBanner.setAlpha(0);
        this.tweens.add({
            targets: this.banner, alpha: 1, duration: 260, yoyo: true, repeat: 1,
            hold: Math.max(0, ms - 520), onComplete: onEnd
        });
    }

    showResult (text, color, winner) {
        this.result = winner;
        this.phase = 'gameover';
        this.paused = true;
        this.tweens.killTweensOf([this.banner, this.subBanner]);
        this.banner.setText(text).setColor(color).setAlpha(0);
        this.subBanner.setText('点击“重新开始”按钮，或重新运行积木程序').setAlpha(0);
        this.tweens.add({
            targets: this.banner, alpha: 1, duration: 300, yoyo: true, repeat: 1,
            hold: ROUND.koBannerMs - 600, onComplete: () => {
                this.subBanner.setAlpha(1);
                sfx.ko();
            }
        });
        sfx.ko();
        gameBridge.emit('fightEnd', {winner});
    }
}
