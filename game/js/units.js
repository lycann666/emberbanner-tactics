// units.js — every class on the field: stats, silhouette colours, signature ability.
// Heroes combine: the Mage softens a knot with Ember Nova, the Knight cleaves
// what is left, the Archer pierces the line behind it, the Cleric mends the cost.
export const CLASSES = {
  knight: {
    title: "Knight", hero: true, hp: 36, mov: 4, minR: 1, maxR: 1, atk: 11, def: 4, spd: 6,
    ability: "Cleave", abilityText: "Strike a foe and every foe beside it",
    main: "#3f6fb5", dark: "#24456e", trim: "#f2c14e", skin: "#e8b48c", badge: "K",
  },
  archer: {
    title: "Archer", hero: true, hp: 25, mov: 5, minR: 2, maxR: 3, atk: 10, def: 2, spd: 9,
    ability: "Piercing Shot", abilityText: "One arrow through a whole line of foes",
    main: "#4d8a4a", dark: "#2c5530", trim: "#e8dcc0", skin: "#c98a5e", badge: "A",
  },
  mage: {
    title: "Mage", hero: true, hp: 23, mov: 4, minR: 1, maxR: 2, atk: 12, def: 1, spd: 5,
    ability: "Ember Nova", abilityText: "A 3x3 burst of embers, range 3",
    main: "#7a4fa3", dark: "#4a2c66", trim: "#ff9a3c", skin: "#f0c8a0", badge: "M",
  },
  cleric: {
    title: "Cleric", hero: true, hp: 27, mov: 4, minR: 1, maxR: 1, atk: 8, def: 3, spd: 7,
    ability: "Mend", abilityText: "Restore 13 HP to an ally within 2",
    main: "#e8e2d2", dark: "#9a8a68", trim: "#f2c14e", skin: "#8a5a3c", badge: "C",
  },
  brute: {
    title: "Brute", hero: false, hp: 36, mov: 4, minR: 1, maxR: 1, atk: 12, def: 3, spd: 4,
    ability: "—", abilityText: "Slow, huge, hits like a falling gate",
    main: "#a34a3a", dark: "#66281e", trim: "#d8c8a8", skin: "#b57a52", badge: "B",
  },
  skirmisher: {
    title: "Skirmisher", hero: false, hp: 24, mov: 6, minR: 1, maxR: 1, atk: 9, def: 2, spd: 9,
    ability: "—", abilityText: "Fastest on the field; hunts the wounded",
    main: "#2e7f7a", dark: "#17504c", trim: "#cfe8e2", skin: "#d8a878", badge: "S",
  },
  hexer: {
    title: "Hexer", hero: false, hp: 23, mov: 4, minR: 2, maxR: 2, atk: 11, def: 1, spd: 6,
    ability: "—", abilityText: "Curses from two tiles away, keeps its distance",
    main: "#8a2f5e", dark: "#521a38", trim: "#7fe0c3", skin: "#c8b8d8", badge: "X",
  },
  warlord: {
    title: "Warlord Vexkar", hero: false, hp: 54, mov: 4, minR: 1, maxR: 1, atk: 14, def: 5, spd: 5,
    ability: "—", abilityText: "Boss of the host. Rout him and the banner is yours",
    main: "#3a3f4a", dark: "#1c1f26", trim: "#e03a2e", skin: "#c98a5e", badge: "W", boss: true,
  },
};

const HERO_NAMES = { knight: "Ser Branna", archer: "Wren", mage: "Odric", cleric: "Sister Mael" };
const FOE_NAMES = ["Ghor", "Snik", "Vess", "Ulda", "Pell", "Rook"];

let nextId = 1;
export function makeUnit(kind, x, y, foeIndex = 0) {
  const c = CLASSES[kind];
  return {
    id: nextId++, kind, ...c,
    name: c.hero ? HERO_NAMES[kind] : (kind === "warlord" ? "Vexkar" : FOE_NAMES[foeIndex % FOE_NAMES.length]),
    x, y, px: x, py: y, // px/py are the animated draw position, in tiles
    maxHp: c.hp, hp: c.hp, cooldown: 0, moved: false, acted: false,
    kills: 0, dealt: 0, flash: 0, shake: 0, dead: false,
  };
}
export function resetUnitIds() { nextId = 1; }
