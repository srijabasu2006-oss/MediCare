import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DRUG_CATALOG,
  INTERACTION_RULES,
  INITIAL_PROFILES,
} from './clinicalDataset';

const DATA_DIR = path.join(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'medicare-db.json');
const FDA_PATH = path.join(DATA_DIR, 'openfda-drugs.json');

export const SESSION_COOKIE_NAME = 'medicare_patient_id';

export function getTodayDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function hashPin(pin, existingSalt = null) {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPin(inputPin, storedPinOrHash) {
  if (!storedPinOrHash) return false;
  const rawInput = String(inputPin || '').trim();
  if (!rawInput) return false;

  // Legacy plaintext compatibility during migration
  if (!String(storedPinOrHash).includes(':')) {
    return rawInput === String(storedPinOrHash);
  }

  const [salt, expectedHex] = String(storedPinOrHash).split(':');
  if (!salt || !expectedHex) return false;
  const candidateHex = crypto.scryptSync(rawInput, salt, 32).toString('hex');
  const a = Buffer.from(candidateHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function inferTime24FromSchedule(schedule = '') {
  const match = String(schedule).match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (match) {
    let hour = parseInt(match[1], 10);
    const min = match[2];
    const ampm = (match[3] || '').toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    if (hour >= 0 && hour <= 23) {
      return `${String(hour).padStart(2, '0')}:${min}`;
    }
  }
  const s = schedule.toLowerCase();
  if (s.includes('early')) return '06:30';
  if (s.includes('before breakfast')) return '07:30';
  if (s.includes('breakfast') || s.includes('morning')) return '08:30';
  if (s.includes('lunch') || s.includes('afternoon')) return '13:30';
  if (s.includes('dinner') || s.includes('evening')) return '20:00';
  if (s.includes('bed') || s.includes('night')) return '21:30';
  return '09:00';
}

export function inferPeriodFromSchedule(schedule = '') {
  const time24 = inferTime24FromSchedule(schedule);
  const hour = parseInt(time24.split(':')[0], 10);
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  if (hour < 21) return 'evening';
  return 'night';
}

function buildSeedDoseLogs(medications = [], adherenceHistory = []) {
  const todayKey = getTodayDateKey();
  const logs = {};

  // Seed today's log from initial status
  const todayEntries = {};
  for (const med of medications) {
    if (med.status === 'taken') {
      todayEntries[String(med.id)] = {
        status: 'taken',
        takenAt: med.lastTakenAt || '08:30 AM',
      };
    }
  }
  logs[todayKey] = todayEntries;

  // Seed past days from adherenceHistory if present
  const now = new Date();
  for (let i = 0; i < adherenceHistory.length; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - (adherenceHistory.length - i));
    const key = getTodayDateKey(d);
    const takenTarget = adherenceHistory[i]?.taken || 0;
    const dayMap = {};
    for (let j = 0; j < Math.min(takenTarget, medications.length); j++) {
      dayMap[String(medications[j].id)] = { status: 'taken', takenAt: '09:00 AM' };
    }
    logs[key] = dayMap;
  }

  return logs;
}

function cloneProfile(profile) {
  const { pin, ...restPatient } = profile.patient;
  const meds = profile.medications.map((m) => ({
    ...m,
    time24: m.time24 || inferTime24FromSchedule(m.schedule),
  }));
  return {
    patient: {
      ...restPatient,
      pinHash: hashPin(pin || '1234'),
    },
    medications: meds,
    doseLogs: buildSeedDoseLogs(meds, profile.adherenceHistory),
    vitals: profile.vitals.map((v) => ({ ...v })),
    adherenceHistory: (profile.adherenceHistory || []).map((a) => ({ ...a })),
  };
}

function createSeedState() {
  const profiles = {};
  for (const p of INITIAL_PROFILES) {
    profiles[p.patient.id] = cloneProfile(p);
  }
  return {
    activeDefaultId: INITIAL_PROFILES[0].patient.id,
    profiles,
    updatedAt: new Date().toISOString(),
  };
}

function normalizeProfile(entry) {
  if (!entry || !entry.patient) return null;
  let mutated = false;

  // Migrate plaintext pin to scrypt hash automatically
  if (entry.patient.pin && !entry.patient.pinHash) {
    entry.patient.pinHash = hashPin(entry.patient.pin);
    delete entry.patient.pin;
    mutated = true;
  }

  if (!entry.doseLogs) {
    entry.doseLogs = buildSeedDoseLogs(entry.medications || [], entry.adherenceHistory || []);
    mutated = true;
  }

  for (const m of entry.medications || []) {
    if (!m.time24) {
      m.time24 = inferTime24FromSchedule(m.schedule);
      mutated = true;
    }
  }

  return mutated;
}

export function readStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const seed = createSeedState();
      fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }

    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);

    if (!parsed || !parsed.profiles) {
      const seed = createSeedState();
      fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }

    let needsSave = false;
    for (const key of Object.keys(parsed.profiles)) {
      if (normalizeProfile(parsed.profiles[key])) {
        needsSave = true;
      }
    }
    if (needsSave) {
      fs.writeFileSync(STORE_PATH, JSON.stringify(parsed, null, 2), 'utf8');
    }

    return parsed;
  } catch (err) {
    console.error('Failed to read store, falling back to seed state:', err);
    return createSeedState();
  }
}

