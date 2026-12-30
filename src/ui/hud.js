// ============================================================
// src/ui/hud.js
// HUD 갱신(하트·타이머·게이지·콤보·처치/코인)과 스킬 버튼 상태 표시.
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// ============================================================

var hudCache = {};
function setText(el, key, value) {
  if (hudCache[key] !== value) { hudCache[key] = value; el.textContent = value; }
}
function fmtTime(sec) {
  var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ":" + (s < 10 ? "0" : "") + s;
}
function updateHud(force) {
  var hearts = Math.max(0, Math.ceil(hero.hp / TOUCH_DAMAGE));
  if (force || hudCache.hearts !== hearts) {
    hudCache.hearts = hearts;
    heartSpans.forEach(function (span, i) {
      span.className = "heart" + (i < hearts ? "" : " off");
    });
  }
  setText(levelBadge, "level", "Lv." + level);
  // 클리어 전에는 3분 카운트다운(마지막 30초는 붉게), 클리어 후 무한
  // 구간에서는 생존 시간 카운트업으로 바뀐다
  var remain = Math.max(0, BALANCE.stageDuration - elapsed);
  setText(timerEl, "timer", endless ? fmtTime(elapsed) : fmtTime(Math.ceil(remain)));
  var danger = !endless && remain <= 30 && state === "playing";
  if (hudCache.danger !== danger) {
    hudCache.danger = danger;
    timerEl.classList.toggle("danger", danger);
  }
  var stagePct = endless ? 100 : Math.min(100, (elapsed / BALANCE.stageDuration) * 100);
  if (force || Math.abs((hudCache.stagePct || 0) - stagePct) > 0.4) {
    hudCache.stagePct = stagePct;
    stageFillEl.style.width = stagePct + "%";
  }
  setText(waveLabel, "wave", dungeonDef().name + " " +
    (bossAlive() ? "보스전" : endless ? "∞W" + wave : "W" + wave));
  setText(killCountEl, "kills", String(kills));
  setText(coinCountEl, "coins", String(Math.floor(runCoins)));
  var showCombo = combo >= 3 && comboTimer > 0;
  if (hudCache.showCombo !== showCombo) {
    hudCache.showCombo = showCombo;
    comboLabelEl.classList.toggle("hidden", !showCombo);
  }
  if (showCombo) setText(comboLabelEl, "combo", combo + " COMBO");
  var comboHot = combo >= 10;
  if (hudCache.comboHot !== comboHot) {
    hudCache.comboHot = comboHot;
    comboLabelEl.classList.toggle("hot", comboHot);
  }
  var bossPassed = bossSpawned || endless;
  if (hudCache.bossPassed !== bossPassed) {
    hudCache.bossPassed = bossPassed;
    stageProgressEl.classList.toggle("boss-passed", bossPassed);
  }
  var pct = Math.min(100, (exp / expNeed(level)) * 100);
  if (force || Math.abs((hudCache.expPct || 0) - pct) > 0.5) {
    hudCache.expPct = pct;
    expFill.style.width = pct + "%";
  }
}
function updateSkillButtons(force) {
  Object.keys(SKILLS).forEach(function (kind) {
    var btn = skillBtns[kind];
    var remain = cooldowns[kind];
    var frac = remain > 0 ? remain / effectiveCooldown(kind) : 0;
    btn.style.setProperty("--cd", frac.toFixed(3));
    var cooling = remain > 0.03;
    if (force || btn.classList.contains("cooling") !== cooling) {
      btn.classList.toggle("cooling", cooling);
    }
    if (cooling) {
      var label = kind === "ult" ? String(Math.ceil(remain)) : remain.toFixed(1);
      var numEl = btn.querySelector(".cd-num");
      if (numEl.textContent !== label) numEl.textContent = label;
    }
    if (kind === "ult") {
      btn.classList.toggle("locked", !transformed);
      btn.classList.toggle("ready", transformed && remain <= 0);
      var ultAriaName = currentJob === "mage" ? "필살기" : jobDef().ultName + " 필살기";
      var aria = !transformed ? ultAriaName + ", 레벨 " + TRANSFORM_LEVEL + " 해금"
               : remain > 0 ? ultAriaName + " 쿨타임 중" : ultAriaName + " 쓰기";
      if (btn.getAttribute("aria-label") !== aria) btn.setAttribute("aria-label", aria);
      btn.setAttribute("aria-disabled", transformed ? "false" : "true");
    }
  });
}

// ---------- update ----------
