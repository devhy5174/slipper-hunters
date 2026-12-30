# 슬리퍼 헌터스 (상품용)

귀여운 캐릭터가 슬리퍼로 젤리 떼를 팡팡 터뜨리는 아레나 서바이벌.
HTML/CSS/JS만으로 돌아간다. React/Vite/TypeScript 없음, 빌드 단계 없음.

작업 전에 `CLAUDE.md`(의도 문서)를 먼저 읽을 것. 게임의 의도·취향·규칙이 거기 있다.

## 실행 방법

파일을 더블클릭(`file://`)으로 열면 이미지·음악·저장이 막힐 수 있으니 로컬 서버로 연다.

```bash
# 이 폴더에서
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 접속
```

VS Code에서는 Live Server 확장을 써도 된다. 폰에서 확인하려면 같은 와이파이에서
`http://<맥북 IP>:8000`으로 접속한다.

주의: 코인·최고기록·상점 구매·랭킹 기록·닉네임은 브라우저 localStorage에 저장된다.
주소가 바뀌면(다른 도메인/포트) 기록이 따라오지 않는다. 랭킹은 아직 서버가 아니라
내 기록만 이 기기에 저장되는 틀이다(닉네임 입력·종합 점수·캐릭터 얼굴 표시).

## 폴더 구조

```
slipper-hunters/
├─ index.html                  화면 마크업 전부 (타이틀·선택 화면·상점·설정 등)
├─ README.md                   이 문서
├─ CLAUDE.md                   의도 문서 (작업 기준)
└─ src/
   ├─ data/                    데이터 등록 파일 — 추가는 여기서
   │  ├─ balance.js            밸런스 숫자(BALANCE), 직업 수치(BALANCE.jobs)
   │  ├─ monsters-dungeons.js  몬스터·보스·던전 데이터, 프레임 규칙
   │  └─ characters-jobs-shop.js 캐릭터·직업·신발·상점 아이템 데이터
   ├─ game/                    게임 로직
   │  ├─ sprites.js            이미지 캐시, 포즈 시트, 손 위치 좌표
   │  ├─ state.js              상태 변수, 코인·기록·랭킹 저장, 화면 크기
   │  ├─ spawn-fx.js           스폰, 이벤트, 타격 이펙트, 픽업
   │  ├─ levelup.js            레벨업 카드(UPGRADES), 3택, 추천 뱃지
   │  ├─ combat.js             피해·처치, 스킬, 직업 기본 공격
   │  ├─ auto-hunt.js          자동사냥 AI
   │  ├─ boss-ai.js            보스 패턴
   │  ├─ update.js             매 프레임 로직 갱신
   │  ├─ render.js             캔버스 그리기 + 메인 루프
   │  └─ boot.js               새로고침 방지, 부팅, 테스트 훅
   ├─ ui/                      화면
   │  ├─ dom.js                DOM 요소 참조
   │  ├─ hud.js                HUD 갱신
   │  ├─ screens.js            화면 전환, 상점·마이페이지·랭킹 렌더링, 입력 연결
   │  ├─ styles-base.css       아레나·HUD·조이스틱·스킬 버튼
   │  ├─ styles-screens.css    타이틀·선택 화면·레벨업 카드·도감·설정
   │  └─ styles-shop.css       코인 상점·마이페이지·랭킹
   ├─ audio/
   │  ├─ sound.js              효과음 합성 + 배경음악 재생/전환
   │  └─ *.mp3                 인트로·던전 5종·보스 곡
   └─ assets/                  이미지 (캐릭터 프레임, 몬스터, 보스, 상점 아이템 등)
```

### 로딩 순서 (중요)

`index.html` 아래쪽 `<script>` 순서대로 실행되며, 모든 파일이 전역 변수를 공유한다
(원래 한 파일이던 코드를 순서 그대로 나눈 구조). **파일 순서를 바꾸거나
`type="module"`로 바꾸면 깨진다.** 새 파일을 추가할 때는 의존하는 데이터보다
뒤, `boot.js`보다 앞에 넣는다.

CSS도 `styles-base → styles-screens → styles-shop` 순서가 우선순위를 정한다.

## 데이터 추가 방법

### 새 신발·지비츠·발자국 아이템 (가장 쉬움)

1. 이미지(PNG)를 `src/assets/shop/`에 넣는다.
2. `src/data/characters-jobs-shop.js`의 `COSMETICS` 배열에 항목을 추가한다.

```js
{ id: "shoe-new", slot: "shoe", group: "fancy", name: "새 신발", price: 600,
  desc: "설명 한 줄", img: "src/assets/shop/shoe-new.png" },
```

`slot`은 `shoe`(신발) / `jibbit`(지비츠) / `footprint`(발자국 효과),
`group`은 상점 칸 구분(`basic`/`fancy`/`jibbit` 등 기존 값 참고).
추가하면 상점·마이페이지·장착 반영까지 자동으로 된다.