export function writeStore(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const payload = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(STORE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  return payload;
}

export function resetStore() {
  return writeStore(createSeedState());
}

export function getProfileRecord(store, patientId) {
  const keys = Object.keys(store.profiles || {});
  if (keys.length === 0) return { id: null, record: null };
  const id =
    patientId && store.profiles[patientId]
      ? patientId
      : store.profiles[store.activeDefaultId]
      ? store.activeDefaultId
      : keys[0];
  return { id, record: store.profiles[id] };
}

/**
 * Hydrates a profile's medications for the real current calendar date (`YYYY-MM-DD`).
 * Yesterday's taken statuses remain recorded in `doseLogs`, while a new day starts fresh.
 */
export function getHydratedMedications(record, dateKey = getTodayDateKey()) {
  if (!record) return [];
  const todayLog = (record.doseLogs && record.doseLogs[dateKey]) || {};
  return (record.medications || []).map((med) => {
    const entry = todayLog[String(med.id)];
    return {
      ...med,
      time24: med.time24 || inferTime24FromSchedule(med.schedule),
      status: entry?.status === 'taken' ? 'taken' : 'pending',
      lastTakenAt: entry?.takenAt || null,
    };
  });
}

export function computeAdherenceHistory(record, days = 6) {
  if (!record) return [];
  const total = Math.max(1, (record.medications || []).length);
  const logs = record.doseLogs || {};
  const now = new Date();
  const out = [];

  for (let offset = days; offset >= 1; offset--) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const key = getTodayDateKey(d);
    const dayLog = logs[key];
    if (!dayLog) continue;
    const taken = Object.values(dayLog).filter((v) => v?.status === 'taken').length;
    out.push({
      day: d.toLocaleDateString('en-US', { weekday: 'short' }),
      date: d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }),
      rate: Math.min(100, Math.round((taken / total) * 100)),
      taken,
      total,
    });
  }

  return out.length > 0 ? out : record.adherenceHistory || [];
}

export function sanitizePatient(patient) {
  if (!patient) return null;
  const { pin, pinHash, ...safe } = patient;
  return safe;
}

export function getPublicProfiles(store) {
  const todayKey = getTodayDateKey();
  return Object.values(store.profiles || {}).map((entry) => {
    const meds = getHydratedMedications(entry, todayKey);
    return {
      ...sanitizePatient(entry.patient),
      medicationCount: meds.length,
      pendingCount: meds.filter((m) => m.status !== 'taken').length,
    };
  });
}

