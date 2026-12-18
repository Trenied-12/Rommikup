/**
 * @file status-bar.js
 * @description Updates the top information bar: whose turn it is, tiles left in
 * the pool, the opponent's tile count, how often each player has beaten the
 * other (head-to-head, per account) and
 * a description of the opponent's most recent move.
 */

import { byId } from './dom.js';
import { GAME_STATUS } from '../game/constants.js';
import { otherSeat, nameOfSeat } from '../models/game-state.js';

/**
 * Turns a per-seat last-move record into German text.
 *
 * @param {?import('../models/game-state.js').LastMove} move
 * @returns {string}
 */
function describeMove(move) {
  if (!move) return 'Noch kein Zug';
  if (move.type === 'draw') return 'Stein gezogen';
  if (move.type === 'pass') return 'Ausgesetzt (Stapel leer)';
  const n = move.tilesPlayed;
  return `${n} ${n === 1 ? 'Stein' : 'Steine'} gespielt`;
}

/** Shown in place of a number while the head-to-head record is loading. */
const SCORE_PLACEHOLDER = '–';

/** Formats a win count (a placeholder while the record is unknown). */
function formatWins(wins) {
  return wins == null ? SCORE_PLACEHOLDER : String(wins);
}

/**
 * Renders the status bar.
 *
 * @param {import('../models/game-state.js').GameState} state
 * @param {string} mySeat One of SEAT.
 * @param {?{ myWins: number, opponentWins: number }} headToHead  Wins of each
 *   player against the other, or null while unknown.
 */
export function renderStatusBar(state, mySeat, headToHead) {
  const isMyTurn = state.currentTurn === mySeat;
  const finished = state.status === GAME_STATUS.FINISHED;

  const turnEl = byId('status-turn');
  const opponentSeat = otherSeat(mySeat);
  const opponentName = nameOfSeat(state, opponentSeat);

  turnEl.textContent = finished ? 'Ende' : isMyTurn ? 'Du' : opponentName;
  turnEl.classList.toggle('status-bar__value--you', isMyTurn && !finished);

  byId('status-pool').textContent = String(state.pool.length);

  byId('status-opponent').textContent = String(
    state.hands[opponentSeat]?.length ?? 0,
  );

  byId('status-score-opp-label').textContent = `Siege (${opponentName})`;
  byId('status-score-you').textContent = formatWins(headToHead?.myWins);
  byId('status-score-opp').textContent = formatWins(headToHead?.opponentWins);

  // Always show the opponent's latest action, whoever's turn it is now.
  const opponentMove = state.lastMoves?.[opponentSeat] ?? null;
  byId('status-state').textContent = describeMove(opponentMove);
}
