// shots.js — deterministic staging for screenshots (?shot=cover|nova|boss|victory).
// Each scene is a real mid-battle state of the same game: units placed, wounds
// taken, a hero mid-turn with move/attack overlays and a damage preview open.
function place(state, kind, x, y, hp) {
  const u = state.units.find((v) => v.kind === kind && !v.placed);
  u.x = x; u.y = y; u.px = x; u.py = y; u.placed = true;
  if (hp) u.hp = hp;
  return u;
}
function activate(state, unit) {
  state.turnIdx = state.order.indexOf(unit.id);
  state.phase = "play"; state.mode = "move";
  unit.moved = false; unit.acted = false;
}
function log(state, lines) {
  state.log = lines.map(([text, color]) => ({ text, color }));
}

export function stageShot(state, name, api) {
  state.units.forEach((u) => { u.placed = false; });
  if (name === "cover") {
    state.round = 3; state.stats.rounds = 3;
    const knight = place(state, "knight", 6, 2, 29);       // holding the bridge
    const archer = place(state, "archer", 5, 4, 21);       // active, lining up a shot
    place(state, "mage", 3, 6, 23);
    place(state, "cleric", 4, 5, 24);
    place(state, "brute", 7, 2, 27);                       // face to face with the Knight
    const skirm = place(state, "skirmisher", 8, 4, 16);    // the Archer's target, on the hill
    place(state, "hexer", 9, 3, 23);
    place(state, "brute", 8, 5, 36);
    place(state, "skirmisher", 8, 1, 24);
    activate(state, archer);
    state.cursor = { x: skirm.x, y: skirm.y };
    log(state, [
      ["Snik darts across the bridge — Wren is grazed for 4.", "#ffb0a0"],
      ["Ser Branna holds the bridge against Ghor.", "#a8d4ff"],
      ["Wren lines up a shot at Snik on the hill (range 3).", "#ffe9b0"],
    ]);
    api.refresh();
    api.setPreview(archer, skirm);
    void knight;
  } else if (name === "nova") {
    state.round = 4; state.stats.rounds = 4;
    place(state, "knight", 5, 4, 26);
    place(state, "archer", 3, 2, 18);
    const mage = place(state, "mage", 4, 3, 20);
    place(state, "cleric", 4, 5, 27);
    const brute = place(state, "brute", 7, 2, 30);
    place(state, "skirmisher", 7, 3, 19);
    place(state, "hexer", 8, 3, 23);
    place(state, "brute", 9, 6, 36);
    place(state, "skirmisher", 8, 1, 12);
    activate(state, mage);
    state.mode = "ability";
    state.cursor = { x: 7, y: 3 };
    log(state, [
      ["The host bunches up east of the bridge…", "#ffb0a0"],
      ["Odric raises his staff: Ember Nova!", "#ffd76e"],
    ]);
    api.refresh();
    api.updateAbilityArea(7, 3);
    api.setPreview(mage, brute, {
      hit: 92, damage: 11, counter: null, kills: false,
      reasons: ["ember burst over 3 foes", "no counterattack"],
    });
  } else if (name === "boss") {
    api.startBattle(1, true);
    state.units.forEach((u) => { u.placed = false; });
    state.round = 5; state.stats.rounds = 5; state.stats.kills = 7;
    const knight = place(state, "knight", 8, 3, 24);       // facing the boss in his ruins
    place(state, "archer", 4, 2, 17);
    place(state, "mage", 4, 6, 15);
    place(state, "cleric", 4, 4, 22);
    const warlord = place(state, "warlord", 9, 3, 38);
    place(state, "brute", 9, 4, 21);
    place(state, "hexer", 10, 6, 23);
    place(state, "skirmisher", 7, 6, 14);
    place(state, "brute", 10, 2, 36);
    place(state, "skirmisher", 8, 1, 24);
    activate(state, knight);
    state.cursor = { x: warlord.x, y: warlord.y };
    log(state, [
      ["Vexkar's greatsword cracks Ser Branna's shield for 9.", "#ffb0a0"],
      ["Sister Mael mends Wren for 13.", "#a8ffc8"],
      ["Ser Branna answers the Warlord from the ruins.", "#ffe9b0"],
    ]);
    api.refresh();
    api.setPreview(knight, warlord);
  } else if (name === "victory") {
    api.startBattle(1, true);
    state.units.forEach((u) => { u.placed = false; });
    state.round = 7; state.stats.rounds = 11; state.stats.kills = 11;
    const knight = place(state, "knight", 7, 4, 19);
    const archer = place(state, "archer", 6, 2, 14);
    const mage = place(state, "mage", 6, 6, 11);
    place(state, "cleric", 6, 4, 22);
    knight.dealt = 64; archer.dealt = 51; mage.dealt = 58;
    for (const u of state.units) if (!u.hero) { u.dead = true; u.hp = 0; u.x = 10; u.y = 8; u.px = 10; u.py = 8; }
    state.phase = "victory"; state.mode = "move"; state.preview = null;
    state.cursor = { x: 7, y: 4 };
    log(state, [
      ["Odric's Ember Nova breaks the Warlord's guard!", "#ffd76e"],
      ["Ser Branna strikes Vexkar down. The host routs!", "#a8ffc8"],
    ]);
    api.refresh();
  }
}
