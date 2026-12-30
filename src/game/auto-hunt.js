// ============================================================
// src/game/auto-hunt.js
// 이동 입력 벡터와 자동사냥 AI(회피·스킬 자동 사용).
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// ============================================================

function inputVector() {
  var x = 0, y = 0;
  if (keys.left) x -= 1;
  if (keys.right) x += 1;
  if (keys.up) y -= 1;
  if (keys.down) y += 1;
  if (x !== 0 || y !== 0) {
    var len = Math.sqrt(x * x + y * y);
    return { x: x / len, y: y / len };
  }
  if (joy.active || joy.x !== 0 || joy.y !== 0) return { x: joy.x, y: joy.y };
  return { x: 0, y: 0 };
}
function manualInputActive() {
  return joy.active || keys.left || keys.right || keys.up || keys.down;
}

// ---------- auto hunt ----------
// A helpful but imperfect pilot: it re-decides only every 0.18s, steers
// with smoothing lag, runs at 88% speed and checks skills every 0.25s,
// so a human still kites and reacts better. It chases the nearest
// monster, orbits it at melee-ish range, backs off when crowded,
// avoids the walls, and runs out of the boss landing ring once it locks.
// Holding the joystick (or WASD) overrides its movement until released,
// while auto skills keep firing; manual skill buttons always work.
var autoHunt = false;
var autoVec = { x: 0, y: 0 };
var autoDesired = { x: 0, y: 0 };
var autoThinkT = 0, autoSkillT = 0;
var autoOrbitDir = 1, autoOrbitT = 0;

function setAutoHunt(on, announce) {
  autoHunt = !!on;
  autoVec.x = 0; autoVec.y = 0;
  autoDesired.x = 0; autoDesired.y = 0;
  autoThinkT = 0; autoSkillT = 0.15;
  autoBtn.classList.toggle("on", autoHunt);
  autoBtn.setAttribute("aria-pressed", autoHunt ? "true" : "false");
  autoBtn.setAttribute("aria-label", autoHunt ? "자동사냥 끄기" : "자동사냥 켜기");
  joystickEl.classList.toggle("auto", autoHunt);
  if (!autoHunt && !joy.active) moveKnob(0, 0);
  if (announce) {
    playSfx(autoHunt ? "waveUp" : "blip");
    if (state === "playing" && hero) {
      addFloater(autoHunt ? "자동사냥 ON" : "자동사냥 OFF",
                 hero.x, hero.y - 118 * SF, 28, autoHunt ? pal().light : "#cfc8e8");
    }
  }
}
(function () {
  var suppressClickUntil = 0;
  autoBtn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    suppressClickUntil = Date.now() + 500;
    ensureAudio();
    setAutoHunt(!autoHunt, true);
  });
  autoBtn.addEventListener("click", function () {
    if (Date.now() < suppressClickUntil) return;
    ensureAudio();
    setAutoHunt(!autoHunt, true); // keyboard activation
  });
})();

function bossTelegraphThreat() {
  // the landing ring only matters once it locks (before that it tracks
  // the hero, so running early gains nothing)
  if (!bossAlive()) return null;
  var m = bossRef;
  if (m.bossKind !== "king" && m.bossKind !== "kingslipper") return null;
  if ((m.mode === "crouch" && m.landLocked) || m.mode === "leap") return m;
  return null;
}

function projectileThreat() {
  // nearest incoming jelly blob whose path will pass close to the hero
  var best = null, bestT = Infinity;
  enemyProjectiles.forEach(function (p) {
    var rx = hero.x - p.x, ry = heroCenterY() - p.y;
    var vv = p.vx * p.vx + p.vy * p.vy;
    if (!vv) return;
    var t = (rx * p.vx + ry * p.vy) / vv; // time of closest approach
    if (t < 0 || t > 0.6) return;
    var cx = p.x + p.vx * t, cy = p.y + p.vy * t;
    var miss = dist(hero.x, heroCenterY(), cx, cy);
    if (miss < 72 * SF && t < bestT) { bestT = t; best = { p: p, t: t, miss: miss }; }
  });
  return best;
}

