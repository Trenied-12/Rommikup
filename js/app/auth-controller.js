/**
 * @file auth-controller.js
 * @description The two screens in front of the game: sign-in / registration
 * (e-mail + password) and the one-time "choose your player name" prompt. This
 * controller only drives the screens; reacting to a successful sign-in is
 * done by the app through the auth-state observer.
 */

import { byId, showScreen } from '../ui/dom.js';
import { toast } from '../ui/notifications.js';
import { registerAccount, signInAccount, requestPasswordReset } from '../firebase/auth.js';
import { validatePlayerName } from '../game/player-name.js';
import { describeAuthError } from '../utils/auth-errors.js';
import { MIN_PASSWORD_LENGTH } from '../game/constants.js';

/** The two modes of the sign-in form. */
const AUTH_MODE = Object.freeze({ LOGIN: 'login', REGISTER: 'register' });

/** Autocomplete hint per mode, so password managers fill the right thing. */
const PASSWORD_AUTOCOMPLETE = Object.freeze({
  [AUTH_MODE.LOGIN]: 'current-password',
  [AUTH_MODE.REGISTER]: 'new-password',
});

export class AuthController {
  constructor() {
    this.mode = AUTH_MODE.LOGIN;
    this.busy = false;
    /** Resolves the pending name prompt (see requestName). */
    this.finishNamePrompt = null;

    this.#bindAuthForm();
    this.#bindNameForm();
  }

  /** Shows the sign-in screen (any message set before stays visible). */
  show() {
    showScreen('auth-screen');
  }

  /** Clears the message and password (after signing out). */
  reset() {
    byId('auth-password').value = '';
    this.setMessage('');
    this.#setMode(AUTH_MODE.LOGIN);
  }

  /**
   * Shows a message below the sign-in form.
   *
   * @param {string} text
   */
  setMessage(text) {
    byId('auth-message').textContent = text;
  }

  /**
   * Asks for a player name and saves it through `save`.
   *
   * @param {{
   *   initialName?: string,
   *   cancellable?: boolean,
   *   save: (name: string) => Promise<void>,
   * }} options
   * @returns {Promise<?string>} The saved name, or null if cancelled.
   */
  requestName({ initialName = '', cancellable = false, save }) {
    const isRename = Boolean(initialName);
    byId('name-title').textContent = isRename ? 'Name ändern' : 'Willkommen!';
    byId('name-hint').textContent = isRename
      ? 'Unter diesem Namen sehen dich deine Mitspieler.'
      : 'Wie sollen dich deine Mitspieler nennen? Dieser Name wird im Spiel angezeigt.';
    byId('name-input').value = initialName;
    byId('name-message').textContent = '';
    byId('name-cancel-btn').hidden = !cancellable;
    showScreen('name-screen');
    byId('name-input').focus();

    return new Promise((resolve) => {
      this.finishNamePrompt = { resolve, save };
    });
  }

  /** Abandons a pending name prompt (e.g. the user signed out meanwhile). */
  cancelNamePrompt() {
    this.finishNamePrompt?.resolve(null);
    this.finishNamePrompt = null;
  }

  // ----------------------------------------------------------------- private

  #bindAuthForm() {
    byId('auth-tab-login').addEventListener('click', () => this.#setMode(AUTH_MODE.LOGIN));
    byId('auth-tab-register').addEventListener('click', () => this.#setMode(AUTH_MODE.REGISTER));
    byId('auth-form').addEventListener('submit', (event) => {
      event.preventDefault();
      this.#submitAuth();
    });
    byId('auth-reset-btn').addEventListener('click', () => this.#sendReset());
  }

  #bindNameForm() {
    byId('name-form').addEventListener('submit', (event) => {
      event.preventDefault();
      this.#submitName();
    });
    byId('name-cancel-btn').addEventListener('click', () => this.cancelNamePrompt());
  }

  /** Switches between "Anmelden" and "Konto erstellen". */
  #setMode(mode) {
    this.mode = mode;
    const registering = mode === AUTH_MODE.REGISTER;
    for (const [id, active] of [
      ['auth-tab-login', !registering],
      ['auth-tab-register', registering],
    ]) {
      const tab = byId(id);
      tab.classList.toggle('segmented__btn--active', active);
      tab.setAttribute('aria-selected', String(active));
    }
    byId('auth-submit-btn').textContent = registering ? 'Konto erstellen' : 'Anmelden';
    byId('auth-password').autocomplete = PASSWORD_AUTOCOMPLETE[mode];
    byId('auth-reset-btn').hidden = registering;
    this.setMessage('');
  }

  /** Disables the buttons while a request is running. */
  #setBusy(busy) {
    this.busy = busy;
    byId('auth-submit-btn').disabled = busy;
    byId('auth-reset-btn').disabled = busy;
  }

  /** Validates the form and signs in or registers. */
  async #submitAuth() {
    if (this.busy) return;
    const email = byId('auth-email').value.trim();
    const password = byId('auth-password').value;

    if (!email || !password) {
      this.setMessage('Bitte gib E-Mail und Passwort ein.');
      return;
    }
    if (this.mode === AUTH_MODE.REGISTER && password.length < MIN_PASSWORD_LENGTH) {
      this.setMessage(`Das Passwort braucht mindestens ${MIN_PASSWORD_LENGTH} Zeichen.`);
      return;
    }

    this.setMessage('');
    this.#setBusy(true);
    try {
      if (this.mode === AUTH_MODE.REGISTER) await registerAccount(email, password);
      else await signInAccount(email, password);
      byId('auth-password').value = '';
    } catch (error) {
      this.setMessage(describeAuthError(error));
    } finally {
      this.#setBusy(false);
    }
  }

  /** Sends the password-reset e-mail for the address in the form. */
  async #sendReset() {
    if (this.busy) return;
    const email = byId('auth-email').value.trim();
    if (!email) {
      this.setMessage('Gib oben deine E-Mail-Adresse ein, dann schicken wir dir einen Link.');
      return;
    }

    this.#setBusy(true);
    try {
      await requestPasswordReset(email);
      this.setMessage('');
      toast('Wir haben dir eine E-Mail zum Zurücksetzen geschickt.');
    } catch (error) {
      this.setMessage(describeAuthError(error));
    } finally {
      this.#setBusy(false);
    }
  }

  /** Validates and saves the entered player name. */
  async #submitName() {
    const pending = this.finishNamePrompt;
    if (!pending) return;

    const { valid, name, error } = validatePlayerName(byId('name-input').value);
    if (!valid) {
      byId('name-message').textContent = error;
      return;
    }

    byId('name-submit-btn').disabled = true;
    try {
      await pending.save(name);
      this.finishNamePrompt = null;
      pending.resolve(name);
    } catch {
      byId('name-message').textContent =
        'Der Name konnte nicht gespeichert werden. (Sind die neuen Firestore-Regeln veröffentlicht?)';
    } finally {
      byId('name-submit-btn').disabled = false;
    }
  }
}
