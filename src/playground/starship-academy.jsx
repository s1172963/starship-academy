import React, {useEffect, useRef, useState, useCallback} from 'react';
import ReactDOM from 'react-dom';
import ScratchBlocks from 'scratch-blocks';

import StarshipGame from '../components/game/starship-game.jsx';
import {blockJson, buildToolbox} from '../lib/starship/block-defs';
import {interpreter} from '../lib/starship/interpreter';
import {gameBridge} from '../lib/starship/bridge';
import {demos} from '../lib/starship/demo-programs';
import {sfx} from '../lib/starship/sound';

import './starship-academy.css';

// Capture runtime errors for automated smoke checks.
window.__SA_ERRORS = [];
window.addEventListener('error', e => window.__SA_ERRORS.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', e => window.__SA_ERRORS.push('promise: ' + String(e.reason)));

const MEDIA = 'static/blocks-media/default/';
// Cinematic intro: real launch video, then cabin view. Sound enabled (no muted).
const INTRO_VIDEOS = {launch: 'assets/launch.mp4', cabin: 'assets/cabin.mp4'};

ScratchBlocks.defineBlocksWithJsonArray(blockJson);

// Bilingual helper: English primary line + small Chinese subtitle.
const Bi = ({en, zh, className}) => (
    <span className={className}>
        <span className="sa-en">{en}</span>
        <span className="sa-zh">{zh}</span>
    </span>
);

const StarshipAcademy = () => {
    const blockArea = useRef(null);
    const workspaceRef = useRef(null);
    const videoRef = useRef(null);
    const pausedRef = useRef(false);
    const modalRef = useRef(null);
    const koTimerRef = useRef(null);
    const [status, setStatus] = useState('Drag blocks into the script area, then press Run.');
    const [activeDemo, setActiveDemo] = useState(null);
    const [introStage, setIntroStage] = useState(null); // 'launch' | 'cabin' | null
    const [showTutorial, setShowTutorial] = useState(false);
    const [showKoVideo, setShowKoVideo] = useState(false);

    useEffect(() => {
        if (!showTutorial) return undefined;
        const modal = modalRef.current;
        const focusables = () => (modal ? Array.from(modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter(el => !el.disabled && el.offsetParent !== null) : []);
        const onKey = e => {
            if (e.key === 'Escape') { setShowTutorial(false); return; }
            if (e.key === 'Tab') {
                const f = focusables();
                if (!f.length) return;
                const firstEl = f[0], lastEl = f[f.length - 1];
                if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
                else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
            }
        };
        window.addEventListener('keydown', onKey);
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const focusTimer = setTimeout(() => {
            const f = focusables();
            if (f[0]) f[0].focus();
        }, 30);
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = prevOverflow;
            clearTimeout(focusTimer);
        };
    }, [showTutorial]);

    useEffect(() => {
        const onFlight = ev => {
            if (ev && ev.cmd === 'starshipFlight') {
                setIntroStage('launch');
                setStatus('Cinematic intro playing… (sound on)');
            }
        };
        const onFightEnd = ev => {
            const w = ev && ev.winner;
            setStatus(w === 'thor' ? 'K.O. — Thor wins! ｜ 战斗结束：雷神获胜'
                : w === 'doom' ? 'K.O. — Doom wins. ｜ 战斗结束：末日博士获胜'
                    : 'Round over — draw. ｜ 平局');
        };
        const onKoVideo = () => {
            if (koTimerRef.current) clearTimeout(koTimerRef.current);
            // Let players see the K.O. moment first, then roll the clip.
            koTimerRef.current = setTimeout(() => {
                koTimerRef.current = null;
                setShowKoVideo(true);
            }, 2000);
        };
        gameBridge.on('command', onFlight);
        gameBridge.on('fightEnd', onFightEnd);
        gameBridge.on('koVideo', onKoVideo);
        return () => {
            if (koTimerRef.current) clearTimeout(koTimerRef.current);
            gameBridge.off('command', onFlight);
            gameBridge.off('fightEnd', onFightEnd);
            gameBridge.off('koVideo', onKoVideo);
        };
    }, []);

    useEffect(() => {
        if (!blockArea.current || workspaceRef.current) return;
        try {
            ScratchBlocks.ScratchMsgs.setLocale('en');
        } catch (e) { /* locale best-effort */ }
        let workspace;
        try {
            workspace = ScratchBlocks.inject(blockArea.current, {
                toolbox: buildToolbox(),
                media: MEDIA,
                grid: {spacing: 32, length: 2, colour: '#334455', snap: true},
                zoom: {controls: true, wheel: true, startScale: 0.8},
                trashcan: true,
                comments: true,
                sounds: false,
                scrollbars: true
            });
        } catch (e) {
            window.__SA_ERR = String(e.message || e);
        }
        if (!workspace) {
            console.error('[StarshipAcademy] blockly inject failed:', window.__SA_ERR);
            return;
        }
        workspaceRef.current = workspace;
        loadDemoXml(workspace, demos[0].xml);
        setActiveDemo(demos[0].id);

        const doResize = () => {
            try {
                if (typeof ScratchBlocks.svgResize === 'function') ScratchBlocks.svgResize(workspace);
            } catch (e) { /* ignore */ }
        };
        const raf1 = requestAnimationFrame(() => requestAnimationFrame(doResize));
        const ro = new ResizeObserver(doResize);
        if (blockArea.current) ro.observe(blockArea.current);
        window.addEventListener('resize', doResize);
        window.__SA_READY = true;
        window.__SA_INFO = {
            blockCount: Object.keys(ScratchBlocks.Blocks).length,
            starBlocks: Object.keys(ScratchBlocks.Blocks).filter(k => k.indexOf('starship') === 0).length,
            toolboxXml: buildToolbox().length
        };
        return () => {
            try { interpreter.stop(); } catch (e) { /* noop */ }
            try { cancelAnimationFrame(raf1); } catch (e) { /* noop */ }
            try { ro.disconnect(); } catch (e) { /* noop */ }
            window.removeEventListener('resize', doResize);
            workspace.dispose();
            workspaceRef.current = null;
        };
    }, []);

    const loadDemoXml = (workspace, xml) => {
        const dom = ScratchBlocks.Xml.textToDom(xml);
        ScratchBlocks.Xml.clearWorkspaceAndLoadFromXml(dom, workspace);
        workspace.render();
    };

    const currentWorkspaceXml = () => {
        const ws = workspaceRef.current;
        if (!ws) return null;
        return ScratchBlocks.Xml.workspaceToDom(ws);
    };

    const runProgram = useCallback(() => {
        const dom = currentWorkspaceXml();
        if (!dom) return;
        const hasHat = !!dom.querySelector('block[type="starship_start"]') || !!dom.querySelector('block[type="starship_flight"]');
        if (!hasHat) {
            setStatus('Please add a "Game Start" hat block first. ｜ 请先放入“游戏开始”帽子积木。');
            return;
        }
        interpreter.stop();
        pausedRef.current = false;
        gameBridge.emit('command', {cmd: 'resume'});
        sfx.menu();
        setStatus('Running… ｜ 运行中：按积木顺序执行。');
        window.__SA_ERRORS = [];
        interpreter.run(dom);
    }, []);

    const finishFlight = useCallback(() => {
        setIntroStage(null);
        setStatus('Intro done. Continue with "Game Start" to fight. ｜ 过场完成，继续进入战斗。');
        gameBridge.emit('flightReady');
    }, []);

    const handleRun = useCallback(() => {
        if (!currentWorkspaceXml()) return;
        // Force-enable audio for the cinematic (browser autoplay policy: needs gesture).
        if (videoRef.current) { try { videoRef.current.muted = false; videoRef.current.volume = 1; } catch (e) {} }
        if (koTimerRef.current) { clearTimeout(koTimerRef.current); koTimerRef.current = null; }
        setShowKoVideo(false);
        runProgram();
    }, [runProgram]);

    const handleIntroEnded = useCallback(() => {
        if (introStage === 'launch') {
            setIntroStage('cabin');
            setStatus('Cabin view… ｜ 舱内视角。');
        } else {
            finishFlight();
        }
    }, [introStage, finishFlight]);

    const handleIntroError = useCallback(() => {
        // If a video fails to load, don't trap the student — advance/exit gracefully.
        if (introStage === 'launch') setIntroStage('cabin');
        else finishFlight();
    }, [introStage, finishFlight]);

    const handleStop = useCallback(() => {
        interpreter.stop();
        if (introStage) {
            setStatus('Intro cannot be skipped. ｜ 过场不能跳过，请等它播完。');
            return;
        }
        pausedRef.current = !pausedRef.current;
        gameBridge.emit('command', {cmd: pausedRef.current ? 'pause' : 'resume'});
        setStatus('Paused. ｜ 已暂停。');
    }, [introStage]);

    const handleRestart = useCallback(() => {
        interpreter.stop();
        pausedRef.current = false;
        if (koTimerRef.current) { clearTimeout(koTimerRef.current); koTimerRef.current = null; }
        setShowKoVideo(false);
        gameBridge.emit('command', {cmd: 'resetFight'});
        gameBridge.emit('command', {cmd: 'resume'});
        setStatus('Fight reset. ｜ 对战已重置。');
    }, []);

    const handleLoadDemo = useCallback(id => {
        const demo = demos.find(d => d.id === id);
        if (!demo || !workspaceRef.current) return;
        interpreter.stop();
        loadDemoXml(workspaceRef.current, demo.xml);
        setActiveDemo(id);
        setStatus(`Loaded: ${demo.nameEn} ｜ 已加载：${demo.nameZh}`);
    }, []);

    return (
        <div className="sa-root">
            <header className="sa-header">
                <div className="sa-title">
                    <span className="sa-logo" aria-hidden="true">★</span>
                    <div>
                        <h1>Starship Academy <span className="sa-h1-zh">· 积木格斗教学平台</span></h1>
                        <p className="sa-sub">Scratch-style block coding · cinematic flight intro · mortal-kombat style duel. Educational demo.</p>
                    </div>
                </div>
                <div className="sa-controls">
                    <button className="sa-btn sa-btn-run" aria-label="Run program" onClick={handleRun}>
                        ▶ Run <span className="sa-btn-zh">运行积木</span>
                    </button>
                    <button className="sa-btn" aria-label="Stop and pause" onClick={handleStop}>
                        ■ Stop <span className="sa-btn-zh">停止</span>
                    </button>
                    <button className="sa-btn" aria-label="Restart fight" onClick={handleRestart}>
                        ↺ Restart <span className="sa-btn-zh">重新开始</span>
                    </button>
                    <button className="sa-btn sa-btn-tut" aria-label="Tutorial" onClick={() => setShowTutorial(true)}>
                        ? Tutorial <span className="sa-btn-zh">教学</span>
                    </button>
                </div>
            </header>

            <main className="sa-main">
                <section className="sa-editor">
                    <div className="sa-editor-head">
                        Blocks &amp; scripts <span className="sa-zh-inline">｜积木 + 脚本区（帽子积木 / C 形嵌套 / 参数输入）</span>
                    </div>
                    <div className="sa-blocks" ref={blockArea} />
                </section>

                <section className="sa-stage">
                    <div className="sa-stage-head">Game screen <span className="sa-zh-inline">｜游戏画面</span></div>
                    <div className="sa-game">
                        <StarshipGame />
                        {introStage && (
                            <div className="sa-cine">
                                <video
                                    key={introStage}
                                    ref={el => {
                                        videoRef.current = el;
                                        if (el) {
                                            el.muted = false;
                                            el.volume = 1;
                                            const p = el.play();
                                            if (p && p.catch) p.catch(() => { el.muted = true; el.play().catch(() => {}); });
                                        }
                                    }}
                                    className="sa-cine-video"
                                    src={INTRO_VIDEOS[introStage]}
                                    autoPlay
                                    playsInline
                                    preload="auto"
                                    onEnded={handleIntroEnded}
                                    onError={handleIntroError}
                                />
                            </div>
                        )}
                        {showKoVideo && (
                            <div className="sa-ko">
                                <video
                                    key="ko"
                                    className="sa-ko-video"
                                    src="assets/ko.mp4"
                                    autoPlay
                                    playsInline
                                    preload="auto"
                                    onEnded={() => setShowKoVideo(false)}
                                    onError={() => setShowKoVideo(false)}
                                    ref={el => {
                                        if (el) {
                                            el.muted = false;
                                            el.volume = 1;
                                            const p = el.play();
                                            if (p && p.catch) p.catch(() => { el.muted = true; el.play().catch(() => {}); });
                                        }
                                    }}
                                />
                            </div>
                        )}
                    </div>
                    <div className="sa-lesson">
                        <div className="sa-status" role="status" aria-live="polite">{status}</div>
                        <div className="sa-demos">
                            <span className="sa-demos-label">Samples <span className="sa-zh-inline">｜示例程序</span></span>
                            {demos.map(d => (
                                <button
                                    key={d.id}
                                    className={`sa-btn sa-btn-demo${activeDemo === d.id ? ' active' : ''}`}
                                    title={d.description}
                                    onClick={() => handleLoadDemo(d.id)}
                                >
                                    {d.nameEn} <span className="sa-btn-zh">{d.nameZh}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </section>
            </main>

            {showTutorial && (
                <div className="sa-modal-backdrop" onClick={() => setShowTutorial(false)}>
                    <div className="sa-modal" ref={modalRef} onClick={e => e.stopPropagation()}>
                        <div className="sa-modal-head">
                            <h2>Tutorial <span className="sa-h1-zh">· 教学</span></h2>
                            <button className="sa-modal-x" onClick={() => setShowTutorial(false)} aria-label="Close">×</button>
                        </div>
                        <ol className="sa-tut-list">
                            <li><b>Cinematic Flight / 星舰试飞</b><br/>
                                A hat block that plays the launch + cabin videos (with sound). The fight waits until it finishes.
                                <span className="sa-zh">单独帽子积木，播放星舰试飞过场（有声音），播完才进入战斗。</span></li>
                            <li><b>Game Start / 游戏开始</b><br/>
                                A hat block that begins the duel immediately.
                                <span className="sa-zh">进入对战的帽子积木，二者相互独立。</span></li>
                            <li><b>Move Forward·Back / 前进·后退</b><br/>
                                Move N steps toward the facing direction.
                                <span className="sa-zh">按 N 步移动角色。</span></li>
                            <li><b>Jump · Dash · Dodge / 跳跃·冲刺·闪避</b><br/>
                                Jump up; dash toward the foe; dodge backwards with brief invulnerability.
                                <span className="sa-zh">跳跃；冲刺向前；闪避后撤并短暂无敌。</span></li>
                            <li><b>Light · Heavy · Kick / 轻拳·重拳·腿击</b><br/>
                                Melee combo with rising damage, wind-up and recovery.
                                <span className="sa-zh">近身连段，伤害递增，含前摇与收招。</span></li>
                            <li><b>Throw Hammer / 投掷雷神之锤</b><br/>
                                A real hammer flies out, hits, spins and returns to the hand.
                                <span className="sa-zh">锤子会真实飞出、命中并旋转飞回手中。</span></li>
                            <li><b>Lightning / 闪电攻击</b><br/>
                                A lightning bolt strikes the opponent with sky flash.
                                <span className="sa-zh">天降闪电劈向对手，全屏闪光。</span></li>
                            <li><b>Block / 格挡</b><br/>
                                Raise guard to reduce damage (needs stamina).
                                <span className="sa-zh">举盾格挡，减免伤害（消耗耐力）。</span></li>
                            <li><b>Combo (C-block) / 连招组合</b><br/>
                                Wrap several moves to fire them in sequence.
                                <span className="sa-zh">把多块招式包进 C 形块，按顺序连招。</span></li>
                            <li><b>Control / 控制</b><br/>
                                Wait N seconds · Repeat N · Forever · If touching foe · If foe blocking.
                                <span className="sa-zh">等待 N 秒 · 重复 N 次 · 直到停止 · 如果碰到对手 · 如果对方格挡。</span></li>
                        </ol>
                        <p className="sa-tut-foot">Tip: start with the Simple sample, then try the Advanced sample to see a full KO combo. ｜ 提示：先用“简单示例”，再试“进阶示例”看完整 KO。</p>
                    </div>
                </div>
            )}
        </div>
    );
};

const appTarget = document.createElement('div');
document.body.appendChild(appTarget);
ReactDOM.render(<StarshipAcademy />, appTarget);
