// The match itself: players, ball, clock, goals. Everything here runs on the seeded RNG
// only, so the same seed always replays the same match.
import {
  BALL_R, FIELD, GOAL, GOAL_BOTTOM, GOAL_TOP, MATCH_SECONDS, PITCH, PITCH_CX, PITCH_CY,
  PLAYER_R, STEP, TEAM_AWAY, TEAM_HOME, TEAMS,
} from './config.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_OVER = 4;
export const EVENT_KICK = 8;
export const EVENT_SAVE = 16;

const PLAYER_SPEED = 305;
const AI_SPEED = 268;
const GK_SPEED = 360;
const SHOOT_POWER = 950;
const PASS_POWER = 640;
const CELEBRATE_SECONDS = 2.4;
const CONFETTI_COLORS = ['#ffd60a', '#e5484d', '#3a86ff', '#ffffff', '#7ee787', '#ff9f1c'];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Formation spots as fractions of the pitch, for a team attacking to the right.
const FORMATION = [
  { role: 'gk', fx: 0.045, fy: 0.5 },
  { role: 'df', fx: 0.24, fy: 0.26 },
  { role: 'df', fx: 0.24, fy: 0.74 },
  { role: 'fw', fx: 0.44, fy: 0.34 },
  { role: 'fw', fx: 0.44, fy: 0.66 },
];

function spot(team, index) {
  const f = FORMATION[index];
  const fx = team === TEAM_HOME ? f.fx : 1 - f.fx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.fy * PITCH.h, role: f.role };
}

function makePlayer(team, index) {
  const s = spot(team, index);
  return {
    team, num: index + 1, role: s.role,
    x: s.x, y: s.y, vx: 0, vy: 0,
    fx: team === TEAM_HOME ? 1 : -1, fy: 0,
    hx: s.x, hy: s.y, shootCd: 0, passCd: 0,
  };
}

