// EMBERFALL — the renderer: one top-down canvas painting of the world.
// The playfield is a fixed 960x540; the canvas scales to the window. Night is
// a darkness overlay with light cut out around campfires and the player, so
// firelight is visibly the safe place after dark.
import { BUILD, FIELD, FONT, PALETTE, PLAYER, WOLF } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // The night overlay lives on its own canvas: darkness is painted there and
  // light holes are punched out of it, so cutting a hole never erases the
  // game art underneath (destination-out on the main canvas would).
  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = FIELD.width;
  nightCanvas.height = FIELD.height;
  const nctx = nightCanvas.getContext('2d');
  const W = FIELD.width;
  const H = FIELD.height;
  canvas.width = W;
  canvas.height = H;

  function scale() {
    const s = Math.min(canvas.clientWidth / W || 1, canvas.clientHeight / H || 1);
    return s > 0 ? s : 1;
  }

  function fit() {
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = `${Math.floor(W * s)}px`;
    canvas.style.height = `${Math.floor(H * s)}px`;
  }

  function circle(x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  function bar(x, y, w, h, frac, fill, back) {
    ctx.fillStyle = back;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function text(str, x, y, size, color, align, bold) {
    ctx.fillStyle = color;
    ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawGround(state) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, W, H);
    // Mottled grass: deterministic patches from the world's seed, painted by index.
    for (let i = 0; i < 90; i += 1) {
      const x = (i * 137.5) % W;
      const y = (i * 89.3) % H;
      ctx.fillStyle = i % 3 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.ellipse(x, y, 26 + (i % 5) * 8, 14 + (i % 3) * 6, (i % 7) * 0.4, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The clearing the survivor woke in: trampled dirt at the centre.
    ctx.fillStyle = PALETTE.dirt;
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2 + 60, 150, 92, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.dirtLight;
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2 + 60, 110, 64, 0, 0, TAU);
    ctx.fill();
  }

  function drawNode(n) {
    if (n.kind === 'tree') {
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(n.x - 4, n.y - 2, 8, 16);
      circle(n.x, n.y - 16, 20 - n.hits * 3, PALETTE.tree);
      circle(n.x - 10, n.y - 8, 12 - n.hits * 2, PALETTE.treeLight);
      circle(n.x + 10, n.y - 10, 12 - n.hits * 2, PALETTE.treeLight);
    } else if (n.kind === 'rock') {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(n.x - 18, n.y + 8);
      ctx.lineTo(n.x - 10, n.y - 12);
      ctx.lineTo(n.x + 8, n.y - 14);
      ctx.lineTo(n.x + 18, n.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(n.x - 12, n.y + 6);
      ctx.lineTo(n.x - 6, n.y - 8);
      ctx.lineTo(n.x + 6, n.y - 9);
      ctx.lineTo(n.x + 12, n.y + 6);
      ctx.closePath();
      ctx.fill();
    } else {
      circle(n.x, n.y, 16, PALETTE.berry);
      circle(n.x - 7, n.y - 6, 5, PALETTE.berryFruit);
      circle(n.x + 6, n.y - 8, 5, PALETTE.berryFruit);
      circle(n.x + 2, n.y + 4, 5, PALETTE.berryFruit);
    }
  }

  function drawBuilds(state, time) {
    for (const f of state.campfires) {
      // Stone ring, then a flame that flickers with the fire's own phase.
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * TAU;
        circle(f.x + Math.cos(a) * 16, f.y + Math.sin(a) * 16, 4, PALETTE.rock);
      }
      const flick = 1 + Math.sin(time * 9 + f.flicker) * 0.18;
      circle(f.x, f.y, 11 * flick, PALETTE.fire);
      circle(f.x, f.y - 2, 6 * flick, PALETTE.fireCore);
    }
    for (const wall of state.walls) {
      ctx.fillStyle = '#7a5c33';
      ctx.fillRect(wall.x - 15, wall.y - 10, 30, 20);
      ctx.fillStyle = '#8f6f3f';
      ctx.fillRect(wall.x - 15, wall.y - 10, 30, 6);
      ctx.strokeStyle = '#5a3d26';
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x - 15, wall.y - 10, 30, 20);
    }
    for (const trap of state.traps) {
      if (trap.uses <= 0) continue;
      ctx.fillStyle = '#c9c9c9';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(trap.x + i * 10 - 4, trap.y + 8);
        ctx.lineTo(trap.x + i * 10, trap.y - 10);
        ctx.lineTo(trap.x + i * 10 + 4, trap.y + 8);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (state.pyre) {
      const p = state.pyre;
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(p.x - 20, p.y - 6, 40, 12);
      ctx.fillRect(p.x - 14, p.y - 16, 28, 10);
      ctx.fillRect(p.x - 8, p.y - 26, 16, 10);
      if (p.lit) {
        circle(p.x, p.y - 34, 18, PALETTE.fire);
        circle(p.x, p.y - 36, 10, PALETTE.fireCore);
      }
    }
  }

  function drawPlayer(state, time) {
    const p = state.player;
    // A dropped shadow, then the survivor: a hooded figure with a satchel.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 10, 13, 5, 0, 0, TAU);
    ctx.fill();
    circle(p.x, p.y, PLAYER.radius, p.hurt > 0 ? '#ff8a7a' : PALETTE.player);
    circle(p.x, p.y - 2, 8, PALETTE.playerDark);
    // The direction they face: a small nose and, with the axe, the tool itself.
    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    circle(p.x + fx * 11, p.y + fy * 11, 4, PALETTE.playerDark);
    if (p.hasAxe) {
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x + fx * 8, p.y + fy * 8);
      ctx.lineTo(p.x + fx * 22, p.y + fy * 22);
      ctx.stroke();
      circle(p.x + fx * 22, p.y + fy * 22, 5, '#9aa0a8');
    }
    // The swing: a pale arc that lives only while the stick is moving.
    if (p.swing > 0.25) {
      ctx.strokeStyle = 'rgba(242,234,216,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 46, p.facing - 1.1, p.facing + 1.1);
      ctx.stroke();
    }
  }

  function drawWolves(state, time) {
    for (const w of state.wolves) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(w.x, w.y + 9, 12, 4, 0, 0, TAU);
      ctx.fill();
      const bob = Math.sin(time * 8 + w.phase) * 1.5;
      circle(w.x, w.y + bob, WOLF.radius, PALETTE.wolf);
      circle(w.x - 8, w.y - 8 + bob, 5, PALETTE.wolf);
      circle(w.x + 8, w.y - 8 + bob, 5, PALETTE.wolf);
      circle(w.x - 5, w.y - 3 + bob, 2, PALETTE.wolfEye);
      circle(w.x + 5, w.y - 3 + bob, 2, PALETTE.wolfEye);
      // A thin health bar over a hurt wolf.
      if (w.hp < 30) bar(w.x - 14, w.y - 26, 28, 4, w.hp / 30, '#ff5a3c', 'rgba(0,0,0,0.5)');
    }
  }

  function drawNight(state, time) {
    // Darkness: full at night, a dusk tint at the day's end, none by morning.
    const night = state.clock >= 90;
    const dusk = !night && state.clock > 80 ? (state.clock - 80) / 10 : 0;
    const alpha = night ? 0.78 : dusk * 0.35;
    if (alpha <= 0) return;
    nctx.clearRect(0, 0, W, H);
    nctx.fillStyle = PALETTE.night;
    nctx.globalAlpha = alpha;
    nctx.fillRect(0, 0, W, H);
    nctx.globalCompositeOperation = 'destination-out';
    nctx.globalAlpha = 1;
    // Light holes: each campfire, the pyre when lit, and the player's lantern.
    for (const f of state.campfires) {
      const g = nctx.createRadialGradient(f.x, f.y, 10, f.x, f.y, BUILD.campfire.lightRadius);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.9)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nctx.fillStyle = g;
      nctx.beginPath();
      nctx.arc(f.x, f.y, BUILD.campfire.lightRadius, 0, TAU);
      nctx.fill();
    }
    if (state.pyre && state.pyre.lit) {
      const g = nctx.createRadialGradient(state.pyre.x, state.pyre.y, 10, state.pyre.x, state.pyre.y, 170);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nctx.fillStyle = g;
      nctx.beginPath();
      nctx.arc(state.pyre.x, state.pyre.y, 170, 0, TAU);
      nctx.fill();
    }
    const p = state.player;
    const g = nctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, 70);
    g.addColorStop(0, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.beginPath();
    nctx.arc(p.x, p.y, 70, 0, TAU);
    nctx.fill();
    nctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(nightCanvas, 0, 0);
    // Wolf eyes glow through the dark, so the threat reads at night.
    for (const w of state.wolves) {
      circle(w.x - 5, w.y - 3, 2.5, PALETTE.wolfEye);
      circle(w.x + 5, w.y - 3, 2.5, PALETTE.wolfEye);
    }
  }

  function drawFloaters(state) {
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      text(f.text, f.x, f.y, 14, f.color, 'center', true);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, selected) {
    const p = state.player;
    ctx.fillStyle = 'rgba(10,14,10,0.72)';
    ctx.fillRect(0, 0, W, 64);
    // Health and hunger, with numbers, so both readouts are readable at a glance.
    text('HP', 14, 20, 13, PALETTE.text, 'left', true);
    bar(54, 12, 120, 16, p.hp / PLAYER.maxHp, p.hp < 30 ? PALETTE.danger : '#e5534b', '#3a2020');
    text(`${Math.ceil(p.hp)}`, 182, 20, 13, PALETTE.text);
    text('FOOD', 14, 46, 13, PALETTE.text, 'left', true);
    bar(54, 38, 120, 16, p.hunger / PLAYER.maxHunger, p.hunger < 30 ? PALETTE.danger : '#e8a13c', '#3a2c14');
    text(`${Math.ceil(p.hunger)}`, 182, 46, 13, PALETTE.text);
    // Inventory slots.
    const slots = [['wood', 'Wood'], ['stone', 'Stone'], ['berries', 'Berry'], ['meat', 'Meat']];
    slots.forEach(([key, label], i) => {
      const x = 230 + i * 92;
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(x, 10, 84, 44);
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.strokeRect(x + 0.5, 10.5, 84, 44);
      text(label, x + 8, 22, 11, PALETTE.muted, 'left', true);
      text(String(state.inv[key]), x + 8, 42, 18, PALETTE.text, 'left', true);
    });
    // Day and clock: a sun or moon and the night count.
    const night = state.clock >= 90;
    text(night ? '☾' : '☀', 620, 32, 22, night ? '#c9d4ff' : '#ffd23e', 'left');
    text(`Day ${state.day} / 3 — ${night ? 'Night' : 'Day'}`, 648, 32, 15, PALETTE.text, 'left', true);
    // The build menu: four slots, the selected one lit. Labels are short so
    // the cost always fits inside its slot.
    const builds = [['campfire', '1 Fire 5w'], ['wall', '2 Wall 3w'], ['trap', '3 Trap 2+2'], ['pyre', '4 Pyre 15+10']];
    builds.forEach(([kind, label], i) => {
      const def = BUILD[kind];
      const x = 796 + (i % 2) * 78;
      const y = 8 + Math.floor(i / 2) * 28;
      const sel = selected === kind;
      ctx.fillStyle = sel ? '#3d5230' : PALETTE.panel;
      ctx.fillRect(x, y, 74, 24);
      ctx.strokeStyle = sel ? PALETTE.good : PALETTE.panelEdge;
      ctx.strokeRect(x + 0.5, y + 0.5, 74, 24);
      text(label, x + 4, y + 12, 10, sel ? PALETTE.text : PALETTE.muted, 'left', sel);
    });
    // Eat / craft hints and the newest messages, low on the screen.
    text('E gather · Space attack · Q eat · 5 axe · 6 bandage · click to build', 14, H - 14, 12, PALETTE.muted);
    state.messages.forEach((m, i) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, m.life));
      text(m.text, W / 2, H - 44 - i * 20, 14, PALETTE.text, 'center', true);
    });
    ctx.globalAlpha = 1;
    // The dusk warning, large, so nobody misses the night.
    if (!night && state.clock > 80) {
      text('Night falls soon — get to your fire!', W / 2, 96, 20, PALETTE.danger, 'center', true);
    }
    if (state.pyre && !state.pyre.lit && state.day >= 3) {
      text('Press E beside the pyre to light it and win!', W / 2, 120, 16, PALETTE.fireCore, 'center', true);
    }
  }

  function drawGhost(ghost) {
    if (!ghost) return;
    const def = BUILD[ghost.kind];
    if (!def) return;
    const x = Math.round(ghost.x / 20) * 20;
    const y = Math.round(ghost.y / 20) * 20;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = PALETTE.good;
    ctx.lineWidth = 2;
    if (ghost.kind === 'campfire') {
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, TAU);
      ctx.stroke();
    } else if (ghost.kind === 'wall') {
      ctx.strokeRect(x - 15, y - 10, 30, 20);
    } else if (ghost.kind === 'trap') {
      ctx.strokeRect(x - 18, y - 12, 36, 24);
    } else {
      ctx.strokeRect(x - 22, y - 26, 44, 32);
    }
    ctx.restore();
    text(def.name, x, y - 26, 12, PALETTE.text, 'center', true);
  }

  function drawScreen(state, screen, best, selected, time, ghost) {
    fit();
    ctx.clearRect(0, 0, W, H);
    if (screen === SCREEN_TITLE) {
      drawGround(state);
      state.nodes.forEach(drawNode);
      drawBuilds(state, time);
      ctx.fillStyle = 'rgba(10,14,10,0.55)';
      ctx.fillRect(0, 0, W, H);
      text('EMBERFALL', W / 2, 150, 64, PALETTE.fireCore, 'center', true);
      text('Crash-landed. Three nights. One signal fire.', W / 2, 200, 19, PALETTE.text, 'center');
      text('Gather wood, stone and berries by day. Build a campfire and walls before dark.', W / 2, 232, 15, PALETTE.muted, 'center');
      text('Wolves hunt at night — firelight is safety. Light the signal pyre on day 3 to be rescued.', W / 2, 256, 15, PALETTE.muted, 'center');
      text('WASD move · E gather · Space attack · 1–4 build · Q eat · 5 axe · 6 bandage', W / 2, 300, 14, PALETTE.text, 'center');
      text('Press Space or click to start', W / 2, 360, 20, PALETTE.good, 'center', true);
      if (best > 0) text(`Best score: ${best}`, W / 2, 396, 15, PALETTE.muted, 'center');
      return;
    }
    drawGround(state);
    state.nodes.forEach(drawNode);
    drawBuilds(state, time);
    drawWolves(state, time);
    drawPlayer(state, time);
    drawNight(state, time);
    drawFloaters(state);
    if (screen === SCREEN_PLAY) drawGhost(ghost);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, selected);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10,14,10,0.6)';
      ctx.fillRect(0, 0, W, H);
      text('Paused', W / 2, H / 2 - 10, 40, PALETTE.text, 'center', true);
      text('Press P or Space to continue', W / 2, H / 2 + 30, 16, PALETTE.muted, 'center');
    }
    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(10,10,10,0.72)';
      ctx.fillRect(0, 0, W, H);
      text('The forest keeps you.', W / 2, H / 2 - 40, 36, PALETTE.danger, 'center', true);
      text(`You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} · ${state.kills} wolves driven off · score ${state.score}`, W / 2, H / 2 + 4, 16, PALETTE.text, 'center');
      text(`Best score: ${best}`, W / 2, H / 2 + 32, 15, PALETTE.muted, 'center');
      text('Press Space to try again', W / 2, H / 2 + 72, 18, PALETTE.good, 'center', true);
    }
    if (screen === SCREEN_WON) {
      ctx.fillStyle = 'rgba(20,16,6,0.72)';
      ctx.fillRect(0, 0, W, H);
      text('RESCUED', W / 2, H / 2 - 40, 44, PALETTE.fireCore, 'center', true);
      text("The pyre's smoke brought the boat. You go home.", W / 2, H / 2 + 4, 17, PALETTE.text, 'center');
      text(`3 nights survived · ${state.kills} wolves driven off · score ${state.score}`, W / 2, H / 2 + 32, 15, PALETTE.muted, 'center');
      text(`Best score: ${best}`, W / 2, H / 2 + 58, 15, PALETTE.muted, 'center');
      text('Press Space to play again', W / 2, H / 2 + 96, 18, PALETTE.good, 'center', true);
    }
  }

  return { draw: drawScreen, fit, scale };
}
