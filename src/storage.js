// Money OS — IITD Edition
// LocalStorage persistence & JSON backup export/import

import { createSampleState, todayISO, validateAndNormalizeState } from './model.js';

export const STORAGE_KEY = 'money_os_iitd_v1';

export function loadState(refDate = new Date()) {
  try {
    if (typeof localStorage === 'undefined') {
      return createSampleState(refDate);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSampleState(refDate);
    }
    const parsed = JSON.parse(raw);
    return validateAndNormalizeState(parsed);
  } catch {
    return createSampleState(refDate);
  }
}

export function saveState(state) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportStateJSON(state) {
  return JSON.stringify(state, null, 2);
}

export function parseImportedJSON(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('Backup file is empty.');
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Backup file is not valid JSON.');
  }
  return validateAndNormalizeState(parsed);
}

export function downloadBackup(state) {
  const json = exportStateJSON(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `money-os-backup-${todayISO()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
