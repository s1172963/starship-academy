// Shared event bus between the scratch-blocks workspace interpreter and the
// Phaser game stage. No framework dependency so both sides stay decoupled.
import {EventEmitter} from 'events';

export const gameBridge = new EventEmitter();

// Commands emitted by block execution:
//
//   {type: 'startGame'}                      - auto-play locked intro + MK fight
//   {type: 'moveForward', distance}          - Thor advances
//   {type: 'moveBackward', distance}
//   {type: 'jump'}
//   {type: 'dash'}
//   {type: 'lightPunch'} / heavyPunch / kick / hammerThrow / lightning
//   {type: 'block'} / {type: 'dodge'}
//   {type: 'wait', seconds}

// The game side subscribes to these and drives Thor + the Doom NPC + UI.
