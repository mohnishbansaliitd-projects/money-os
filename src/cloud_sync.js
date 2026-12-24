// Money OS — IITD Edition (v4)
// ₹0 Private GitHub Repository multi-device cloud sync (Contents API)
// SECURITY: credentials live strictly in SYNC_CFG_KEY — never inside app state or JSON backups.

import { mergeStates, validateAndNormalizeState } from './model.js';

export const SYNC_CFG_KEY = 'money_os_sync_cfg_v1';
export const DEFAULT_SYNC_REPO = 'mohnishbansaliitd-projects/money-os-data';
export const DEFAULT_SYNC_FILE = 'money-os-state.json';

export function encodeBase64UTF8(str) {
  const bytes = new TextEncoder().encode(String(str ?? ''));
  let bin = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(bin);
}

export function decodeBase64UTF8(b64) {
  const clean = String(b64 || '').replace(/\s+/g, '');
  if (!clean) return '';
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function base64UrlEncode(str) {
  return encodeBase64UTF8(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(encoded) {
  const clean = String(encoded || '').trim();
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  return decodeBase64UTF8(clean.replace(/-/g, '+').replace(/_/g, '/') + pad);
}

function normalizeRepo(raw) {
  const s = String(raw || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  return s || DEFAULT_SYNC_REPO;
}

export function getSyncConfig() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SYNC_CFG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      provider: 'repo',
      repo: normalizeRepo(parsed.repo),
      file: typeof parsed.file === 'string' && parsed.file.trim() ? parsed.file.trim() : DEFAULT_SYNC_FILE,
      token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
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
      provider: 'repo',
      repo: normalizeRepo(cfg?.repo),
      file: typeof cfg?.file === 'string' && cfg.file.trim() ? cfg.file.trim() : DEFAULT_SYNC_FILE,
      token: String(cfg?.token || '').trim(),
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
  return Boolean(cfg && cfg.token && cfg.repo);
}

function repoHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
}

function contentsURL(cfg) {
  const repo = normalizeRepo(cfg.repo);
  const file = String(cfg.file || DEFAULT_SYNC_FILE)
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `https://api.github.com/repos/${repo}/contents/${file}`;
}

function makeHttpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export async function pullRemoteState(cfg) {
  if (!isSyncConfigured(cfg)) {
    throw makeHttpError('Cloud sync is not configured.', 0);
  }
  const res = await fetch(contentsURL(cfg), {
    method: 'GET',
    headers: repoHeaders(cfg.token),
    cache: 'no-store',
  });
  if (res.status === 404) {
    return { state: null, sha: null };
  }
  if (!res.ok) {
    throw makeHttpError(`GitHub API error (${res.status}): could not pull remote state.`, res.status);
  }
  const data = await res.json();
  let jsonText = '';
  if (typeof data?.content === 'string' && data.content.trim()) {
    jsonText = decodeBase64UTF8(data.content);
  } else if (data?.download_url) {
    const rawRes = await fetch(data.download_url, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      cache: 'no-store',
    });
    if (!rawRes.ok) {
      throw makeHttpError(`GitHub raw download failed (${rawRes.status}).`, rawRes.status);
    }
    jsonText = await rawRes.text();
  } else {
    return { state: null, sha: data?.sha || null };
  }
  const parsed = JSON.parse(jsonText);
  return {
    state: validateAndNormalizeState(parsed),
    sha: data?.sha || null,
  };
}

export async function pushRemoteState(cfg, state, sha = null) {
  if (!isSyncConfigured(cfg)) {
    throw makeHttpError('Cloud sync is not configured.', 0);
  }
  const body = {
    message: 'Sync Money OS state',
    content: encodeBase64UTF8(JSON.stringify(state, null, 2)),
    ...(sha ? { sha } : {}),
  };
  const res = await fetch(contentsURL(cfg), {
    method: 'PUT',
    headers: repoHeaders(cfg.token),
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw makeHttpError(`GitHub API error (${res.status}): could not push remote state.`, res.status);
  }
  const data = await res.json().catch(() => ({}));
  return {
    sha: data?.content?.sha || null,
  };
}

async function performSyncAttempt(localState, cfg) {
  const { state: remoteState, sha } = await pullRemoteState(cfg);
  const mergedState = remoteState ? mergeStates(localState, remoteState) : validateAndNormalizeState(localState);
  await pushRemoteState(cfg, mergedState, sha);
  return mergedState;
}

export async function syncNow(localState, cfg = getSyncConfig()) {
  if (!isSyncConfigured(cfg)) {
    return { status: 'error', message: 'Cloud sync is not configured.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline' };
  }

  try {
    let mergedState;
    try {
      mergedState = await performSyncAttempt(localState, cfg);
    } catch (err) {
      // Retry ONCE on HTTP 409 SHA conflict (concurrent multi-device push)
      if (err && err.status === 409) {
        mergedState = await performSyncAttempt(localState, cfg);
      } else {
        throw err;
      }
    }

    const syncedAt = new Date().toISOString();
    const stored = getSyncConfig();
    if (
      stored &&
      stored.token === cfg.token &&
      normalizeRepo(stored.repo) === normalizeRepo(cfg.repo)
    ) {
      saveSyncConfig({ ...stored, lastSyncAt: syncedAt });
    }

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
    throw new Error('Sync config with token and repo is required.');
  }
  const cleanBase = String(baseUrl || '').split('?')[0].split('#')[0];
  // Compact { r, t } payload keeps QR code low-density and ultra-scannable
  const payload = JSON.stringify({
    r: normalizeRepo(cfg.repo),
    t: String(cfg.token).trim(),
  });
  return `${cleanBase}?pair=${base64UrlEncode(payload)}`;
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
    if (!parsed || typeof parsed !== 'object') return null;

    const repoRaw = parsed.r || parsed.repo;
    const tokenRaw = parsed.t || parsed.token;
    if (typeof repoRaw === 'string' && repoRaw.trim() && typeof tokenRaw === 'string' && tokenRaw.trim()) {
      return {
        repo: normalizeRepo(repoRaw),
        file: DEFAULT_SYNC_FILE,
        token: tokenRaw.trim(),
      };
    }
    return null;
  } catch {
    return null;
  }
}
