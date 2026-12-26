// Team rules for Standalone Match Arena. Pure code: used by the screens and checked again on the server.
// A "player" is a row from the `players` table (id, role, overseas, capped, base_lakh).
import { BUDGET, playerPrice, playerRating } from './rating';

export const SQUAD_SIZE = 15;
export const XI_SIZE = 11;
export const MAX_OS_XI = 4;
export const MIN_ROLES = { wk: 1, bat: 3, bowl: 5 };        // bowl = Bowlers + All-rounders
const LABEL = { wk: 'wicketkeeper', bat: 'batter', bowl: 'bowling option (bowler or all-rounder)' };

const group = (p) => (p.role === 'Wicketkeeper' ? 'wk' : p.role === 'Batter' ? 'bat' : 'bowl');
const isOs = (p) => !!(p.overseas ?? p.ovs);               // `ovs` is the match engine's name for overseas

// list of problems with a playing XI; an empty list means it is legal
export function xiProblems(xi, captain, vice) {
  const out = [];
  if (xi.length !== XI_SIZE) out.push(`Pick exactly ${XI_SIZE} players (you have ${xi.length})`);
  if (new Set(xi.map((p) => p.id)).size !== xi.length) out.push('The same player is picked twice');
  Object.entries(MIN_ROLES).forEach(([g, min]) => { if (xi.filter((p) => group(p) === g).length < min) out.push(`Need at least ${min} ${LABEL[g]}${min > 1 ? 's' : ''}`); });
  const os = xi.filter(isOs).length;
  if (os > MAX_OS_XI) out.push(`${os} overseas players (maximum ${MAX_OS_XI})`);
  if (captain !== undefined) {
    const ids = xi.map((p) => p.id);
    if (!ids.includes(captain)) out.push('Choose a captain from the XI');
    if (!ids.includes(vice) || vice === captain) out.push('Choose a different vice-captain from the XI');
  }
  return out;
}

// Can this part-built squad still end up containing a legal XI?
export function canStillBeLegal(squad, size = SQUAD_SIZE) {
  if (squad.length > size) return false;
  const os = squad.filter(isOs), ind = squad.filter((p) => !isOs(p));
  let fromOs = 0, short = 0;
  Object.entries(MIN_ROLES).forEach(([g, min]) => {
    const need = Math.max(0, min - ind.filter((p) => group(p) === g).length);
    const cover = Math.min(need, os.filter((p) => group(p) === g).length);
    fromOs += cover; short += need - cover;
  });
  if (fromOs > MAX_OS_XI) { short += fromOs - MAX_OS_XI; }
  const places = XI_SIZE - (ind.length + Math.min(MAX_OS_XI, os.length));
  return Math.max(short, places) <= size - squad.length;
}

export const spent = (squad) => squad.reduce((t, p) => t + playerPrice(p), 0);

// Why a player cannot be added, or null if the pick is allowed. taken = ids already picked by EITHER side.
export function pickProblem(squad, player, { taken = [], budget = null } = {}) {
  if (squad.length >= SQUAD_SIZE) return 'Your squad is full';
  if (taken.includes(player.id) || squad.some((p) => p.id === player.id)) return 'Player already picked';
  if (!canStillBeLegal([...squad, player])) return 'This pick would make a legal XI impossible';
  // keep at least 1 credit for every place still empty
  if (budget != null && spent(squad) + playerPrice(player) + (SQUAD_SIZE - squad.length - 1) > budget) return 'Not enough budget';
  return null;
}
export const budgetPickProblem = (squad, player, taken) => pickProblem(squad, player, { taken, budget: BUDGET });

// strongest legal XI from a squad (checks every combination: at most 1365 for 15 players), in batting order; null if none
export function bestXI(squad) {
  let best = null, top = -1;
  const walk = (start, pickd) => {
    if (pickd.length === XI_SIZE) {
      const score = pickd.reduce((t, p) => t + playerRating(p), 0);
      if (score > top && !xiProblems(pickd).length) { top = score; best = [...pickd]; }
      return;
    }
    for (let i = start; i <= squad.length - (XI_SIZE - pickd.length); i++) { pickd.push(squad[i]); walk(i + 1, pickd); pickd.pop(); }
  };
  walk(0, []);
  const order = { Batter: 0, Wicketkeeper: 1, 'All-rounder': 2, Bowler: 3 };
  return best && best.sort((a, b) => order[a.role] - order[b.role] || playerRating(b) - playerRating(a));
}

// Impact Player: is the XI still within the overseas limit after the swap?
export const impactAllowed = (xi, outIndex, incoming) => xi.filter((p, i) => i !== outIndex && isOs(p)).length + (isOs(incoming) ? 1 : 0) <= MAX_OS_XI;