export function findFdaRecordsByNdcs(ndcs = []) {
  try {
    if (!fs.existsSync(FDA_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(FDA_PATH, 'utf8'));
    const wanted = new Set(ndcs);
    return (parsed.results || []).filter((item) => wanted.has(item.ndc));
  } catch {
    return [];
  }
}

export function createElderProfile({
  name,
  age,
  phone,
  email,
  pin,
  trustedDevice = false,
  bloodGroup,
  allergies = [],
  conditions,
  physician,
  doctorPhone,
  emergencyContact,
  emergencyPhone,
  starterNdcs = [],
}) {
  const store = readStore();
  const slugBase =
    String(name || 'elder')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'elder';
  const id = `${slugBase}-${Date.now().toString().slice(-4)}`;

  const fdaMatches = findFdaRecordsByNdcs(starterNdcs);
  const medications = fdaMatches.map((drug, idx) => {
    const strength = (drug.active_ingredients || [])
      .slice(0, 2)
      .map((a) => a.strength)
      .filter(Boolean)
      .join(' / ');
    const displayName = strength
      ? `${drug.brand_name} ${strength.replace(/\/1/g, '')}`
      : drug.brand_name || drug.generic_name;
    const category =
      drug.pharm_class?.[0]?.replace(/\s*\[.*?\]/g, '') ||
      drug.dosage_form ||
      'FDA Registered Drug';
    const schedule =
      idx === 0 ? 'Morning (8:30 AM)' : idx === 1 ? 'After Lunch (1:30 PM)' : 'Bedtime (9:00 PM)';
    return {
      id: idx + 1,
      name: displayName,
      ndc: drug.ndc,
      manufacturer: drug.labeler_name || '',
      category,
      schedule,
      time24: inferTime24FromSchedule(schedule),
      period: idx === 0 ? 'morning' : idx === 1 ? 'afternoon' : 'night',
      stock: 30,
      instructions: `Take as directed (${drug.dosage_form || 'oral'})`,
    };
  });

  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
  const newProfile = {
    patient: {
      id,
      name: name.trim(),
      age: Number(age) || 70,
      phone: String(phone || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      pinHash: hashPin(String(pin || '1234').trim()),
      trustedDevice: Boolean(trustedDevice),
      bloodGroup: bloodGroup || 'O+',
      allergies: Array.isArray(allergies)
        ? allergies
        : String(allergies || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
      conditions: Array.isArray(conditions)
        ? conditions
        : String(conditions || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
      physician: physician || 'Family Physician',
      doctorPhone: String(doctorPhone || '').trim(),
      emergencyContact: emergencyContact || 'Family Caregiver',
      emergencyPhone: String(emergencyPhone || phone || '').trim(),
    },
    medications,
    doseLogs: { [getTodayDateKey()]: {} },
    vitals: [
      {
        id: 1,
        date: today,
        recordedAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        systolic: 120,
        diastolic: 80,
        blood_pressure: '120/80 mmHg',
        blood_sugar: '98 mg/dL',
        sugarValue: 98,
        heartRate: 72,
        spo2: 98,
        notes: 'Initial baseline on profile creation',
      },
    ],
    adherenceHistory: [],
  };

  store.profiles[id] = newProfile;
  store.activeDefaultId = id;
  writeStore(store);
  return { id, record: newProfile };
}

export function findCatalogMatch(name = '') {
  const q = name.trim().toLowerCase();
  if (!q) return null;
  return (
    DRUG_CATALOG.find(
      (d) =>
        q.includes(d.generic) ||
        d.name.toLowerCase().includes(q) ||
        q.includes(d.name.toLowerCase().split(' ')[0])
    ) || null
  );
}

export function evaluateInteractions(medications = []) {
  const normalizedMeds = medications.map((m) => ({
    id: m.id,
    name: m.name,
    lower: m.name.toLowerCase(),
  }));

  const findings = [];

  for (const rule of INTERACTION_RULES) {
    const matchesA = normalizedMeds.filter((m) =>
      rule.groupA.some((kw) => m.lower.includes(kw))
    );
    const matchesB = normalizedMeds.filter((m) =>
      rule.groupB.some((kw) => m.lower.includes(kw))
    );

    if (matchesA.length === 0 || matchesB.length === 0) continue;

    let matchedPair = null;
    for (const a of matchesA) {
      for (const b of matchesB) {
        if (a.id !== b.id) {
          matchedPair = [a.name, b.name];
          break;
        }
      }
      if (matchedPair) break;
    }

    if (!matchedPair && rule.requireDistinct) continue;
    if (!matchedPair) continue;

    findings.push({
      id: rule.id,
      severity: rule.severity,
      title: rule.title,
      drugs: matchedPair,
      detail: rule.detail,
      recommendation: rule.recommendation,
    });
  }

  const rank = { critical: 0, moderate: 1, caution: 2 };
  findings.sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));

  return findings;
}

export function evaluateAgeSafety(medicationName, age) {
  const med = (medicationName || '').trim().toLowerCase();
  const numericAge = Number(age);
  const catalogItem = findCatalogMatch(med);

  if (!med || Number.isNaN(numericAge) || numericAge < 0 || numericAge > 120) {
    return {
      safe: false,
      severity: 'caution',
      warning: 'Please provide a valid medication name and patient age (0-120).',
      recommendation: 'Verify patient age before running clinical safety screening.',
      category: 'Validation',
    };
  }

  if (numericAge < 18) {
    if (med.includes('aspirin')) {
      return {
        safe: false,
        severity: 'critical',
        warning: `Contraindicated for age ${numericAge}: Aspirin carries risk of Reye's Syndrome in children and adolescents.`,
        recommendation: 'Avoid Aspirin under age 16-18 unless prescribed by a pediatric specialist. Consider weight-dosed Acetaminophen.',
        category: catalogItem?.category || 'Antiplatelet / Salicylate',
      };
    }
    if (catalogItem?.pediatricWarning) {
      return {
        safe: false,
        severity: 'moderate',
        warning: `Pediatric Advisory (Age ${numericAge}): ${catalogItem.pediatricWarning}`,
        recommendation: 'Confirm weight-based pediatric dosing (mg/kg) with a pediatrician before administering.',
        category: catalogItem.category,
      };
    }
  }

  if (numericAge >= 65) {
    if (catalogItem?.beers65Plus) {
      return {
        safe: false,
        severity: catalogItem.beers65Plus.includes('AVOID') ? 'critical' : 'moderate',
        warning: `AGS Beers Criteria Alert (Age ${numericAge}): ${catalogItem.beers65Plus}`,
        recommendation: 'Review safer geriatric alternatives with the prescribing physician and monitor for dizziness, falls, or GI symptoms.',
        category: catalogItem.category,
      };
    }

    const fallbackBeers = ['benadryl', 'diphenhydramine', 'diazepam', 'valium', 'xanax', 'alprazolam', 'zolpidem', 'indomethacin', 'amitriptyline', 'chlorpheniramine'];
    if (fallbackBeers.some((drug) => med.includes(drug))) {
      return {
        safe: false,
        severity: 'critical',
        warning: `AGS Beers Criteria High-Risk Flag (Age ${numericAge}): High anticholinergic or CNS depressant risk in older adults.`,
        recommendation: 'Strongly associated with confusion, urinary retention, and falls in adults 65+. Request a safer non-sedating alternative.',
        category: 'Beers Criteria List',
      };
    }
  }

  return {
    safe: true,
    severity: 'safe',
    warning: `No major age-specific contraindications flagged for ${catalogItem?.name || medicationName} at age ${numericAge}.`,
    recommendation: catalogItem?.defaultInstructions || 'Follow prescribed dosage, hydration, and food timing instructions.',
    category: catalogItem?.category || 'General Medication',
  };
}

export function parseBpAndSugar(bpStr = '', sugarStr = '') {
  const bpMatch = String(bpStr).match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  const systolic = bpMatch ? parseInt(bpMatch[1], 10) : null;
  const diastolic = bpMatch ? parseInt(bpMatch[2], 10) : null;

  const sugarMatch = String(sugarStr).match(/(\d{2,3})/);
  const sugarValue = sugarMatch ? parseInt(sugarMatch[1], 10) : null;

  return { systolic, diastolic, sugarValue };
}

