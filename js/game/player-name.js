/**
 * @file player-name.js
 * @description Pure rules for the player name chosen after the first sign-in.
 */

import { PLAYER_NAME_MIN_LENGTH, PLAYER_NAME_MAX_LENGTH } from './constants.js';

/**
 * Trims a name and collapses runs of whitespace into single spaces.
 *
 * @param {?string} raw
 * @returns {string}
 */
export function normalizePlayerName(raw) {
  return String(raw ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Checks a player name entered by the user.
 *
 * @param {?string} raw
 * @returns {{ valid: boolean, name: string, error: ?string }}
 */
export function validatePlayerName(raw) {
  const name = normalizePlayerName(raw);
  if (name.length < PLAYER_NAME_MIN_LENGTH) {
    return {
      valid: false,
      name,
      error: `Der Name braucht mindestens ${PLAYER_NAME_MIN_LENGTH} Zeichen.`,
    };
  }
  if (name.length > PLAYER_NAME_MAX_LENGTH) {
    return {
      valid: false,
      name,
      error: `Der Name darf höchstens ${PLAYER_NAME_MAX_LENGTH} Zeichen lang sein.`,
    };
  }
  return { valid: true, name, error: null };
}
