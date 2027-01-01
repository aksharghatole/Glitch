// Save/load using localStorage. NFS-style package.

import { normalizeGarageSave } from './garage.js';

const KEY = 'glitch_runner_save_v1';
const SAVE_VERSION = 2;

const DEFAULT = {
  schemaVersion: SAVE_VERSION,
  cash: 0,
  heatRecord: 0,
  citiesUnlocked: ['neon_district'],
  currentCity: 'neon_district',
  ownedCars: ['starter'],
  equippedCar: 'starter',
  ownedParts: {},
  equippedParts: {},
  milestones: {},
  trialRecords: {},
  raceRecords: {},
  settings: {
    ctrlMode: 'wasd',
    audioVolume: 0.5,
    audioMuted: false,
  },
};

function migrateSave(parsed, mode) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new TypeError('Save data must be an object.');
  }
  const sourceVersion = Number.isSafeInteger(parsed.schemaVersion) && parsed.schemaVersion > 0
    ? parsed.schemaVersion : 1;
  if (sourceVersion > SAVE_VERSION) return null;

  // Version 1 saves had no schemaVersion. Merge them over current defaults so
  // newly introduced fields are initialized without dropping existing progress.
  const savedSettings = parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)
    ? parsed.settings : {};
  const audioVolume = Number.isFinite(savedSettings.audioVolume)
    ? Math.max(0, Math.min(1, savedSettings.audioVolume)) : DEFAULT.settings.audioVolume;
  const audioMuted = typeof savedSettings.audioMuted === 'boolean'
    ? savedSettings.audioMuted : DEFAULT.settings.audioMuted;

  return normalizeGarageSave({
    ...structuredClone(DEFAULT),
    ...parsed,
    schemaVersion: SAVE_VERSION,
    settings: { ...DEFAULT.settings, ctrlMode: mode, ...savedSettings, audioVolume, audioMuted },
  });
}

export const Save = {
  data: null,
  readOnly: false,
  // True means loading or the most recent write failed. Callers can surface
  // this state instead of treating fallback defaults as persisted progress.
  loadFailed: false,

  load() {
    this.readOnly = false;
    this.loadFailed = false;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const mode = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'both' : 'wasd';
      const migrated = migrateSave(parsed, mode);
      if (migrated === null) {
        // Never overwrite progress written by a newer game version.
        this.readOnly = true;
        this.data = structuredClone(DEFAULT);
      } else {
        this.data = migrated;
      }
    } catch (e) {
      this.loadFailed = true;
      this.data = structuredClone(DEFAULT);
    }
    return this.data;
  },

  save() {
    if (this.readOnly) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
      this.loadFailed = false;
      return true;
    } catch (e) {
      this.loadFailed = true;
      return false;
    }
  },

  reset() {
    // An older game version must never erase a save written by a newer one,
    // even when the player explicitly requests a local reset.
    if (this.readOnly) return false;

    const previousData = this.data;
    this.data = structuredClone(DEFAULT);
    if (this.save()) return true;

    // A failed write must not leave the running session reset while the
    // browser still retains the old save. Keep both views consistent.
    this.data = previousData;
    return false;
  },
};
