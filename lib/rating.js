// Game ratings and Budget XI prices. Pure code (no React, no database) so the browser and the server both use it.
// Uses players.rating (from recent form, see team_ratings.sql); without it, an estimate from the base price.

// rp = anything with base_lakh (a room_players row or a players row), p = the player row
export const baseRating = (rp, p) => { if (p.rating != null) return p.rating; const b = rp.base_lakh; const r = b >= 200 ? 90 : b >= 150 ? 80 : b >= 125 ? 75 : b >= 100 ? 70 : b >= 75 ? 62 : b >= 50 ? 52 : b >= 40 ? 46 : 40; return Math.min(99, r + (p.capped === 'Capped' ? 3 : 0)); };

// rating of a row from the `players` table (standalone matches have no auction price)
export const playerRating = (p) => baseRating(p, p);

export const BUDGET = 100;
export const priceOfRating = (r) => (r >= 90 ? 12 : r >= 80 ? 9 : r >= 70 ? 7 : r >= 60 ? 5 : r >= 50 ? 3 : 1);
export const playerPrice = (p) => priceOfRating(playerRating(p));
