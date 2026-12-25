// Money OS — IITD Edition (v12)
// Config-driven campus store presets (zero external dependencies, zero fabricated VPAs)

export const DEFAULT_CAMPUS_ID = 'iitd';

export const CAMPUS_PRESETS = {
  iitd: {
    id: 'iitd',
    name: 'IIT Delhi',
    shortName: 'IITD',
    stores: [
      {
        id: 'store_iitd_nightmess',
        name: 'Night Mess',
        category: 'campus',
        payeeName: 'Night Mess IITD',
        tags: ['#night-mess', '#campus'],
        smsAliases: ['night mess'],
      },
      {
        id: 'store_iitd_nescafe',
        name: 'Nescafe IITD',
        category: 'campus',
        payeeName: 'Nescafe IITD',
        tags: ['#nescafe', '#campus'],
        smsAliases: ['nescafe'],
      },
      {
        id: 'store_iitd_sda',
        name: 'SDA Market',
        category: 'sda',
        payeeName: 'SDA Market',
        tags: ['#sda', '#food'],
        smsAliases: ['sda momos', 'sda'],
      },
      {
        id: 'store_iitd_amul',
        name: 'Amul / Hostel Dairy',
        category: 'protein',
        payeeName: 'Amul Campus',
        tags: ['#protein', '#campus'],
        smsAliases: ['amul'],
      },
      {
        id: 'store_iitd_canteen',
        name: 'Hostel Canteen',
        category: 'campus',
        payeeName: 'Hostel Canteen',
        tags: ['#campus', '#chai'],
        smsAliases: ['canteen'],
      },
      {
        id: 'store_iitd_auto',
        name: 'Gate Auto / Yulu',
        category: 'commute',
        payeeName: 'Campus Auto',
        tags: ['#auto', '#commute'],
        smsAliases: ['auto'],
      },
    ],
  },
};

export function listCampusPresets() {
  return Object.values(CAMPUS_PRESETS).map((preset) => ({
    id: preset.id,
    name: preset.name,
    shortName: preset.shortName,
    storeCount: Array.isArray(preset.stores) ? preset.stores.length : 0,
  }));
}

export function getCampusPreset(campusId = DEFAULT_CAMPUS_ID) {
  const key = String(campusId || '').trim().toLowerCase();
  if (!key) return null;
  return CAMPUS_PRESETS[key] || null;
}

export function buildPresetStores(campusId = DEFAULT_CAMPUS_ID, stamp = new Date().toISOString()) {
  const preset = getCampusPreset(campusId);
  if (!preset || !Array.isArray(preset.stores)) return [];
  return preset.stores.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category || 'campus',
    campusId: preset.id,
    upiUriRaw: '',
    payeeName: s.payeeName || s.name,
    vpa: '',
    lastUsedAt: null,
    tapCount: 0,
    tags: Array.isArray(s.tags) ? [...s.tags] : [],
    smsAliases: Array.isArray(s.smsAliases) ? [...s.smsAliases] : [],
    rawParams: {},
    updatedAt: stamp,
  }));
}
