// Draft XI rules. Snake order: A, B, B, A, A, B...
import { bestXI, pickProblem, SQUAD_SIZE } from './teamrules';
import { playerRating } from './rating';

export const draftTurn = (n) => (Math.floor((n + 1) / 2) % 2 ? 'B' : 'A');

// The AI's pick (also "Auto pick"): a strong player, with a bonus for roles the squad still needs.
export function draftChoice(players, squad, taken, rnd = Math.random) {
  const count = (role) => squad.filter((p) => p.role === role).length;
  const need = { Wicketkeeper: count('Wicketkeeper') < 1 ? 8 : count('Wicketkeeper') > 1 ? -12 : 0, Batter: count('Batter') < 4 ? 6 : 0,
    Bowler: count('Bowler') < 5 ? 6 : 0, 'All-rounder': count('All-rounder') < 3 ? 4 : 0 };
  const ok = players.filter((p) => !pickProblem(squad, p, { taken }))
    .map((p) => [p, playerRating(p) + need[p.role] - (p.overseas && squad.filter((x) => x.overseas).length >= 6 ? 20 : 0)])
    .sort((a, b) => b[1] - a[1]);
  return ok.length ? ok[Math.floor(rnd() * Math.min(3, ok.length))][0] : null;
}

export function autoTeam(squad) {
  const xi = bestXI(squad);
  if (!xi || squad.length !== SQUAD_SIZE) return null;
  const [c, v] = [...xi].sort((a, b) => playerRating(b) - playerRating(a));
  return { squad: squad.map((p) => p.id), xi: xi.map((p) => p.id), captain: c.id, vice: v.id };
}