function computeAutoDesired() {
  var alive = aliveMonsters();
  // 1) get out of the boss landing ring first, whatever else is happening
  var threat = bossTelegraphThreat();
  if (threat) {
    var ld = dist(hero.x, hero.y, threat.landX, threat.landY);
    if (ld < bossLandingRadius() + 48) {
      var fx = hero.x - threat.landX, fy = hero.y - threat.landY;
      if (ld < 8) { fx = hero.x - threat.x; fy = hero.y - threat.y; ld = Math.sqrt(fx * fx + fy * fy); }
      if (ld < 8) { fx = hero.face; fy = 0.4; ld = Math.sqrt(fx * fx + fy * fy); }
      // bias toward the middle so fleeing doesn't pin the hero to a wall
      var cx = W / 2 - hero.x, cy = H * 0.55 - hero.y;
      var cl = Math.sqrt(cx * cx + cy * cy) || 1;
      var vx = fx / ld + (cx / cl) * 0.35;
      var vy = fy / ld + (cy / cl) * 0.35;
      var vl = Math.sqrt(vx * vx + vy * vy) || 1;
      return { x: vx / vl, y: vy / vl };
    }
  }
  // 1b) sidestep an incoming jelly blob, perpendicular to its path
  var blob = projectileThreat();
  if (blob) {
    var pvx = blob.p.vx, pvy = blob.p.vy;
    var pl = Math.sqrt(pvx * pvx + pvy * pvy) || 1;
    // perpendicular, on the side the hero already is (shorter escape)
    var side = ((hero.x - blob.p.x) * -pvy + (heroCenterY() - blob.p.y) * pvx) >= 0 ? 1 : -1;
    var dx2 = (-pvy / pl) * side, dy2 = (pvx / pl) * side;
    // bias toward the middle so dodging doesn't pin the hero to a wall
    var ccx = W / 2 - hero.x, ccy = H * 0.55 - hero.y;
    var ccl2 = Math.sqrt(ccx * ccx + ccy * ccy) || 1;
    var vx2 = dx2 + (ccx / ccl2) * 0.3;
    var vy2 = dy2 + (ccy / ccl2) * 0.3;
    var vl2 = Math.sqrt(vx2 * vx2 + vy2 * vy2) || 1;
    return { x: vx2 / vl2, y: vy2 / vl2 };
  }
  // 2) nothing to hunt: grab the nearest pickup, else drift to the middle
  if (!alive.length && pickups.length) {
    var pkBest = null, pkD = Infinity;
    pickups.forEach(function (pk) {
      var pd = dist(hero.x, hero.y, pk.x, pk.y);
      if (pd < pkD) { pkD = pd; pkBest = pk; }
    });
    if (pkBest && pkD > 30) {
      return { x: (pkBest.x - hero.x) / pkD * 0.9, y: (pkBest.y - hero.y) / pkD * 0.9 };
    }
  }
  if (!alive.length) {
    var dx = W / 2 - hero.x, dy = H * 0.55 - hero.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 46) return { x: 0, y: 0 };
    return { x: (dx / d) * 0.7, y: (dy / d) * 0.7 };
  }
  // nearest monster (feet distance, matching movement)
  var nearest = null, nd = Infinity;
  alive.forEach(function (m) {
    var md = dist(hero.x, hero.y, m.x, m.y);
    if (md < nd) { nd = md; nearest = m; }
  });
  var mx = 0, my = 0, closeCount = 0;
  // 3) repulsion: back away from anything crowding in, hardest up close
  alive.forEach(function (m) {
    var dx = hero.x - m.x, dy = hero.y - m.y;
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    var danger = (m.isBoss ? 198 : (m.type === "tank" || m.type === "ugg") ? 168
                  : (m.type === "fast" || m.type === "flip") ? 164
                  : m.type === "heel" ? 176 : m.type === "spit" ? 128 : 152) * SF;
    if (d < danger) {
      closeCount += 1;
      var w = 1 - d / danger;
      w = w * w * 2.4 + (d < 74 * SF ? 0.9 : 0);
      mx += (dx / d) * w;
      my += (dy / d) * w;
    }
  });
  // 4) chase when far, orbit at a kiting distance when in range
  var rx = (hero.x - nearest.x) / (nd || 1); // away from the nearest
  var ry = (hero.y - nearest.y) / (nd || 1);
  // 직업별 거리 감각: 전사는 붙고, 궁수·마법사는 멀리서, 폭탄술사는 중간
  var jobDist = currentJob === "warrior" ? 92 : currentJob === "archer" ? 152
              : currentJob === "mage" ? 142 : 128;
  var desired = (nearest.isBoss ? 136 : (nearest.type === "tank" || nearest.type === "ugg") ? Math.max(jobDist, 128) : nearest.type === "spit" ? 104 : jobDist) * SF;
  if (nd > desired + 24) {
    mx += -rx * 1.05;
    my += -ry * 1.05;
  } else {
    mx += -ry * autoOrbitDir * 0.8;
    my += rx * autoOrbitDir * 0.8;
    var radialPush = (desired - nd) / desired;
    mx += rx * radialPush * 0.7;
    my += ry * radialPush * 0.7;
  }
  // 5) wall avoidance so kiting never corners the hero (or hides her
  //    behind the joystick / skill buttons along the bottom)
  if (hero.x < 102) mx += ((102 - hero.x) / 102) * 1.5;
  if (hero.x > W - 102) mx -= ((hero.x - (W - 102)) / 102) * 1.5;
  if (hero.y < 214) my += ((214 - hero.y) / 92) * 1.3;
  if (hero.y > H - 120) my -= ((hero.y - (H - 120)) / 92) * 1.3;
  if (closeCount >= 3) {
    var ccx = W / 2 - hero.x, ccy = H * 0.55 - hero.y;
    var ccl = Math.sqrt(ccx * ccx + ccy * ccy) || 1;
    mx += (ccx / ccl) * 0.35;
    my += (ccy / ccl) * 0.35;
  }
  var len = Math.sqrt(mx * mx + my * my);
  if (len < 0.12) {
    // pushes cancelled out (surrounded): slide sideways around the nearest
    return { x: -ry * autoOrbitDir * 0.9, y: rx * autoOrbitDir * 0.9 };
  }
  var mag = closeCount > 0 ? 1 : nd > desired + 24 ? 0.95 : 0.82;
  return { x: (mx / len) * mag, y: (my / len) * mag };
}

