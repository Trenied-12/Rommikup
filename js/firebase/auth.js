/**
 * @file auth.js
 * @description Thin wrapper around Firebase Authentication with e-mail and
 * password accounts. Everything the UI needs (sign up, sign in, sign out,
 * password reset, auth-state observation) is exposed here, so no other module
 * touches the Firebase Auth SDK.
 */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

import { auth } from './firebase-init.js';

/**
 * Observes the sign-in state. The callback receives the signed-in user's uid
 * (and e-mail), or null when nobody is signed in. Leftover anonymous sessions
 * from the time before accounts are signed out, because they have no account.
 *
 * @param {(user: ?{ uid: string, email: ?string }) => void} onChange
 * @returns {() => void} Unsubscribe function.
 */
export function watchAuthState(onChange) {
  return onAuthStateChanged(auth, (user) => {
    if (user?.isAnonymous) {
      signOut(auth).catch(() => {});
      return;
    }
    onChange(user ? { uid: user.uid, email: user.email } : null);
  });
}

/**
 * Creates a new account and signs it in.
 *
 * @param {string} email
 * @param {string} password
 * @returns {Promise<void>}
 */
export async function registerAccount(email, password) {
  await createUserWithEmailAndPassword(auth, email, password);
}

/**
 * Signs in with an existing account.
 *
 * @param {string} email
 * @param {string} password
 * @returns {Promise<void>}
 */
export async function signInAccount(email, password) {
  await signInWithEmailAndPassword(auth, email, password);
}

/**
 * Sends Firebase's password-reset e-mail.
 *
 * @param {string} email
 * @returns {Promise<void>}
 */
export async function requestPasswordReset(email) {
  await sendPasswordResetEmail(auth, email);
}

/**
 * Signs the current user out.
 *
 * @returns {Promise<void>}
 */
export function signOutAccount() {
  return signOut(auth);
}
