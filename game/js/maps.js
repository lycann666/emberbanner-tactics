// maps.js — the two battlefields of Emberbanner Tactics, as terrain glyphs.
//   .  meadow        F  forest (cover, slow)    H  hill (high ground, slow)
//   ~  river (blocked)  =  bridge   :  road (fast)   R  ruins (cover)
export const MAPS = [
  {
    name: "Battle I — The Ember Ford",
    objective: "Rout the Warlord's host at the ford",
    rows: [
      ".F..H.~.F..H",
      "..F...~..R..",
      "H..F.:=:.F..",
      "..R...~...F.",
      ".F....~.H...",
      "...H..~..F.R",
      "..F.:=:.R...",
      ".R....~...H.",
      "..F.H.~.F...",
    ],
    heroes: [
      ["knight", 2, 4], ["archer", 1, 2], ["mage", 1, 6], ["cleric", 2, 5],
    ],
    foes: [
      ["brute", 8, 4], ["skirmisher", 9, 2], ["hexer", 10, 6],
      ["brute", 9, 7], ["skirmisher", 8, 1],
    ],
  },
  {
    name: "Battle II — Ruins of the Warlord",
    objective: "Defeat Warlord Vexkar in his ruined court",
    rows: [
      "R..F....F..R",
      ".F..RR...H..",
      "..H.R..F....",
      ".F...~~..R..",
      "....R~~.H...",
      "..F...~~..F.",
      ".R..H....R..",
      "...F..RR..H.",
      "H...F....F.R",
    ],
    heroes: [
      ["knight", 2, 4], ["archer", 1, 2], ["mage", 1, 6], ["cleric", 2, 5],
    ],
    foes: [
      ["warlord", 9, 4], ["brute", 8, 3], ["hexer", 10, 6],
      ["skirmisher", 8, 6], ["brute", 10, 2], ["skirmisher", 7, 1],
    ],
  },
];