function updateAutoMovement(dt) {
  autoThinkT -= dt;
  autoOrbitT -= dt;
  if (autoOrbitT <= 0) {
    autoOrbitT = rand(2.6, 4.6);
    if (Math.random() < 0.55) autoOrbitDir *= -1;
  }
  if (autoThinkT <= 0) {
    autoThinkT = 0.18; // reaction beat: decisions lag a little
    autoDesired = computeAutoDesired();
  }
  var k = Math.min(1, dt * 6.5); // steering lag on top of the think beat
  autoVec.x += (autoDesired.x - autoVec.x) * k;
  autoVec.y += (autoDesired.y - autoVec.y) * k;
  if (autoDesired.x === 0 && autoDesired.y === 0 &&
      Math.abs(autoVec.x) < 0.02 && Math.abs(autoVec.y) < 0.02) {
    autoVec.x = 0; autoVec.y = 0;
  }
}

function updateAutoSkills(dt) {
  autoSkillT -= dt;
  if (autoSkillT > 0) return;
  autoSkillT = 0.25;
  if (hero.action || hero.hitT > 0) return;
  var alive = aliveMonsters();
  if (!alive.length) return;
  var nearest = nearestMonster();
  if (!nearest) return;
  var nd = dist(hero.x, heroCenterY(), nearest.x, monCenterY(nearest));

  // 필살기: screen-wide, so auto spends it on a real crowd or any boss
  if (transformed && cooldowns.ult <= 0 && (alive.length >= 6 || bossAlive())) {
    castSkill("ult");
    return;
  }

  // 땅찍기 is the panic button: only for a real crowd or a close boss
  // (궁수 화살비는 조준 방향 부채꼴 안의 젤리만 센다)
  if (cooldowns.spin <= 0) {
    var spinRadius = Math.min(320, Math.max(150, W * 0.42));
    var inSpin = 0;
    var fanBase = Math.atan2(monCenterY(nearest) - heroCenterY(), nearest.x - hero.x);
    alive.forEach(function (m) {
      var sd = dist(hero.x, heroCenterY(), m.x, monCenterY(m));
      if (currentJob === "archer") {
        var sdiff = Math.atan2(monCenterY(m) - heroCenterY(), m.x - hero.x) - fanBase;
        while (sdiff > Math.PI) sdiff -= Math.PI * 2;
        while (sdiff < -Math.PI) sdiff += Math.PI * 2;
        if (sd <= spinRadius * 1.05 && (Math.abs(sdiff) <= 0.9 || sd < 80 * SF)) inSpin += 1;
      } else if (sd <= spinRadius * 0.82) inSpin += 1;
    });
    var bossClose = bossAlive() &&
      dist(hero.x, heroCenterY(), bossRef.x, monCenterY(bossRef)) <= 178;
    if (inSpin >= 3 || bossClose) { castSkill("spin"); return; }
  }
  // inside a locked landing ring, running beats casting (a cast would
  // slow the hero to a crawl); spin above is exempt, it has i-frames
  var threat = bossTelegraphThreat();
  if (threat && dist(hero.x, hero.y, threat.landX, threat.landY) < bossLandingRadius() + 34) return;
  // same for a jelly blob about to land: keep moving, don't start a cast
  var blob = projectileThreat();
  if (blob && blob.t < 0.42 && hero.invuln <= 0) return;

  // close-range skills when the nearest is in reach (kick first: the
  // slipper throw knocks the monster back and buys kiting room; its
  // range check below already uses the longer throw reach)
  if (cooldowns.kick <= 0 &&
      nd <= (SKILLS.kick.range * SF + 26 + targetBonus(nearest)) * 0.96) {
    castSkill("kick");
    return;
  }
  // 직업 스킬: 전사는 가까이 붙었을 때 내려찍고, 원거리 직업은
  // 무리/보스전에서만 써서 별·빛 마법과 번갈아 나가게 한다
  if (cooldowns.job <= 0 && currentJob === "warrior" && nd <= 205) {
    castSkill("job");
    return;
  }
  // point-blank with melee on cooldown: keep kiting instead of starting
  // a slow cast that a touch would interrupt
  if (nd < 84 && hero.invuln <= 0) return;
  var jobAutoRange = currentJob === "archer"
    ? jobBalance().skill.range * archerRangeMul() * SF + 40 : 470;
  if (cooldowns.job <= 0 && currentJob !== "warrior" && nd <= jobAutoRange &&
      (alive.length >= 3 || bossAlive())) {
    castSkill("job");
    return;
  }
  // 별 마법 대체 스킬: 전사 회전 베기·폭탄 뿌리기는 주변 범위라
  // 가까이 붙었을 때만 쓰고, 궁수 난사·마법사 별 마법은 원거리로 쓴다
  if (cooldowns.star <= 0 && currentJob === "warrior" && nd <= 175) {
    castSkill("star");
    return;
  }
  if (cooldowns.star <= 0 && currentJob === "bomber" && nd <= 245 &&
      (alive.length >= 2 || bossAlive())) {
    castSkill("star");
    return;
  }
  // projectiles when there's a target in sensible range: star for the
  // boss and longer shots, lime/mint up close, whichever is ready
  if (nd <= 372 && currentJob !== "warrior" && currentJob !== "bomber") {
    if (cooldowns.star <= 0 && (nearest.isBoss || nd > 192 || cooldowns.lime > 0)) {
      castSkill("star");
    } else if (cooldowns.lime <= 0) {
      castSkill("lime");
    } else if (cooldowns.star <= 0) {
      castSkill("star");
    }
  }
}