export function createWorld(rng) {
  const state = {
    timeLeft: MATCH_SECONDS,
    score: [0, 0],
    players: [],
    ball: { x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0, owner: null, spin: 0 },
    controlled: 3,
    phase: 'play',
    phaseT: 0,
    banner: null,
    confetti: [],
    shake: 0,
    kickoffTeam: TEAM_HOME,
    goalScorer: null,
  };

  function resetPositions(kickoffTeam) {
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let i = 0; i < 5; i += 1) state.players.push(makePlayer(team, i));
    }
    // Kickoff forward stands on the ball; the other forward takes a step back.
    const kicker = state.players.find((p) => p.team === kickoffTeam && p.role === 'fw');
    kicker.x = PITCH_CX + (kickoffTeam === TEAM_HOME ? -26 : 26);
    kicker.y = PITCH_CY;
    kicker.fx = kickoffTeam === TEAM_HOME ? 1 : -1;
    const other = state.players.find((p) => p.team === kickoffTeam && p.role === 'fw' && p !== kicker);
    other.x = PITCH_CX + (kickoffTeam === TEAM_HOME ? -70 : 70);
    state.ball.x = PITCH_CX;
    state.ball.y = PITCH_CY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = kicker;
    state.controlled = state.players.indexOf(state.players.find((p) => p.team === TEAM_HOME && p.role === 'fw' && p !== kicker));
  }

  function reset() {
    state.timeLeft = MATCH_SECONDS;
    state.score = [0, 0];
    state.phase = 'play';
    state.phaseT = 0;
    state.banner = null;
    state.confetti = [];
    state.shake = 0;
    state.kickoffTeam = TEAM_HOME;
    state.goalScorer = null;
    resetPositions(TEAM_HOME);
  }

  function goalLineX(team) {
    return team === TEAM_HOME ? PITCH.x : PITCH.x + PITCH.w;
  }

  function goalTarget(team) {
    // The goal this team attacks.
    return { x: team === TEAM_HOME ? PITCH.x + PITCH.w : PITCH.x, y: PITCH_CY };
  }

  function spawnConfetti(x, y) {
    for (let i = 0; i < 90; i += 1) {
      const a = rng() * Math.PI * 2;
      const sp = 120 + rng() * 320;
      state.confetti.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160,
        life: 1.2 + rng() * 0.9, color: CONFETTI_COLORS[Math.floor(rng() * CONFETTI_COLORS.length)],
        size: 3 + rng() * 4, rot: rng() * Math.PI, vr: (rng() - 0.5) * 12,
      });
    }
  }

  function onGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    state.goalScorer = scoringTeam;
    state.banner = {
      text: 'GOAL!',
      sub: `${TEAMS[scoringTeam].name} find the net — ${state.score[0]} : ${state.score[1]}`,
      t: CELEBRATE_SECONDS,
    };
    const gx = scoringTeam === TEAM_HOME ? PITCH.x + PITCH.w : PITCH.x;
    spawnConfetti(gx, PITCH_CY);
    state.shake = 11;
    state.phase = 'celebrate';
    state.phaseT = CELEBRATE_SECONDS;
    state.kickoffTeam = scoringTeam === TEAM_HOME ? TEAM_AWAY : TEAM_HOME;
    state.ball.owner = null;
  }

  function shootBall(player, tx, ty, power) {
    const d = Math.max(1, dist(player.x, player.y, tx, ty));
    const spread = (rng() - 0.5) * 0.07;
    const base = Math.atan2(ty - player.y, tx - player.x) + spread;
    state.ball.vx = Math.cos(base) * power;
    state.ball.vy = Math.sin(base) * power;
    state.ball.owner = null;
    player.shootCd = 0.9;
  }

  function bestPassTarget(player) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player) continue;
      const goal = goalTarget(player.team);
      let nearestOpp = Infinity;
      for (const opp of state.players) {
        if (opp.team === player.team) continue;
        nearestOpp = Math.min(nearestOpp, dist(mate.x, mate.y, opp.x, opp.y));
      }
      const progress = player.team === TEAM_HOME ? mate.x - player.x : player.x - mate.x;
      const score = nearestOpp * 1.4 + progress * 0.9 - dist(player.x, player.y, mate.x, mate.y) * 0.25;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function passBall(player) {
    const mate = bestPassTarget(player);
    if (!mate) return;
    const tx = mate.x + mate.vx * 0.22;
    const ty = mate.y + mate.vy * 0.22;
    shootBall(player, tx, ty, PASS_POWER);
    player.passCd = 1.1;
  }

  // Steer an AI player (or the autopilot's controlled player). Returns {mx, my, shoot, pass}.
  function aiDrive(player) {
    const ball = state.ball;
    const goal = goalTarget(player.team);
    const myGoal = goalLineX(player.team);
    const goalDist = dist(player.x, player.y, goal.x, goal.y);
    const hasBall = ball.owner === player;
    const teamHasBall = ball.owner !== null && ball.owner.team === player.team;
    const oppHasBall = ball.owner !== null && ball.owner.team !== player.team;

    let tx = player.hx;
    let ty = player.hy;
    let speed = AI_SPEED;
    let wantShoot = false;
    let wantPass = false;

    if (player.role === 'gk') {
      const defendingLeft = player.team === TEAM_HOME;
      const lineX = defendingLeft ? PITCH.x + 24 : PITCH.x + PITCH.w - 24;
      tx = lineX;
      ty = clamp(ball.y, GOAL_TOP + 24, GOAL_BOTTOM - 24);
      const closing = defendingLeft ? ball.vx < -260 : ball.vx > 260;
      const threat = closing && dist(ball.x, ball.y, myGoal, PITCH_CY) < 420;
      if (threat) {
        const t = clamp((myGoal - ball.x) / (ball.vx || 1), 0, 1.2);
        tx = lineX + (defendingLeft ? 10 : -10);
        ty = clamp(ball.y + ball.vy * t, GOAL_TOP + 10, GOAL_BOTTOM - 10);
        speed = GK_SPEED;
      } else if (dist(ball.x, ball.y, myGoal, PITCH_CY) < 300) {
        tx = lineX + (defendingLeft ? 18 : -18);
      }
    } else if (hasBall) {
      tx = goal.x;
      ty = goal.y + (player.y < PITCH_CY ? -30 : 30) * 0.4;
      speed = AI_SPEED + 12;
      if (goalDist < 320 && player.shootCd <= 0) wantShoot = true;
      let nearestOpp = Infinity;
      for (const opp of state.players) {
        if (opp.team !== player.team) nearestOpp = Math.min(nearestOpp, dist(player.x, player.y, opp.x, opp.y));
      }
      if (nearestOpp < 46 && player.passCd <= 0) wantPass = true;
    } else {
      // Closest teammate to the ball presses; the rest hold a shifted shape.
      let closest = null;
      let closestD = Infinity;
      for (const mate of state.players) {
        if (mate.team !== player.team || mate.role === 'gk') continue;
        const d = dist(mate.x, mate.y, ball.x, ball.y);
        if (d < closestD) {
          closestD = d;
          closest = mate;
        }
      }
      if (closest === player && (!teamHasBall || ball.owner === null)) {
        tx = ball.x + (ball.vx || 0) * 0.12;
        ty = ball.y + (ball.vy || 0) * 0.12;
        speed = AI_SPEED + 26;
      } else if (teamHasBall) {
        const shift = 0.24;
        tx = player.hx + (ball.x - PITCH_CX) * shift;
        ty = player.hy + (ball.y - PITCH_CY) * shift;
      } else if (oppHasBall) {
        tx = (player.hx + ball.x) / 2 + (player.team === TEAM_HOME ? -30 : 30);
        ty = (player.hy + ball.y) / 2;
      } else {
        tx = player.hx + (ball.x - PITCH_CX) * 0.18;
        ty = player.hy + (ball.y - PITCH_CY) * 0.18;
      }
    }

    const d = dist(player.x, player.y, tx, ty);
    if (d < 6) return { mx: 0, my: 0, shoot: wantShoot, pass: wantPass };
    const mx = ((tx - player.x) / d) * Math.min(1, d / 40);
    const my = ((ty - player.y) / d) * Math.min(1, d / 40);
    return { mx, my, shoot: wantShoot, pass: wantPass, speed };
  }

  function movePlayer(p, mx, my, speed, dt) {
    const wantVx = mx * speed;
    const wantVy = my * speed;
    const accel = 2600;
    p.vx += clamp(wantVx - p.vx, -accel * dt, accel * dt);
    p.vy += clamp(wantVy - p.vy, -accel * dt, accel * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x - 4, PITCH.x + PITCH.w + 4);
    p.y = clamp(p.y, PITCH.y - 4, PITCH.y + PITCH.h + 4);
    if (Math.hypot(p.vx, p.vy) > 30) {
      const len = Math.hypot(p.vx, p.vy);
      p.fx = p.vx / len;
      p.fy = p.vy / len;
    }
    p.shootCd = Math.max(0, p.shootCd - dt);
    p.passCd = Math.max(0, p.passCd - dt);
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + o.fx * (PLAYER_R + BALL_R + 4);
      ball.y = o.y + o.fy * (PLAYER_R + BALL_R + 4);
      ball.vx = o.vx;
      ball.vy = o.vy;
      ball.spin += Math.hypot(o.vx, o.vy) * dt * 0.02;
      // Carrying the ball over the line counts, same as a shot.
      const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
      if (ball.x - BALL_R >= PITCH.x + PITCH.w && inMouth) {
        onGoal(TEAM_HOME);
        return EVENT_GOAL_HOME;
      }
      if (ball.x + BALL_R <= PITCH.x && inMouth) {
        onGoal(TEAM_AWAY);
        return EVENT_GOAL_AWAY;
      }
      return 0;
    }
    // Substep the loose ball so a fast shot meets the keeper at a proper contact
    // distance instead of tunnelling through them between steps.
    const sub = 3;
    const sdt = dt / sub;
    for (let i = 0; i < sub; i += 1) {
      ball.x += ball.vx * sdt;
      ball.y += ball.vy * sdt;
      const friction = Math.pow(0.42, sdt);
      ball.vx *= friction;
      ball.vy *= friction;
      if (Math.hypot(ball.vx, ball.vy) < 8) {
        ball.vx = 0;
        ball.vy = 0;
      }
      ball.spin += Math.hypot(ball.vx, ball.vy) * sdt * 0.03;

      const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
      // Goals: the whole ball must cross the line inside the mouth.
      if (ball.x - BALL_R >= PITCH.x + PITCH.w && inMouth) {
        onGoal(TEAM_HOME);
        return EVENT_GOAL_HOME;
      }
      if (ball.x + BALL_R <= PITCH.x && inMouth) {
        onGoal(TEAM_AWAY);
        return EVENT_GOAL_AWAY;
      }
      // Walls: the posts and the touchlines bounce the ball; inside the mouth it may
      // run into the net, which bounces it back off the back and sides.
      if (ball.x - BALL_R < PITCH.x - GOAL.depth) {
        ball.x = PITCH.x - GOAL.depth + BALL_R;
        ball.vx = Math.abs(ball.vx) * 0.45;
      } else if (ball.x + BALL_R > PITCH.x + PITCH.w + GOAL.depth) {
        ball.x = PITCH.x + PITCH.w + GOAL.depth - BALL_R;
        ball.vx = -Math.abs(ball.vx) * 0.45;
      }
      if (!inMouth || ball.x - BALL_R > PITCH.x || ball.x + BALL_R < PITCH.x + PITCH.w) {
        if (ball.x - BALL_R < PITCH.x) {
          ball.x = PITCH.x + BALL_R;
          ball.vx = Math.abs(ball.vx) * 0.6;
        } else if (ball.x + BALL_R > PITCH.x + PITCH.w) {
          ball.x = PITCH.x + PITCH.w - BALL_R;
          ball.vx = -Math.abs(ball.vx) * 0.6;
        }
      }
      if (ball.y - BALL_R < PITCH.y) {
        ball.y = PITCH.y + BALL_R;
        ball.vy = Math.abs(ball.vy) * 0.6;
      } else if (ball.y + BALL_R > PITCH.y + PITCH.h) {
        ball.y = PITCH.y + PITCH.h - BALL_R;
        ball.vy = -Math.abs(ball.vy) * 0.6;
      }
      // Net sides behind the line.
      if (ball.x < PITCH.x || ball.x > PITCH.x + PITCH.w) {
        if (ball.y - BALL_R < GOAL_TOP) {
          ball.y = GOAL_TOP + BALL_R;
          ball.vy = Math.abs(ball.vy) * 0.4;
        } else if (ball.y + BALL_R > GOAL_BOTTOM) {
          ball.y = GOAL_BOTTOM - BALL_R;
          ball.vy = -Math.abs(ball.vy) * 0.4;
        }
      }
    }
    return 0;
  }

  function stepPlayers(dt, input) {
    let events = 0;
    // The controlled player is the home outfield player nearest the ball.
    let nearest = null;
    let nearestD = Infinity;
    for (const p of state.players) {
      if (p.team !== TEAM_HOME || p.role === 'gk') continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = p;
      }
    }
    state.controlled = state.players.indexOf(nearest);

    for (const p of state.players) {
      let drive;
      if (p === nearest) {
        if (input.autopilot) {
          drive = aiDrive(p);
        } else {
          drive = { mx: input.mx, my: input.my, shoot: false, pass: false, speed: PLAYER_SPEED };
          if (input.shoot && p.shootCd <= 0 && state.ball.owner === p) {
            if (input.shootAt) shootBall(p, input.shootAt.x, input.shootAt.y, SHOOT_POWER);
            else shootBall(p, goalTarget(TEAM_HOME).x, goalTarget(TEAM_HOME).y + (rng() - 0.5) * 120, SHOOT_POWER);
            events |= EVENT_KICK;
          } else if (input.pass && p.passCd <= 0 && state.ball.owner === p) {
            passBall(p);
            events |= EVENT_KICK;
          }
        }
        if (input.autopilot && state.ball.owner === p) {
          if (drive.shoot) {
            const g = goalTarget(TEAM_HOME);
            shootBall(p, g.x, g.y + (rng() - 0.5) * 130, SHOOT_POWER);
            events |= EVENT_KICK;
          } else if (drive.pass) {
            passBall(p);
            events |= EVENT_KICK;
          }
        }
      } else {
        drive = aiDrive(p);
        if (drive.shoot && state.ball.owner === p) {
          const g = goalTarget(p.team);
          shootBall(p, g.x, g.y + (rng() - 0.5) * 130, SHOOT_POWER);
          events |= EVENT_KICK;
        } else if (drive.pass && state.ball.owner === p) {
          passBall(p);
          events |= EVENT_KICK;
        }
      }
      movePlayer(p, drive.mx, drive.my, drive.speed ?? AI_SPEED, dt);
    }
    // Bodies are solid: push overlapping players apart so a keeper can stand in a
    // dribbler's path instead of being walked through.
    for (let i = 0; i < state.players.length; i += 1) {
      for (let j = i + 1; j < state.players.length; j += 1) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = PLAYER_R * 2;
        if (d >= min || d === 0) continue;
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
    return events;
  }

  function stepContacts() {
    const ball = state.ball;
    let events = 0;
    if (ball.owner) {
      // A nearby opponent can nick the ball off the carrier.
      for (const p of state.players) {
        if (p.team === ball.owner.team || p === ball.owner) continue;
        if (dist(p.x, p.y, ball.x, ball.y) < PLAYER_R + BALL_R + 6 && rng() < STEP * 1.7) {
          ball.owner = p;
          p.fx = p.team === TEAM_HOME ? 1 : -1;
          p.fy = 0;
          break;
        }
      }
      return 0;
    }
    for (const p of state.players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d >= PLAYER_R + BALL_R + 2) continue;
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed < 720) {
        ball.owner = p;
        ball.vx = 0;
        ball.vy = 0;
        return 0;
      }
      // A fast ball is blocked, not caught; a goalkeeper's block is a save.
      const nx = (ball.x - p.x) / Math.max(1, d);
      const ny = (ball.y - p.y) / Math.max(1, d);
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.55;
        ball.vy *= 0.55;
        ball.x = p.x + nx * (PLAYER_R + BALL_R + 2);
        ball.y = p.y + ny * (PLAYER_R + BALL_R + 2);
        if (p.role === 'gk') events |= EVENT_SAVE;
      }
    }
    return events;
  }

  function stepConfetti(dt) {
    for (const c of state.confetti) {
      c.vy += 420 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < FIELD.height + 20);
    state.shake = Math.max(0, state.shake - dt * 26);
  }

  function step(dt, input) {
    if (state.phase === 'over') return 0;
    stepConfetti(dt);
    if (state.phase === 'celebrate') {
      state.phaseT -= dt;
      state.banner.t = Math.max(0, state.phaseT);
      if (state.phaseT <= 0) {
        state.banner = null;
        resetPositions(state.kickoffTeam);
        state.phase = 'play';
      }
      return 0;
    }
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = 'over';
      state.ball.owner = null;
      return EVENT_OVER;
    }
    let events = stepPlayers(dt, input);
    events |= stepBall(dt);
    if (state.phase === 'celebrate') return events;
    events |= stepContacts();
    return events;
  }

  reset();
  return { state, reset, step };
}
