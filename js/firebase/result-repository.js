/**
 * @file result-repository.js
 * @description The head-to-head record. Every finished game is stored once at
 * `results/{ROOMCODE}` (the room code as document id makes writing idempotent:
 * whichever player's device notices the end first creates it, the other finds
 * it already there). Wins per pairing are counted from these documents, so the
 * statistic follows the *account*, not the device.
 */

import {
  doc,
  getDoc,
  setDoc,
  query,
  where,
  collection,
  onSnapshot,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { db } from './firebase-init.js';
import { buildMatchResult } from '../game/match-result.js';

/** Firestore collection holding one document per finished game. */
const RESULTS_COLLECTION = 'results';

/**
 * Stores the result of a finished game unless it is already stored.
 *
 * @param {string} roomCode
 * @param {import('../models/game-state.js').GameState} state
 * @returns {Promise<void>}
 */
export async function saveMatchResult(roomCode, state) {
  const result = buildMatchResult(roomCode, state);
  if (!result) return;

  const ref = doc(db, RESULTS_COLLECTION, roomCode);
  if ((await getDoc(ref)).exists()) return;
  await setDoc(ref, result);
}

/**
 * Subscribes to all results of one pairing (live).
 *
 * @param {string} pairKey See `pairKeyOf`.
 * @param {(results: Array<Object>) => void} onChange
 * @param {(error: Error) => void} [onError]
 * @returns {() => void} Unsubscribe function.
 */
export function subscribeHeadToHead(pairKey, onChange, onError) {
  const pairing = query(collection(db, RESULTS_COLLECTION), where('pairKey', '==', pairKey));
  return onSnapshot(
    pairing,
    (snapshot) => onChange(snapshot.docs.map((entry) => entry.data())),
    onError,
  );
}
