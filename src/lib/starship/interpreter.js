// Workspace interpreter: turns the scratch-blocks XML tree into a sequence of
// game commands pushed over gameBridge. Scratch semantics: top-level stacks
// run in order, C-wraps nest, wait pauses execution.
//
// A run token guards against overlapping runs: when a new run starts, any
// still-pending older run (e.g. awaiting the fight to begin) stops cleanly.
import {gameBridge} from './bridge.js';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const clampWaitMs = sec => {
    const s = Number.isFinite(sec) ? sec : 1;
    return Math.min(60000, Math.max(0, s * 1000));
};

const directChildren = (el, tag) => {
    if (!el || !el.children) return [];
    return Array.from(el.children).filter(c => c.tagName && c.tagName.toLowerCase() === tag);
};

const inputValue = (block, name) => {
    const input = directChildren(block, 'value').find(e => e.getAttribute('name') === name);
    if (!input) return null;
    const field = input.querySelector('field');
    if (!field) return null;
    return Number(field.textContent) || 0;
};

const statements = (block, name) => {
    const input = directChildren(block, 'statement').find(e => e.getAttribute('name') === name);
    if (!input) return [];
    const first = directChildren(input, 'block')[0];
    return first ? [first] : [];
};

const nextBlock = block => {
    const next = directChildren(block, 'next')[0];
    if (!next) return null;
    return directChildren(next, 'block')[0] || null;
};

const numberValue = (block, name, fallback = 0) => {
    const v = inputValue(block, name);
    return v == null ? fallback : v;
};

export class StarshipInterpreter {
    constructor () {
        this.running = false;
        this.stopped = false;
        this.runId = 0;
        this.currentPromise = Promise.resolve();
    }

    stop () {
        this.stopped = true;
        this.runId++;
    }

    run (workspace) {
        this.stopped = false;
        this.running = true;
        this.runId++;
        const id = this.runId;
        this.currentPromise = this.executeStack(workspace, id);
        return this.currentPromise;
    }

    isStale (id) {
        return this.stopped || id !== this.runId;
    }

    async executeStack (workspace, id) {
        const dom = workspace;
        const root = dom.querySelector && dom.querySelector('xml') ? dom.querySelector('xml') : dom;
        const blocks = Array.from(root.children).filter(b => b.tagName.toLowerCase() === 'block');
        for (const block of blocks) {
            if (this.isStale(id)) break;
            await this.runBlock(block, id);
        }
        if (id === this.runId) this.running = false;
    }

    async runBlock (block, id) {
        if (this.isStale(id)) return;
        const type = block.getAttribute('type');
        const emit = (cmd, data) => gameBridge.emit('command', {cmd, data});
        try {
            switch (type) {
            case 'starship_flight': {
                emit('starshipFlight');
                await new Promise(resolve => {
                    let settled = false;
                    const finish = () => {
                        if (settled) return;
                        settled = true;
                        gameBridge.removeListener('flightReady', finish);
                        resolve();
                    };
                    gameBridge.once('flightReady', finish);
                    // Safety: never hang forever if the intro video stalls or is blocked.
                    setTimeout(finish, 22000);
                });
                break;
            }
            case 'starship_start': {
                emit('startGame');
                // 等待战斗进入可交互阶段；若已处于战斗中则直接继续（避免反复运行时挂死）。
                await new Promise(resolve => {
                    let settled = false;
                    const finish = () => {
                        if (settled) return;
                        settled = true;
                        gameBridge.removeListener('fightReady', finish);
                        resolve();
                    };
                    const check = () => {
                        try {
                            const st = gameBridge.readState ? gameBridge.readState() : null;
                            if (st && st.phase === 'fight') { finish(); return; }
                        } catch (e) {}
                        if (settled) return;
                        timer = setTimeout(check, 100);
                    };
                    let timer;
                    gameBridge.once('fightReady', finish);
                    check();
                    setTimeout(finish, 16000);
                });
                break;
            }
            case 'starship_move_forward': {
                const fdist = numberValue(block, 'DISTANCE', 60);
                emit('moveForward', {distance: fdist});
                await sleep(Math.min(1500, fdist * 5));
                break;
            }
            case 'starship_move_backward': {
                const bdist = numberValue(block, 'DISTANCE', 60);
                emit('moveBackward', {distance: bdist});
                await sleep(Math.min(1500, bdist * 5));
                break;
            }
            case 'starship_jump':
                emit('jump');
                break;
            case 'starship_dash':
                emit('dash');
                break;
            case 'starship_light_punch':
                emit('lightPunch');
                await sleep(600);
                break;
            case 'starship_heavy_punch':
                emit('heavyPunch');
                await sleep(850);
                break;
            case 'starship_kick':
                emit('kick');
                await sleep(750);
                break;
            case 'starship_hammer_throw':
                emit('hammerThrow');
                await sleep(1150);
                break;
            case 'starship_lightning':
                emit('lightning');
                await sleep(1350);
                break;
            case 'starship_block':
                emit('block');
                await sleep(500);
                break;
            case 'starship_dodge':
                emit('dodge');
                await sleep(320);
                break;
            case 'starship_wait':
                await sleep(clampWaitMs(numberValue(block, 'SECONDS', 1)));
                break;
            case 'starship_combo':
            case 'starship_repeat':
            case 'starship_forever':
            case 'starship_if_touching':
            case 'starship_if_opponent_blocking': {
                const bodyName = type === 'starship_combo' ? 'MOVES' : 'DO';
                const body = statements(block, bodyName);
                if (type === 'starship_repeat') {
                    const times = Math.min(1000, Math.max(1, Math.floor(numberValue(block, 'TIMES', 3))));
                    for (let i = 0; i < times; i++) {
                        if (this.isStale(id)) break;
                        await this.runStatements(body, id);
                    }
                } else if (type === 'starship_forever') {
                    while (!this.isStale(id)) {
                        await this.runStatements(body, id);
                        await sleep(16);
                    }
                } else if (type === 'starship_if_touching') {
                    const touching = gameBridge.readState ? gameBridge.readState().thorTouchingDoom : false;
                    if (touching) await this.runStatements(body, id);
                } else if (type === 'starship_if_opponent_blocking') {
                    const blocking = gameBridge.readState ? gameBridge.readState().doomBlocking : false;
                    if (blocking) await this.runStatements(body, id);
                } else {
                    await this.runStatements(body, id);
                }
                break;
            }
            default:
                break;
            }
        } catch (e) {
            console.warn('[Starship] block execution error', type, e);
        }
        if (!this.isStale(id)) {
            const nxt = nextBlock(block);
            if (nxt) await this.runBlock(nxt, id);
        }
    }

    async runStatements (blocks, id) {
        for (const b of blocks) {
            if (this.isStale(id)) break;
            await this.runBlock(b, id);
        }
    }
}

export const interpreter = new StarshipInterpreter();
