/**
 * @file main.js
 * @description Application entry point. Handles first-time setup checks,
 * requires a signed-in account (e-mail + password) with a player name, drives
 * the lobby (create / join / "Meine letzten Spiele"), supports invite and
 * history links, and hands control to the game or the history screen. Also
 * announces newly deployed versions of the app.
 */

import { byId, showScreen } from './ui/dom.js';
import { toast, toastError } from './ui/notifications.js';
import { isFirebaseConfigured } from './firebase/firebase-config.js';
import { watchAuthState, signOutAccount } from './firebase/auth.js';
import { fetchProfile, saveProfile } from './firebase/profile-repository.js';
import { createGame, joinGameByCode } from './firebase/game-repository.js';
import { GameController } from './app/game-controller.js';
import { HistoryController } from './app/history-controller.js';
import { RecentGamesController } from './app/recent-games-controller.js';
import { AuthController } from './app/auth-controller.js';
import { ROOM_CODE_LENGTH } from './game/constants.js';
import { watchForUpdates } from './utils/version.js';

/** Query-string key carrying a room code in an invite link. */
const ROOM_PARAM = 'room';

/** Query-string key carrying the room whose history is open. */
const HISTORY_PARAM = 'history';

/** @type {?GameController} */
let gameController = null;
/** @type {?HistoryController} */
let historyController = null;
/** @type {?RecentGamesController} */
let recentGames = null;
/** @type {?AuthController} */
let authScreens = null;
/** The signed-in account (null while signed out). */
let uid = null;
let playerName = null;
/** Increments on every auth change, so a slow older sign-in can never win. */
let authToken = 0;

/** Shows the lobby, resets transient UI and refreshes the game list. */
function showLobby() {
  showScreen('lobby-screen');
  byId('gameover-overlay').hidden = true;
  byId('pause-overlay').hidden = true;
  byId('lobby-message').textContent = '';
  recentGames?.refresh();
}

/** Upper-cases and trims a room code from user input or the URL. */
function normalizeCode(raw) {
  return raw ? raw.trim().toUpperCase() : null;
}

/**
 * Reflects the current view in the URL (so it survives a reload and can be
 * shared) — at most one of `room` / `history` is set at a time.
 *
 * @param {Object<string, string>} [params]
 */
function updateUrl(params = {}) {
  const url = new URL(window.location.href);
  url.searchParams.delete(ROOM_PARAM);
  url.searchParams.delete(HISTORY_PARAM);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  window.history.replaceState({}, '', url);
}

/** Lazily creates the single GameController instance. */
function getGameController() {
  if (!gameController) {
    gameController = new GameController({
      uid,
      onExit: () => {
        updateUrl();
        showLobby();
      },
      onShowHistory: (roomCode, seat) => openHistory(roomCode, seat),
    });
  }
  return gameController;
}

/** Enters a room: updates the URL and starts observing the game. */
function enterRoom(roomCode) {
  updateUrl({ [ROOM_PARAM]: roomCode });
  byId('waiting-code').textContent = roomCode;
  getGameController().start(roomCode);
}

/**
 * Opens the history ("Spielverlauf") of a game.
 *
 * @param {string} roomCode
 * @param {?string} [seat] The viewer's seat, if already known.
 */
function openHistory(roomCode, seat = null) {
  updateUrl({ [HISTORY_PARAM]: roomCode });
  historyController.open(roomCode, { seat });
}

/** Handles the "create game" action. */
async function handleCreate() {
  byId('lobby-message').textContent = '';
  try {
    const { roomCode } = await createGame(uid, playerName);
    enterRoom(roomCode);
  } catch (error) {
    byId('lobby-message').textContent = error.message;
  }
}

/**
 * Handles a join attempt from the form, an invite link or "Fortsetzen".
 *
 * @param {string} rawCode
 */
async function handleJoin(rawCode) {
  const code = normalizeCode(rawCode) ?? '';
  if (code.length !== ROOM_CODE_LENGTH) {
    byId('lobby-message').textContent = `Ein Raumcode hat ${ROOM_CODE_LENGTH} Zeichen.`;
    return;
  }

  byId('lobby-message').textContent = '';
  try {
    await joinGameByCode(code, uid, playerName);
    enterRoom(code);
  } catch (error) {
    byId('lobby-message').textContent = error.message;
  }
}

/** Leaves the waiting room; the game stays open and can be resumed later. */
function leaveWaitingRoom() {
  gameController?.stop();
  updateUrl();
  showLobby();
}

/** Copies an invite link for the current room to the clipboard. */
async function handleCopyLink() {
  const code = byId('waiting-code').textContent;
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set(ROOM_PARAM, code);
  try {
    await navigator.clipboard.writeText(url.toString());
    toast('Einladungslink kopiert.');
  } catch {
    // Clipboard may be blocked; show the link so it can be copied manually.
    toast(url.toString());
  }
}

