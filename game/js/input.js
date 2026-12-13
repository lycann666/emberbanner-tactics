// input.js — mouse and keyboard, translated into board tiles and commands.
// Mouse: click a blue tile to move, a red-marked foe to strike, panel buttons
// to attack / use the ability / wait. Keyboard: WASD or arrows move the tile
// cursor, Enter confirms, Esc cancels, Q ability, E wait, R restart.
import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from "./board.js";

export function attachInput(canvas, game) {
  const toGame = (ev) => {
    const r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * 1280 / r.width, y: (ev.clientY - r.top) * 800 / r.height };
  };
  const toTile = (p) => {
    const x = Math.floor((p.x - BOARD_X) / TILE), y = Math.floor((p.y - BOARD_Y) / TILE);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  };
  canvas.addEventListener("pointermove", (ev) => {
    const p = toGame(ev), t = toTile(p);
    if (t) game.hoverTile(t.x, t.y);
  });
  canvas.addEventListener("pointerdown", (ev) => {
    const p = toGame(ev), t = toTile(p);
    game.clickPoint(p.x, p.y, t);
  });
  window.addEventListener("keydown", (ev) => {
    const k = ev.key.toLowerCase();
    const moves = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1],
      a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
    if (moves[k]) { ev.preventDefault(); game.moveCursor(...moves[k]); }
    else if (k === "enter" || k === " ") { ev.preventDefault(); game.confirmCursor(); }
    else if (k === "escape") game.cancel();
    else if (k === "q") game.pressButton("ability");
    else if (k === "e") game.pressButton("wait");
    else if (k === "r") game.pressButton("restart");
    else if (k === "tab") { ev.preventDefault(); game.cycleTarget(); }
  });
}
