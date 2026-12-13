// combat.js — the arithmetic of a blow: hit chance from terrain and height,
// damage after armour, counterattacks, and a plain-words reason for every miss.
import { manhattan, terrainAt } from "./board.js";

/** Deterministic seeded dice, so a battle can be replayed from its seed. */
export function makeDice(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * Preview one strike before it is committed — this is what the panel shows:
 * hit chance, expected damage, whether a counterattack comes back, and why
 * the odds are what they are ("forest cover", "high ground", ...).
 */
export function previewStrike(state, attacker, defender) {
  const ground = terrainAt(state, defender.x, defender.y);
  const perch = terrainAt(state, attacker.x, attacker.y);
  let hit = 86 - ground.cover;
  const reasons = [];
  if (ground.cover) reasons.push(`${ground.name.toLowerCase()} cover -${ground.cover}%`);
  if (perch.high && !ground.high) { hit += 10; reasons.push("high ground +10%"); }
  if (ground.high && !perch.high) reasons.push("shooting uphill");
  hit = Math.max(35, Math.min(98, hit));
  const damage = Math.max(1, attacker.atk - defender.def + (perch.high ? 1 : 0));
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const counter = defender.hp - damage > 0 && dist >= defender.minR && dist <= defender.maxR
    ? { hit: Math.max(35, 80 - terrainAt(state, attacker.x, attacker.y).cover),
        damage: Math.max(1, defender.atk - attacker.def) }
    : null;
  return { hit, damage, counter, reasons, kills: damage >= defender.hp };
}

/** Roll one strike. Returns what happened, including the reason for a miss. */
export function resolveStrike(state, attacker, defender, dice, power = 0) {
  const p = previewStrike(state, attacker, defender);
  const roll = Math.floor(dice() * 100) + 1;
  if (roll > p.hit) {
    const why = p.reasons.length ? p.reasons[0].replace(/ -\d+%/, "") : "a clean dodge";
    return { hit: false, roll, chance: p.hit, damage: 0, why, killed: false };
  }
  const variance = Math.floor(dice() * 3) - 1; // -1..+1
  const damage = Math.max(1, p.damage + power + variance);
  defender.hp = Math.max(0, defender.hp - damage);
  attacker.dealt += damage;
  const killed = defender.hp === 0;
  if (killed) { defender.dead = true; attacker.kills++; }
  return { hit: true, roll, chance: p.hit, damage, why: "", killed };
}
