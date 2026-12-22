// @ts-nocheck
// Erasing the user's data. Two actions, both final:
//  - eraseDevice(): everything this app keeps in this browser (state, settings, notes, downloads, sign-in), and this
//    device's prayer-notification entry on the server. The app's own files (Quran text, font) stay so it still works offline.
//  - deleteAccount(sbc): the account and its synced copy on the server (RPC rahl_delete_me), then optionally this device.
import { ENV } from '../../app/env';
import { STORE } from '../../app/context';
import { notifyOff } from '../prayer/notify.js';

/** keys of this app in localStorage: its own prefix, the former name's (production only), and the Supabase sign-in */
export const ownKey = (k, env = ENV) => k === env.storageKey || k.startsWith(env.storageKey + '.')
  || (!!env.legacyKey && (k === env.legacyKey || k.startsWith(env.legacyKey + '.')))
  || (k.startsWith('sb-') && k.endsWith('-auth-token'));

export async function eraseDevice() {
  window.__rahlErasing = true; // stops every module from writing again before the page reloads
  STORE.discard();
  const serverOk = await notifyOff();
  try { for (const k of Object.keys(localStorage)) if (ownKey(k)) localStorage.removeItem(k); } catch (e) { /* storage unavailable: nothing kept */ }
  try { sessionStorage.clear(); } catch (e) { /* ignore */ }
  try { await caches.delete(ENV.audioCache); } catch (e) { /* no Cache API */ }
  return serverOk;
}

/** Deletes the signed-in account on the server. Throws when the server refuses or cannot be reached. */
export async function deleteAccount(sbc) {
  const { error } = await sbc.rpc('rahl_delete_me', {});
  if (error) throw error;
  try { await sbc.auth.signOut({ scope: 'local' }); } catch (e) { /* the session belongs to a deleted user anyway */ }
}
