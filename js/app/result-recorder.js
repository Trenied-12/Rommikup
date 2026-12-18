/**
 * @file result-recorder.js
 * @description Makes sure a finished game ends up in the head-to-head record —
 * whether its end was witnessed live in the game or only discovered later in
 * "Meine letzten Spiele". Storing is idempotent in the repository; this module
 * only avoids needless repeated requests within one session.
 */

import { saveMatchResult } from '../firebase/result-repository.js';

/** Room codes already handed to the repository during this session. */
const recordedThisSession = new Set();

/**
 * Records a finished game once per session (and once overall, see repository).
 *
 * @param {string} roomCode
 * @param {import('../models/game-state.js').GameState} state
 */
export function recordMatchOnce(roomCode, state) {
  if (recordedThisSession.has(roomCode)) return;
  recordedThisSession.add(roomCode);

  saveMatchResult(roomCode, state).catch(() => {
    // Allow another attempt later (e.g. after a network hiccup).
    recordedThisSession.delete(roomCode);
  });
}