### 새 몬스터

1. 프레임 이미지(idle/move/hit/death 등, 기존 몬스터 폴더와 같은 이름 규칙)를
   `src/assets/monster-새이름/`에 넣는다.
2. `src/data/monsters-dungeons.js`의 `MONSTER_TYPES`에 항목을 추가한다
   (기존 항목 복사해서 이름·dir·체력/속도 배율만 바꾸는 게 빠르다).
3. 등장시킬 던전의 `DUNGEONS[].monsters` 배열에 새 id를 넣는다.

몬스터 도감은 데이터에서 자동 생성된다.

### 새 던전

1. `src/data/monsters-dungeons.js`의 `DUNGEONS`에 항목을 추가한다
   (이름, monsters, bosses, signature, 배경색 bg).
2. 던전 선택 카드는 `index.html` 마크업에 있으니, 기존 `.dungeon-card` 하나를
   복사해 이름·이미지를 바꿔 넣는다.
3. 던전 곡을 따로 쓰려면 mp3를 `src/audio/`에 넣고 `src/audio/sound.js`의
   트랙 목록과 `DUNGEON_TRACKS`에 연결한다.

배경은 사방에서 적이 오는 아레나라 어둡고 단순한 바닥 톤만 쓴다
(하늘·지평선 있는 풍경 배경 금지 — 몹과 마법이 묻힌다).

### 새 캐릭터

1. 프레임 폴더를 `src/assets/frames5/`처럼 만들고 기존 캐릭터와 같은
   프레임 이름으로 넣는다. 직업 포즈 시트(`src/assets/warrior/` 등)에도
   같은 id로 프레임을 넣어야 직업 포즈가 나온다.
2. `src/data/monsters-dungeons.js`의 `PALETTES`에 색을,
   `src/data/characters-jobs-shop.js`의 `CHARACTERS`에 항목을 추가한다.
3. 캐릭터 선택 카드는 `index.html`의 `.char-card`를 복사해 추가한다.

스프라이트는 제작자가 생성한 그림 그대로 쓴다. 배경 제거와 자르기만 하고
다시 그리지 않는다.

### 새 직업

직업은 데이터만으로 끝나지 않는다. `JOB_DEFS`(표시 정보) +
`balance.js`의 `BALANCE.jobs`(수치) + `combat.js`의 기본 공격/스킬 구현 +
포즈 시트가 함께 필요하다. 기존 직업 하나를 복사해 시작할 것.

### 밸런스 숫자만 바꾸기

`src/data/balance.js`의 `BALANCE`만 만지면 된다. 레벨업 카드 수치는
`src/game/levelup.js`의 `UPGRADES`에 있다.

## 확정된 규칙 (바꾸지 말 것)

- 모바일 세로 레이아웃은 확정. 가로 전용 화면은 만들지 않았다(세로 고정 전제).
- 돌아가기 등 이동 버튼은 모든 화면 상단.
- 코인은 벌 때마다 바로 저장. 중간에 나가도 남는다.
- Lv.5는 조용히 필살기 해금+공격력만. 변신 이펙트·이름·날개는 필살기 때만.
  필살기 때 '변신!' 문구는 띄우지 않는다(날개·오라만).
- 신발 선택은 코인 상점에 통합. 기본 슬리퍼는 처음부터 장착, 어그 150/클로그 120/쪼리 100.
- 배경음악과 효과음 음소거 버튼은 따로 있다. mp3는 미리 받아둔다(사전 로딩).
- 궁수 화살 거리 기본 340/관통 스킬 380에서 시작, '화살 더 멀리' 카드로 +16%씩
  최대 1.7배. 화살은 사거리 지점에서 소멸한다(기본·관통·난사 동일). 난사는 3발→최대 7발.
- 마법사 별비 범위 확대 +16%, 최대 1.7배. 상한 뒤에는 피해 증가로 바뀐다.
- 음악: 인트로 Cozy Quest, 라임 들판·신발장 Map Quest, 해적 바다 Sailor's Haven,
  좀비 묘지 Moonlight Graveyard, 용의 화산 Magma Keep, 보스 Tiny Titans.
  곡 파일은 `src/audio/*.mp3`, 연결은 `src/audio/sound.js`의 트랙 목록·`DUNGEON_TRACKS`.
- 던전 선택 카드에 보스 이미지·이름을 보여주지 않는다(궁금하게).
- 게임명은 "슬리퍼 헌터스", 인트로 맨 위 작은 표기는 `HY LAB · SLIPPER HUNTERS`.
- 책 전시·체험용 버전은 별도 동결본이다. 이 프로젝트와 섞지 않는다.

## 테스트 훅

브라우저 콘솔에서 `window.__hyMiniHunt`로 보스 스폰, 시간 가속, 코인 추가 등을
호출할 수 있다(`src/game/boot.js` 맨 아래). 출시 빌드에서는 제거를 검토할 것.
