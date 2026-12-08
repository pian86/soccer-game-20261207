// Every pixel of Striker's Hour: dusk stadium, striped pitch, goals, players, HUD, banners.
import {
  BALL_R, FIELD, GOAL, GOAL_BOTTOM, GOAL_TOP, PITCH, PITCH_CX, PITCH_CY, PLAYER_R, TEAMS,
} from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CROWD_COLORS = ['#c9d4e6', '#e8b4b8', '#f2d492', '#9fb6d8', '#d8d8d8', '#e6a3a3', '#a8c8a0'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowdRng = createRandom(7);
  const crowd = [];
  for (let i = 0; i < 1200; i += 1) {
    // Stands ring the pitch: top and bottom bands, plus side strips.
    const band = crowdRng();
    let x;
    let y;
    if (band < 0.38) {
      x = 16 + crowdRng() * (FIELD.width - 32);
      y = 14 + crowdRng() * 78;
    } else if (band < 0.76) {
      x = 16 + crowdRng() * (FIELD.width - 32);
      y = FIELD.height - 92 + crowdRng() * 78;
    } else if (band < 0.88) {
      x = 12 + crowdRng() * 40;
      y = PITCH.y + crowdRng() * PITCH.h;
    } else {
      x = FIELD.width - 52 + crowdRng() * 40;
      y = PITCH.y + crowdRng() * PITCH.h;
    }
    crowd.push({
      x, y,
      r: 1.6 + crowdRng() * 2.1,
      color: CROWD_COLORS[Math.floor(crowdRng() * CROWD_COLORS.length)],
      a: 0.35 + crowdRng() * 0.55,
    });
  }

  let view = { scale: 1, ox: 0, oy: 0, dpr: 1 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    view = { scale, ox: (w - FIELD.width * scale) / 2, oy: (h - FIELD.height * scale) / 2, dpr };
  }

  function screenToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.ox) / view.scale,
      y: (clientY - rect.top - view.oy) / view.scale,
    };
  }

  function drawBackdrop() {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, '#1b2340');
    sky.addColorStop(0.45, '#2a2f55');
    sky.addColorStop(1, '#171a2e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Stands: dark tiers with a lighter rim.
    ctx.fillStyle = '#232a4a';
    ctx.fillRect(0, 0, FIELD.width, 100);
    ctx.fillRect(0, FIELD.height - 100, FIELD.width, 100);
    ctx.fillRect(0, PITCH.y, 58, PITCH.h);
    ctx.fillRect(FIELD.width - 58, PITCH.y, 58, PITCH.h);
    ctx.fillStyle = '#2f3a63';
    ctx.fillRect(0, 96, FIELD.width, 5);
    ctx.fillRect(0, FIELD.height - 101, FIELD.width, 5);
    for (const dot of crowd) {
      ctx.globalAlpha = dot.a;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floodlight glow in the four corners.
    for (const [lx, ly] of [[70, 46], [FIELD.width - 70, 46], [70, FIELD.height - 46], [FIELD.width - 70, FIELD.height - 46]]) {
      const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 150);
      glow.addColorStop(0, 'rgba(255, 244, 200, 0.55)');
      glow.addColorStop(0.35, 'rgba(255, 244, 200, 0.14)');
      glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 150, ly - 150, 300, 300);
      ctx.fillStyle = '#fff6cf';
      ctx.fillRect(lx - 16, ly - 4, 32, 8);
      ctx.fillStyle = '#3a466e';
      ctx.fillRect(lx - 2, ly + 4, 4, 26);
    }
  }

  function drawPitch() {
    // Mowed stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#3a9e4b' : '#338c41';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    // Soft light pool in the middle, darker edges.
    const pool = ctx.createRadialGradient(PITCH_CX, PITCH_CY, 80, PITCH_CX, PITCH_CY, 720);
    pool.addColorStop(0, 'rgba(255, 255, 220, 0.10)');
    pool.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
    ctx.fillStyle = pool;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line, centre circle and spot.
    ctx.beginPath();
    ctx.moveTo(PITCH_CX, PITCH.y);
    ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal boxes, spots, corner arcs.
    for (const side of [0, 1]) {
      const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 168;
      ctx.strokeRect(bx, PITCH_CY - 158, 168, 316);
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 72;
      ctx.strokeRect(gx, PITCH_CY - 108, 72, 216);
      const sx = side === 0 ? PITCH.x + 118 : PITCH.x + PITCH.w - 118;
      ctx.beginPath();
      ctx.arc(sx, PITCH_CY, 4, 0, Math.PI * 2);
      ctx.fill();
      const cx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 18, side === 0 ? 0 : Math.PI, side === 0 ? Math.PI / 2 : Math.PI * 1.5);
        ctx.stroke();
      }
    }
  }

  function drawGoal(x, facingRight) {
    const gx = facingRight ? x : x - GOAL.depth;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(gx, GOAL_TOP, GOAL.depth, GOAL.mouth);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    for (let nx = gx; nx <= gx + GOAL.depth; nx += 10) {
      ctx.beginPath();
      ctx.moveTo(nx, GOAL_TOP);
      ctx.lineTo(nx, GOAL_BOTTOM);
      ctx.stroke();
    }
    for (let ny = GOAL_TOP; ny <= GOAL_BOTTOM; ny += 10) {
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + GOAL.depth, ny);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 3, GOAL_TOP - 4, 6, GOAL.mouth + 8);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(gx, GOAL_TOP, GOAL.depth, 4);
    ctx.fillRect(gx, GOAL_BOTTOM - 4, GOAL.depth, 4);
  }

  function drawShadow(x, y, rx, ry) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p, isControlled, time) {
    const team = TEAMS[p.team];
    const shirt = p.role === 'gk' ? team.gk : team.color;
    drawShadow(p.x + 3, p.y + PLAYER_R * 0.85, PLAYER_R * 0.95, PLAYER_R * 0.38);
    if (isControlled) {
      const pulse = 3 + Math.sin(time * 5) * 1.5;
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 7 + pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    const body = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, PLAYER_R + 2);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.18, shirt);
    body.addColorStop(1, team.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + p.fx * (PLAYER_R - 3), p.y + p.fy * (PLAYER_R - 3));
    ctx.lineTo(p.x + p.fx * (PLAYER_R + 5), p.y + p.fy * (PLAYER_R + 5));
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = p.role === 'gk' && p.team === 1 ? '#222222' : '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
  }

  function drawBall(ball) {
    drawShadow(ball.x + 3, ball.y + BALL_R * 0.9, BALL_R * 1.1, BALL_R * 0.42);
    ctx.fillStyle = '#f8f8f8';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Spinning patches.
    ctx.fillStyle = '#222222';
    for (let i = 0; i < 3; i += 1) {
      const a = ball.spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 4.5, ball.y + Math.sin(a) * 4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(state) {
    const w = 380;
    const h = 52;
    const x = (FIELD.width - w) / 2;
    const y = 14;
    ctx.fillStyle = 'rgba(10, 14, 30, 0.82)';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 12);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].color;
    ctx.fillText('EMBER', x + 62, y + 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, x + w / 2, y + 20);
    ctx.fillStyle = TEAMS[1].color;
    ctx.fillText('AZURE', x + w - 62, y + 20);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(clockText(state.timeLeft), x + w / 2, y + 42);
  }

  function drawBanner(state) {
    const b = state.banner;
    if (!b) return;
    const progress = 1 - b.t / 2.4;
    const pop = progress < 0.18 ? progress / 0.18 : 1;
    const scale = 0.6 + 0.4 * pop;
    ctx.save();
    ctx.translate(FIELD.width / 2, 250);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, pop * 1.4);
    ctx.fillStyle = 'rgba(10, 14, 30, 0.72)';
    roundRect(ctx, -260, -58, 520, 116, 18);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillStyle = '#ffd60a';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(b.text, 0, -12);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.sub, 0, 34);
    ctx.restore();
  }

  function drawConfetti(state) {
    for (const c of state.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, c.life);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawHint(text) {
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillText(text, FIELD.width / 2, FIELD.height - 16);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 10, 24, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillStyle = accent;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText(title, FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, 330 + i * 34);
    });
  }

  function draw(state, screen, time) {
    resize();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#0b0e1c';
    ctx.fillRect(0, 0, canvas.width / view.dpr, canvas.height / view.dpr);
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.ox, view.dpr * view.oy);
    if (state.shake > 0.2) {
      const mag = state.shake;
      const dx = Math.sin(time * 61) * mag * 0.6;
      const dy = Math.cos(time * 53) * mag * 0.6;
      ctx.translate(dx, dy);
    }
    drawBackdrop();
    drawPitch();
    drawGoal(PITCH.x, false);
    drawGoal(PITCH.x + PITCH.w, true);
    for (const p of state.players) drawPlayer(p, screen === SCREEN_PLAY && state.players[state.controlled] === p, time);
    drawBall(state.ball);
    drawConfetti(state);
    // Vignette.
    const vig = ctx.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 320, FIELD.width / 2, FIELD.height / 2, 780);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawHud(state);
    drawBanner(state);

    if (screen === SCREEN_TITLE) {
      overlay("STRIKER'S HOUR", [
        '5-a-side under the lights  ·  Ember vs Azure  ·  2:00 on the clock',
        'Move: WASD or arrows   ·   Space: shoot   ·   X: pass   ·   Click: shoot there',
        'P: pause    M: mute',
        'Press Enter or click to kick off',
      ], '#ffd60a');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Enter to carry on', 'M: mute'], '#ffffff');
      drawHint('WASD / arrows move · Space shoot · X pass · Click shoot at pointer');
    } else if (screen === SCREEN_OVER) {
      const home = state.score[0];
      const away = state.score[1];
      const result = home > away ? 'EMBER take the night!' : away > home ? 'AZURE take the night!' : 'Honours even under the lights.';
      overlay('FULL TIME', [
        `EMBER  ${home}  –  ${away}  AZURE`,
        result,
        'Press R to play again',
      ], '#ffd60a');
    } else {
      drawHint('WASD / arrows move · Space shoot · X pass · Click shoot at pointer · P pause · M mute');
    }
  }

  return { draw, screenToLogical };
}
