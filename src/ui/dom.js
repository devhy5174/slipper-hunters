// ============================================================
// src/ui/dom.js
// DOM 요소 참조 모음과 하트 슬롯 렌더링. 화면 요소 id를 바꾸면 여기도 같이 바꿀 것.
//
// 로딩 순서 주의: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// 파일 순서를 바꾸거나 모듈로 바꾸면 깨질 수 있다.
// ============================================================

var arena = document.getElementById("arena");
var canvas = document.getElementById("gameCanvas");
var ctx = canvas.getContext("2d");
var heartsEl = document.getElementById("hearts");
var levelBadge = document.getElementById("levelBadge");
var expFill = document.getElementById("expFill");
var timerEl = document.getElementById("timer");
var waveLabel = document.getElementById("waveLabel");
var killCountEl = document.getElementById("killCount");
var coinCountEl = document.getElementById("coinCount");
var stageFillEl = document.getElementById("stageFill");
var stageProgressEl = document.getElementById("stageProgress");
var comboLabelEl = document.getElementById("comboLabel");
var levelOverlay = document.getElementById("levelOverlay");
var upgradeCardsEl = document.getElementById("upgradeCards");
var levelUpLevelEl = document.getElementById("levelUpLevel");
var levelHintEl = document.getElementById("levelHint");
var vignette = document.getElementById("damageVignette");
var titleOverlay = document.getElementById("titleOverlay");
var startOverlay = document.getElementById("startOverlay");
var jobOverlay = document.getElementById("jobOverlay");
var dexOverlay = document.getElementById("dexOverlay");
var pauseOverlay = document.getElementById("pauseOverlay");
var pauseBtn = document.getElementById("pauseBtn");
var dungeonOverlay = document.getElementById("dungeonOverlay");
var overOverlay = document.getElementById("overOverlay");
var bossBar = document.getElementById("bossBar");
var bossFill = document.getElementById("bossFill");
var bossNameEl = document.getElementById("bossName");
var bossBanner = document.getElementById("bossBanner");
var bannerTitle = document.getElementById("bannerTitle");
var bannerSub = document.getElementById("bannerSub");
var joystickEl = document.getElementById("joystick");
var joyKnob = document.getElementById("joyKnob");
var autoBtn = document.getElementById("autoBtn");
var skillBtns = {};
Array.prototype.forEach.call(document.querySelectorAll("[data-skill]"), function (b) {
  skillBtns[b.getAttribute("data-skill")] = b;
});

var heartSpans = [];
function renderHeartSlots(maxHearts) {
  // 최대 체력 강화로 하트가 늘어나면 슬롯도 같이 늘어난다
  heartsEl.innerHTML = "";
  heartSpans = [];
  for (var hi = 0; hi < maxHearts; hi++) {
    var hs = document.createElement("span");
    hs.className = "heart";
    hs.textContent = "♥";
    heartsEl.appendChild(hs);
    heartSpans.push(hs);
  }
  if (typeof hudCache !== "undefined" && hudCache) hudCache.hearts = -1;
}
renderHeartSlots(Math.round(HERO_MAX_HP / TOUCH_DAMAGE));

// ---------- cute synthesized sound (WebAudio, no audio files) ----------
// Everything is soft and round: jelly pops, boings, twinkles and
// music-box plucks. Even the boss, hurt and slam sounds stay cute —
// low sounds always carry a sparkly harmonic so phone speakers hear them.
// 배경음악과 효과음은 따로 켜고 끈다. 예전 단일 소리 설정
// (hy-mini-hunt-sound)이 있으면 둘 다 그 값을 물려받는다.