/** Wires up the lobby, waiting-room and update-banner controls. */
function bindLobby() {
  byId('create-game-btn').addEventListener('click', handleCreate);
  byId('join-form').addEventListener('submit', (event) => {
    event.preventDefault();
    handleJoin(byId('join-code-input').value);
  });
  byId('copy-link-btn').addEventListener('click', handleCopyLink);
  byId('leave-waiting-btn').addEventListener('click', leaveWaitingRoom);
  byId('logout-btn').addEventListener('click', handleLogout);
  byId('rename-btn').addEventListener('click', handleRename);
  byId('update-reload-btn').addEventListener('click', () => window.location.reload());
}

/** Renders a fatal configuration error in place of the lobby. */
function showConfigError() {
  showScreen('lobby-screen');
  byId('recent-section').hidden = true;
  byId('lobby-message').innerHTML =
    'Firebase ist noch nicht konfiguriert. Trage deine Projektdaten in ' +
    '<code>js/firebase/firebase-config.js</code> ein (siehe README).';
  byId('create-game-btn').disabled = true;
  byId('join-form').querySelector('button').disabled = true;
}

/** Shows the signed-in player's name in the lobby. */
function renderAccount() {
  byId('account-name').textContent = playerName;
}

/** Signs the player out; the auth observer then shows the sign-in screen. */
async function handleLogout() {
  updateUrl();
  authScreens.reset();
  try {
    await signOutAccount();
  } catch (error) {
    toastError(`Abmelden fehlgeschlagen: ${error.message}`);
  }
}

/** Lets the player pick a new name (shown to opponents in new games). */
async function handleRename() {
  const name = await authScreens.requestName({
    initialName: playerName,
    cancellable: true,
    save: (newName) => saveProfile(uid, newName),
  });
  if (name) {
    playerName = name;
    renderAccount();
  }
  showLobby();
}

/** Forgets everything tied to the previous account. */
function endSession() {
  gameController?.stop();
  authScreens.cancelNamePrompt();
  byId('gameover-overlay').hidden = true;
  byId('pause-overlay').hidden = true;
  uid = null;
  playerName = null;
}

/**
 * Starts the app for a signed-in player: creates (or re-targets) the
 * controllers and opens whatever the URL asks for.
 */
async function startSession(accountUid, name) {
  uid = accountUid;
  playerName = name;
  renderAccount();

  if (historyController) {
    historyController.setUser(uid);
    recentGames.setUser(uid);
    gameController?.setUser(uid);
  } else {
    historyController = new HistoryController({
      uid,
      onClose: () => {
        updateUrl();
        showLobby();
      },
    });
    recentGames = new RecentGamesController({
      uid,
      onViewHistory: (roomCode, seat) => openHistory(roomCode, seat),
      onResume: (roomCode) => handleJoin(roomCode),
    });
  }

  const params = new URLSearchParams(window.location.search);
  const historyCode = normalizeCode(params.get(HISTORY_PARAM));
  const invitedCode = normalizeCode(params.get(ROOM_PARAM));

  if (historyCode) {
    openHistory(historyCode);
    return;
  }

  showLobby();
  if (invitedCode) {
    // Arriving via an invite link (or a reload inside a game): rejoin directly.
    byId('join-code-input').value = invitedCode;
    await handleJoin(invitedCode);
  }
}

/**
 * Reacts to signing in or out: loads the profile, asks for a player name when
 * the account is new, then starts the session.
 *
 * @param {?{ uid: string }} user
 */
async function handleAuthChange(user) {
  const token = ++authToken;
  endSession();

  if (!user) {
    authScreens.show();
    return;
  }

  let name;
  try {
    name = (await fetchProfile(user.uid))?.displayName ?? null;
  } catch {
    if (token !== authToken) return;
    authScreens.setMessage(
      'Dein Profil konnte nicht geladen werden. (Sind die neuen Firestore-Regeln veröffentlicht?)',
    );
    authScreens.show();
    signOutAccount().catch(() => {});
    return;
  }
  if (token !== authToken) return;

  if (!name) {
    name = await authScreens.requestName({
      cancellable: true,
      save: (newName) => saveProfile(user.uid, newName),
    });
    if (token !== authToken) return;
    if (!name) {
      // Cancelled the first-time prompt: back to the sign-in screen.
      handleLogout();
      return;
    }
  }

  await startSession(user.uid, name);
}

/** Boots the application. */
function bootstrap() {
  authScreens = new AuthController();
  bindLobby();
  watchForUpdates(() => {
    byId('update-banner').hidden = false;
  });

  if (!isFirebaseConfigured()) {
    showConfigError();
    return;
  }

  watchAuthState((user) => {
    handleAuthChange(user).catch((error) => toastError(`Anmeldung fehlgeschlagen: ${error.message}`));
  });
}

bootstrap();
