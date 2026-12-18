/**
 * @file profile-repository.js
 * @description Reads and writes a player's profile (the chosen player name) at
 * `players/{uid}`. A missing profile means the account has never been used for
 * playing, so the app asks for a name.
 */

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

import { db } from './firebase-init.js';

/** Firestore collection with one profile document per account. */
const PLAYERS_COLLECTION = 'players';

/** Document reference of an account's profile. */
function profileRef(uid) {
  return doc(db, PLAYERS_COLLECTION, uid);
}

/**
 * Loads a profile.
 *
 * @param {string} uid
 * @returns {Promise<?{ displayName: string }>} null if none exists yet.
 */
export async function fetchProfile(uid) {
  const snapshot = await getDoc(profileRef(uid));
  return snapshot.exists() ? snapshot.data() : null;
}

/**
 * Stores (or renames) a player's name.
 *
 * @param {string} uid
 * @param {string} displayName An already validated name.
 * @returns {Promise<void>}
 */
export async function saveProfile(uid, displayName) {
  await setDoc(
    profileRef(uid),
    { displayName, updatedAt: serverTimestamp() },
    { merge: true },
  );
}
