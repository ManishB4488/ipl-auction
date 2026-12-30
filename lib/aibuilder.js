// Builds the AI's Budget XI: a legal 15-player squad within 100 credits.
import { SQUAD_SIZE, bestXI, budgetPickProblem, spent } from './teamrules';
import { BUDGET, playerPrice, playerRating } from './rating';

const PLAN = ['Wicketkeeper', 'Batter', 'Batter', 'Batter', 'Bowler', 'Bowler', 'Bowler', 'All-rounder', 'All-rounder', null, null];

export function buildAI(players, avoid = [], rnd = Math.random) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const squad = [];
    for (let i = 0; i < SQUAD_SIZE; i++) {
      const xiLeft = PLAN.length - i, bench = SQUAD_SIZE - Math.max(i, PLAN.length);
      const aim = xiLeft > 0 ? (BUDGET - spent(squad) - bench) / xiLeft : 1;       // credits per remaining XI place
      const ok = players.filter((p) => (!PLAN[i] || p.role === PLAN[i]) && (i < PLAN.length || !p.overseas)
        && playerPrice(p) <= Math.ceil(aim) + 1 && !budgetPickProblem(squad, p, avoid));
      if (!ok.length) break;
      ok.sort((a, b) => playerRating(b) - playerRating(a));
      squad.push(ok[Math.floor(rnd() * Math.min(12, ok.length))]);                   // some variety between matches
    }
    const xi = squad.length === SQUAD_SIZE && bestXI(squad);
    if (xi) {
      const [c, v] = [...xi].sort((a, b) => playerRating(b) - playerRating(a));
      return { squad: squad.map((p) => p.id), xi: xi.map((p) => p.id), captain: c.id, vice: v.id };
    }
  }
  throw new Error('AI could not build a team');
}
