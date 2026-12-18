/**
 * @file match-result.js
 * @description Pure helpers for the head-to-head record between two accounts.
 * One result document per finished game is stored under its room code; the
 * "pair key" groups all games of the same two players, whoever hosted.
 */

import { GAME_STATUS, SEAT, PAIR_KEY_SEPARATOR } from './constants.js';

/**
 * Order-independent key of two accounts: the same for A vs. B and B vs. A.
 *
 * @param {string} uidA
 * @param {string} uidB
 * @returns {string}
 */
export function pairKeyOf(uidA, uidB) {
  return [uidA, uidB].sort().join(PAIR_KEY_SEPARATOR);
}

/**
 * The auth uid of the game's winner, or null for a draw / unfinished game.
 *
 * @param {{ winner: ?string, hostId: string, guestId: ?string }} state
 * @returns {?string}
 */
export function winnerUid(state) {
  if (state.winner === SEAT.HOST) return state.hostId;
  if (state.winner === SEAT.GUEST) return state.guestId;
  return null;
}

/**
 * Builds the result record of a finished game, or null if the game is not
 * finished (or has no second player).
 *
 * @param {string} roomCode
 * @param {import('../models/game-state.js').GameState} state
 * @returns {?Object}
 */
export function buildMatchResult(roomCode, state) {
  if (state.status !== GAME_STATUS.FINISHED || !state.guestId) return null;
  return {
    roomCode,
    hostId: state.hostId,
    guestId: state.guestId,
    pairKey: pairKeyOf(state.hostId, state.guestId),
    winnerId: winnerUid(state),
    turns: Math.max(0, (state.turnNumber ?? 1) - 1),
    finishedAt: state.finishedAt ?? Date.now(),
  };
}

/**
 * Counts how often each of two players won among their shared results.
 *
 * Besides ordinary game results, a pairing may hold a hand-entered carry-over
 * record (`carryOver: { <uid>: wins, … }`) for games played before results were
 * stored per account; its wins are added to the respective players.
 *
 * @param {Array<{ winnerId?: ?string, carryOver?: Object<string, number> }>} results
 *   All results of one pairing.
 * @param {string} myUid
 * @returns {{ myWins: number, opponentWins: number, draws: number }}
 */
export function tallyHeadToHead(results, myUid) {
  const tally = { myWins: 0, opponentWins: 0, draws: 0 };
  for (const result of results) {
    if (result.carryOver) {
      for (const [uid, wins] of Object.entries(result.carryOver)) {
        const count = Number(wins) || 0;
        if (uid === myUid) tally.myWins += count;
        else tally.opponentWins += count;
      }
    } else if (!result.winnerId) tally.draws += 1;
    else if (result.winnerId === myUid) tally.myWins += 1;
    else tally.opponentWins += 1;
  }
  return tally;
}
