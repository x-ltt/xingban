/**
 * "你一下，我一下"轮流小游戏状态机（第二批三·D）。
 *
 * 真实阶段（负责人复核 01 · 4）：
 *   idle → pet-turn（点点示范，孩子不能连点跳过）→ child-turn（孩子回应）
 *        → pet-turn（点点再回应）→ child-turn …
 *
 * 边界：只记录游戏内回合与操作，独立于真实生活观察，
 * 不写入 observations，不影响 GAS / 社交改善 / R3 成效。
 */

export type TurnOwner = 'pet' | 'child';
export type GamePhase = 'idle' | 'pet-turn' | 'child-turn' | 'paused' | 'ended';

export interface PetMove {
  /** 动作文字 */
  label: string;
  /** 应该响几声（拍两下就是 2） */
  beats: number;
  /** 每声之间的间隔（毫秒），用于可见节奏 */
  intervalMs: number;
}

/** 点点的动作库：beats 决定动作与声音的次数 */
export const PET_MOVES: PetMove[] = [
  { label: '拍一下', beats: 1, intervalMs: 0 },
  { label: '拍两下', beats: 2, intervalMs: 420 },
  { label: '慢慢拍', beats: 1, intervalMs: 0 },
  { label: '拍一下，等一下', beats: 1, intervalMs: 0 },
];

export interface GameState {
  phase: GamePhase;
  turn: TurnOwner | null;
  rounds: number;
  /** 当前点点动作 */
  petMove: PetMove | null;
  childMove: string | null;
  mode: 'sound' | 'quiet';
  beforePause: GamePhase | null;
  log: { at: string; what: string }[];
}

export function initialState(mode: 'sound' | 'quiet' = 'sound'): GameState {
  return {
    phase: 'idle',
    turn: null,
    rounds: 0,
    petMove: null,
    childMove: null,
    mode,
    beforePause: null,
    log: [],
  };
}

function now(): string {
  return new Date().toISOString();
}

/** 开始：进入点点示范阶段（不是直接给孩子回合） */
export function start(s: GameState): GameState {
  const move = PET_MOVES[0];
  return {
    ...s,
    phase: 'pet-turn',
    turn: 'pet',
    rounds: 0,
    petMove: move,
    childMove: null,
    beforePause: null,
    log: [...s.log, { at: now(), what: `点点示范：${move.label}` }],
  };
}

/** 点点示范结束 → 交给孩子 */
export function petTurnDone(s: GameState): GameState {
  if (s.phase !== 'pet-turn') return s;
  return {
    ...s,
    phase: 'child-turn',
    turn: 'child',
    log: [...s.log, { at: now(), what: '轮到孩子' }],
  };
}

/**
 * 孩子回应。
 * 只有 child-turn 有效；pet-turn / paused 期间调用无效（不能连点跳过点点示范）。
 */
export function childResponds(s: GameState, childMove: string): GameState {
  if (s.phase !== 'child-turn') return s;
  const rounds = s.rounds + 1;
  const nextMove = PET_MOVES[rounds % PET_MOVES.length];
  return {
    ...s,
    // 回到点点示范阶段：点点要真实回应
    phase: 'pet-turn',
    turn: 'pet',
    rounds,
    petMove: nextMove,
    childMove: childMove,
    log: [
      ...s.log,
      { at: now(), what: `孩子回应：${childMove}` },
      { at: now(), what: `点点回应：${nextMove.label}` },
    ],
  };
}

export function pause(s: GameState): GameState {
  if (s.phase !== 'child-turn' && s.phase !== 'pet-turn') return s;
  return {
    ...s,
    phase: 'paused',
    beforePause: s.phase,
    log: [...s.log, { at: now(), what: '暂停' }],
  };
}

/** 继续：回到暂停前的阶段；若停在 pet-turn，需要重新播放这次动作 */
export function resume(s: GameState): GameState {
  if (s.phase !== 'paused') return s;
  const back = s.beforePause || 'child-turn';
  return {
    ...s,
    phase: back,
    turn: back === 'child-turn' ? 'child' : 'pet',
    beforePause: null,
    log: [...s.log, { at: now(), what: '继续' }],
  };
}

export function restart(s: GameState): GameState {
  const fresh = initialState(s.mode);
  return { ...fresh, log: [...s.log, { at: now(), what: '重新开始' }] };
}

export function end(s: GameState): GameState {
  return {
    ...s,
    phase: 'ended',
    turn: null,
    beforePause: null,
    log: [...s.log, { at: now(), what: '结束' }],
  };
}

export function setMode(s: GameState, mode: 'sound' | 'quiet'): GameState {
  return {
    ...s,
    mode,
    log: [...s.log, { at: now(), what: mode === 'quiet' ? '改为安静玩法' : '改为有声音' }],
  };
}

/** 是否允许播放声音：只在点点示范阶段、非暂停非结束、且没静音 */
export function shouldPlaySound(s: GameState): boolean {
  return s.mode === 'sound' && s.phase === 'pet-turn';
}

/** 点点这次要响几下 */
export function beatsOf(s: GameState): number {
  return s.petMove?.beats ?? 1;
}

/** 两下动作之间的间隔 */
export function intervalOf(s: GameState): number {
  return s.petMove?.intervalMs ?? 0;
}

export function promptFor(s: GameState): string {
  switch (s.phase) {
    case 'idle':
      return '准备好了就开始。我先做一个动作，你跟着回应我。';
    case 'pet-turn':
      return s.petMove ? `看，我这样做：${s.petMove.label}` : '轮到我。';
    case 'child-turn':
      return '轮到你啦，你也来一下。';
    case 'paused':
      return '先休息一下，想继续的时候再回来。';
    case 'ended':
      return `这次就到这里。你一下，我一下，玩了 ${s.rounds} 回合。`;
    default:
      return '';
  }
}
