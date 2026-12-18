/**
 * @file auth-errors.js
 * @description Translates Firebase Authentication error codes into short,
 * friendly German messages.
 */

/** Messages per Firebase error code. */
const AUTH_ERROR_MESSAGES = Object.freeze({
  'auth/invalid-email': 'Das ist keine gültige E-Mail-Adresse.',
  'auth/missing-email': 'Bitte gib deine E-Mail-Adresse ein.',
  'auth/missing-password': 'Bitte gib dein Passwort ein.',
  'auth/weak-password': 'Das Passwort ist zu schwach (mindestens 6 Zeichen).',
  'auth/email-already-in-use': 'Mit dieser E-Mail gibt es schon ein Konto. Bitte melde dich an.',
  'auth/user-not-found': 'E-Mail oder Passwort stimmt nicht.',
  'auth/wrong-password': 'E-Mail oder Passwort stimmt nicht.',
  'auth/invalid-credential': 'E-Mail oder Passwort stimmt nicht.',
  'auth/too-many-requests': 'Zu viele Versuche. Bitte warte kurz und versuche es erneut.',
  'auth/network-request-failed': 'Keine Verbindung. Bitte prüfe dein Internet.',
  'auth/operation-not-allowed':
    'Die Anmeldung per E-Mail ist in Firebase noch nicht aktiviert (Authentication → Sign-in method).',
  'auth/user-disabled': 'Dieses Konto wurde gesperrt.',
});

/** Message for everything not listed above. */
const GENERIC_AUTH_ERROR = 'Das hat leider nicht geklappt. Bitte versuche es erneut.';

/**
 * @param {{ code?: string }} error A Firebase error.
 * @returns {string} A message suitable for showing to the player.
 */
export function describeAuthError(error) {
  return AUTH_ERROR_MESSAGES[error?.code] ?? GENERIC_AUTH_ERROR;
}
