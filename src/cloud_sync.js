// Money OS — IITD Edition (v3)
// ₹0 Private GitHub Gist multi-device cloud sync
// SECURITY: credentials live strictly in SYNC_CFG_KEY — never inside app state or JSON backups.

import { mergeStates, validateAndNormalizeState } from './model.js';
import { exportStateJSON } from './storage.js';

export const SYNC_CFG_KEY = 'money_os_sync_cfg_v1';
const GIST_FILENAME = 'money-os-state.json';

function base64UrlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(encoded) {
  const pad = encoded.length % 4 === 0 ? '' : '='.repeat(4 - (encoded.length % 4));
  const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function getSyncConfig() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SYNC_CFG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      provider: 'gist',
      token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
      gistId: typeof parsed.gistId === 'string' ? parsed.gistId.trim() : '',
      lastSyncAt: typeof parsed.lastSyncAt === 'string' ? parsed.lastSyncAt : null,
      deviceName: typeof parsed.deviceName === 'string' ? parsed.deviceName.trim() : '',
    };
  } catch {
    return null;
  }
}

export function saveSyncConfig(cfg) {
  try {
    if (typeof localStorage === 'undefined') return false;
    const clean = {
      provider: 'gist',
      token: String(cfg?.token || '').trim(),
      gistId: String(cfg?.gistId || '').trim(),
      lastSyncAt: typeof cfg?.lastSyncAt === 'string' ? cfg.lastSyncAt : null,
      deviceName: String(cfg?.deviceName || '').trim(),
    };
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function clearSyncConfig() {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.removeItem(SYNC_CFG_KEY);
    return true;
  } catch {
    return false;
  }
}

export function isSyncConfigured(cfg = getSyncConfig()) {
  return Boolean(cfg && cfg.token && cfg.gistId);
}

function gistHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
}

export async function createPrivateSyncGist(token, state) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) throw new Error('GitHub token is required.');

  const res = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: gistHeaders(cleanToken),
    body: JSON.stringify({
      description: 'Money OS — IITD Private Sync',
      public: false,
      files: {
        [GIST_FILENAME]: {
          content: exportStateJSON(state),
        },
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`GitHub API error (${res.status}): could not create private gist.`);
  }
  const data = await res.json();
  if (!data?.id) {
    throw new Error('GitHub API returned no gist ID.');
  }
  return {
    gistId: data.id,
    lastSyncAt: new Date().toISOString(),
  };
}

export async function pullRemoteState(cfg) {
  if (!isSyncConfigured(cfg)) {
    throw new Error('Cloud sync is not configured.');
  }
  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, {
    method: 'GET',
    headers: gistHeaders(cfg.token),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`GitHub API error (${res.status}): could not pull remote state.`);
  }
  const data = await res.json();
  const file = data?.files?.[GIST_FILENAME];
  if (!file) {
    throw new Error(`Remote gist is missing ${GIST_FILENAME}.`);
  }

  let content = file.content;
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: 'no-store',
    });
    if (!rawRes.ok) {
      throw new Error(`GitHub raw fetch failed (${rawRes.status}).`);
    }
    content = await rawRes.text();
  }
  const parsed = JSON.parse(content || '{}');
  return validateAndNormalizeState(parsed);
}

export async function pushRemoteState(cfg, state) {
  if (!isSyncConfigured(cfg)) {
    throw new Error('Cloud sync is not configured.');
  }
  const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, {
    method: 'PATCH',
    headers: gistHeaders(cfg.token),
    body: JSON.stringify({
      files: {
        [GIST_FILENAME]: {
          content: exportStateJSON(state),
        },
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`GitHub API error (${res.status}): could not push state.`);
  }
  return true;
}

export async function syncNow(localState, cfg = getSyncConfig()) {
  if (!isSyncConfigured(cfg)) {
    return { status: 'error', message: 'Cloud sync is not configured.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline' };
  }

  try {
    const remoteState = await pullRemoteState(cfg);
    const mergedState = mergeStates(localState, remoteState);
    await pushRemoteState(cfg, mergedState);
    const syncedAt = new Date().toISOString();
    saveSyncConfig({ ...cfg, lastSyncAt: syncedAt });
    return { mergedState, status: 'synced', syncedAt };
  } catch (err) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { status: 'offline' };
    }
    if (err?.name === 'TypeError' && /fetch|network/i.test(String(err.message || ''))) {
      return { status: 'offline' };
    }
    return { status: 'error', message: err?.message || 'Cloud sync failed.' };
  }
}

export function buildDevicePairURL(baseUrl, cfg) {
  if (!isSyncConfigured(cfg)) {
    throw new Error('Sync config with token and gistId is required.');
  }
  const cleanBase = String(baseUrl || '').split('?')[0].split('#')[0];
  const payload = JSON.stringify({ gistId: cfg.gistId, token: cfg.token });
  const encoded = base64UrlEncode(payload);
  return `${cleanBase}?pair=${encoded}`;
}

export function parseDevicePairParams(searchString) {
  if (!searchString || typeof searchString !== 'string') return null;
  const query = searchString.startsWith('?') ? searchString.slice(1) : searchString;
  if (!query.trim()) return null;

  try {
    const params = new URLSearchParams(query);
    const raw = params.get('pair');
    if (!raw || !raw.trim()) return null;
    const decoded = base64UrlDecode(raw.trim());
    const parsed = JSON.parse(decoded);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.gistId === 'string' &&
      parsed.gistId.trim() &&
      typeof parsed.token === 'string' &&
      parsed.token.trim()
    ) {
      return {
        gistId: parsed.gistId.trim(),
        token: parsed.token.trim(),
      };
    }
    return null;
  } catch {
    return null;
  }
}
