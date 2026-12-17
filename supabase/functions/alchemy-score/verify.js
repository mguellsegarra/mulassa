// Server-side verification for Mulassa Alchemy progress (supabase/functions/alchemy-score):
// validates that every reported element is craftable from BASE ∪ already-held elements using the exact recipes
// from sim/, and rejects implausible active-time pacing. Pure JS so tests/jocs/alchemy-verify.mjs runs it in Node.
import { BASE, RECIPES, RETIRED, VALLS } from './sim/recipes.js';
import { RULES_VERSION, MIN_STEP_MS, MIN_AVG_MS, AVG_AFTER, MAX_PLAY_MS, MAX_HINTS } from './sim/progress-log.js';

export const MAX_BYTES = 16384; // a full 207-step derivation chain is ~5 KB
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
function parseStartedAt(s) {
  if (s == null) return null;
  if (typeof s !== 'string') return false;
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== d) return false;
  return s;
}
const BASE_SET = new Set(BASE);
const ALL_SET = new Set([...BASE, ...RECIPES.map(r => r[2])]);
const MAX_STEPS = ALL_SET.size - BASE_SET.size;

// Fast order-insensitive recipe lookup: "a\0b" -> Set of valid results. Retired ways too: an older save resends them.
const RECIPE_MAP = new Map();
for (const [a, b, r] of [...RECIPES, ...RETIRED]) {
  const key = a <= b ? `${a}\0${b}` : `${b}\0${a}`;
  let set = RECIPE_MAP.get(key);
  if (!set) { set = new Set(); RECIPE_MAP.set(key, set); }
  set.add(r);
}

const isRecipe = (a, b, r) => RECIPE_MAP.get(a <= b ? `${a}\0${b}` : `${b}\0${a}`)?.has(r) === true;

export function verifyProgress(body, server = { found: [], devicePlayMs: 0, deviceTimed: true }) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'invalid' };
  const { v, deviceId, steps, playMs, hints, timed } = body;
  const startedAt = parseStartedAt(body.startedAt);
  if (startedAt === false) return { ok: false, error: 'invalid' };
  if (v !== RULES_VERSION) return { ok: false, error: 'version' };
  if (typeof deviceId !== 'string' || !UUID_RE.test(deviceId)) return { ok: false, error: 'invalid' };
  if (typeof timed !== 'boolean') return { ok: false, error: 'invalid' };
  if (!Number.isInteger(hints) || hints < 0 || hints > MAX_HINTS) return { ok: false, error: 'invalid' };
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > MAX_STEPS) return { ok: false, error: 'invalid' };

  const prevMs = Number.isInteger(server.devicePlayMs) && server.devicePlayMs >= 0 ? server.devicePlayMs : 0;
  if (timed) {
    if (!Number.isInteger(playMs) || playMs < 0 || playMs > MAX_PLAY_MS) return { ok: false, error: 'invalid' };
    if (playMs < prevMs) return { ok: false, error: 'implausible' };
  } else if (playMs !== null) {
    return { ok: false, error: 'invalid' };
  }

  const serverFound = Array.isArray(server.found) ? server.found.filter(id => ALL_SET.has(id)) : [];
  const known = new Set([...BASE, ...serverFound]);
  const seenSteps = new Set();
  let newCount = 0;

  for (const step of steps) {
    if (!Array.isArray(step) || step.length !== 3) return { ok: false, error: 'invalid' };
    const [a, b, r] = step;
    if (typeof a !== 'string' || typeof b !== 'string' || typeof r !== 'string') return { ok: false, error: 'invalid' };
    if (!ALL_SET.has(a) || !ALL_SET.has(b) || !ALL_SET.has(r) || BASE_SET.has(r)) return { ok: false, error: 'invalid' };
    if (seenSteps.has(r)) return { ok: false, error: 'invalid' };
    seenSteps.add(r);
    if (!known.has(a) || !known.has(b) || !isRecipe(a, b, r)) return { ok: false, error: 'mismatch' };
    if (!known.has(r)) {
      known.add(r);
      newCount++;
    }
  }

  if (known.size < BASE_SET.size + 1) return { ok: false, error: 'invalid' };

  if (timed) {
    const deltaMs = playMs - prevMs;
    if (newCount > 0 && deltaMs < newCount * MIN_STEP_MS) return { ok: false, error: 'implausible' };
    if (seenSteps.size > 0 && playMs < seenSteps.size * MIN_STEP_MS) return { ok: false, error: 'implausible' };
    if (seenSteps.size >= AVG_AFTER && playMs < seenSteps.size * MIN_AVG_MS) return { ok: false, error: 'implausible' };
  }

  const found = [...known];
  const elements = found.length;
  const valls = found.filter(id => VALLS.has(id)).length;
  return { ok: true, deviceId, found, elements, valls, playMs, hints, timed, newCount, startedAt };
}
