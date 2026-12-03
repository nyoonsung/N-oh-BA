import './style.css';
import { FIXED_DT, SKIN_COLORS, TEAM_COLORS } from './constants';
import { PLAYERS, type PlayerProfile, type Position } from './players';
import { localizePlayerName } from './localization';
import { GameEngine, type GameInput, type MatchResult } from './game';
import { renderGame } from './renderer';
import { unlockAudio } from './audio';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('앱을 표시할 #app 요소를 찾을 수 없습니다.');

app.innerHTML = `
  <div class="arcade-shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark">NB</div>
        <div><h1>N-OH-BA</h1><p>풀코트 아케이드 · 3대3</p></div>
      </div>
      <div class="topbar-tag">픽셀 농구<br>2026 · 코트를 누벼라</div>
    </header>

    <section id="lobby-screen" class="screen active">
      <div class="player-select-window">
        <header class="player-select-header">
          <div>
            <p>ROSTER SELECTION / 01</p>
            <h2>선수 선택</h2>
          </div>
          <div class="player-select-header-right">
            <span>홈팀 <b class="red-dot"></b></span>
            <span>원정팀 <b class="blue-dot"></b></span>
            <strong>3 ON 3 ARCADE</strong>
          </div>
        </header>

        <div class="player-select-layout">
          <aside class="player-focus-panel">
            <div class="focus-panel-heading"><span>선수 미리보기</span><span>PLAYER PROFILE</span></div>
            <div class="player-focus-main">
              <div class="player-focus-art">
                <canvas id="focus-player-canvas" width="176" height="205"></canvas>
                <span id="focus-number-chip">#30</span>
              </div>
              <div class="player-focus-info">
                <div class="focus-name-block">
                  <strong id="focus-player-name">스테픈 커리</strong>
                  <span id="focus-position-tag">PG · 포인트 가드</span>
                </div>
                <div class="focus-profile-rows">
                  <div><span>등번호</span><b id="focus-number">#30</b></div>
                  <div><span>포지션</span><b id="focus-position">PG</b></div>
                  <div><span>신장 유형</span><b id="focus-height">표준형</b></div>
                </div>
                <div class="focus-stats-title">선수 능력치</div>
                <div class="focus-stats" id="focus-stats"></div>
                <button class="arcade-btn focus-pick-btn" id="focus-pick-btn" type="button">홈팀에 추가</button>
                <p class="focus-hint" id="focus-hint">선수를 선택해 선발 라인업에 추가하세요.</p>
              </div>
            </div>
          </aside>

          <section class="player-roster-panel">
            <div class="roster-main-heading">
              <div><p>100 PLAYERS / FIVE POSITIONS</p><h3>선수 명단</h3></div>
              <span id="roster-count">100명</span>
            </div>
            <div class="roster-toolbar">
              <div class="tabs" id="position-tabs">
                <button class="tab active" data-position="ALL">전체</button>
                <button class="tab" data-position="PG">PG</button>
                <button class="tab" data-position="SG">SG</button>
                <button class="tab" data-position="SF">SF</button>
                <button class="tab" data-position="PF">PF</button>
                <button class="tab" data-position="C">C</button>
              </div>
            </div>
            <div class="roster-grid" id="roster-grid"></div>
          </section>
        </div>

        <footer class="team-selection-footer">
          <div class="team-heading"><h3>홈팀 선발 라인업</h3><span id="pick-count">00 / 03</span></div>
          <div class="team-selection-row">
            <div class="lineup-list" id="lineup-list"></div>
            <div class="cpu-card">
              <div class="cpu-emblem">CPU</div>
              <div><strong>원정팀 도전자</strong><small>선수 3명 · 파란 유니폼 · 인공지능 조작</small></div>
            </div>
          </div>
          <div class="selection-footer-actions">
            <p class="selection-hint" id="selection-hint">선수를 3명 선택하면 경기를 시작할 수 있습니다.</p>
            <div class="action-row">
              <button class="arcade-btn secondary" id="random-btn">팀 무작위 구성</button>
              <button class="arcade-btn" id="start-btn" disabled>경기 시작</button>
            </div>
          </div>
        </footer>
      </div>
    </section>

    <section id="game-screen" class="screen game-screen">
      <div class="game-topline">
        <h2>코트 01 / 네온 체육관</h2>
        <span>2쿼터 · 쿼터당 2분 · 공격 제한 시간 24초</span>
      </div>
      <div class="game-stage">
        <canvas id="game-canvas" width="960" height="540" aria-label="N-oh-BA 픽셀 아케이드 농구 게임"></canvas>
        <div id="result-overlay" class="result-overlay" hidden></div>
      </div>
      <div class="touch-controls" id="touch-controls" aria-label="터치 게임 조작 버튼">
        <div class="touch-dpad" aria-label="이동 조작">
          <button class="touch-key up" type="button" data-touch-key="arrowup" aria-label="위로 이동">▲</button>
          <button class="touch-key left" type="button" data-touch-key="arrowleft" aria-label="왼쪽으로 이동">◀</button>
          <button class="touch-key down" type="button" data-touch-key="arrowdown" aria-label="아래로 이동">▼</button>
          <button class="touch-key right" type="button" data-touch-key="arrowright" aria-label="오른쪽으로 이동">▶</button>
        </div>
        <div class="touch-actions">
          <button class="touch-key turbo" type="button" data-touch-key="shift">질주</button>
          <button class="touch-key pass" type="button" data-touch-key="z">패스 / 스틸</button>
          <button class="touch-key shoot" type="button" data-touch-key="x">슛 게이지</button>
          <button class="touch-key switch" type="button" data-touch-key="c">선수 교체</button>
        </div>
      </div>
      <div class="controls-bar">
        <span><b class="keycap">↑ ↓ ← →</b> 이동</span>
        <span><b class="keycap">SHIFT</b> 질주</span>
        <span><b class="keycap">Z</b> 패스 / 스틸</span>
        <span><b class="keycap">X</b> 누르기: 게이지 · 놓기: 슛</span>
        <span><b class="keycap">C</b> 선수 교체</span>
      </div>
    </section>

    <div class="footer-note">N-OH-BA • 2.5D 픽셀 코트 • 버저가 울릴 때까지</div>

  </div>
`;

const lobbyScreen = document.querySelector<HTMLElement>('#lobby-screen')!;
const gameScreen = document.querySelector<HTMLElement>('#game-screen')!;
const rosterGrid = document.querySelector<HTMLDivElement>('#roster-grid')!;
const lineupList = document.querySelector<HTMLDivElement>('#lineup-list')!;
const rosterCount = document.querySelector<HTMLDivElement>('#roster-count')!;
const pickCount = document.querySelector<HTMLSpanElement>('#pick-count')!;
const hint = document.querySelector<HTMLParagraphElement>('#selection-hint')!;
const startButton = document.querySelector<HTMLButtonElement>('#start-btn')!;
const randomButton = document.querySelector<HTMLButtonElement>('#random-btn')!;
const resultOverlay = document.querySelector<HTMLDivElement>('#result-overlay')!;
const focusPlayerCanvas = document.querySelector<HTMLCanvasElement>('#focus-player-canvas')!;
const focusPlayerName = document.querySelector<HTMLElement>('#focus-player-name')!;
const focusPositionTag = document.querySelector<HTMLElement>('#focus-position-tag')!;
const focusNumberChip = document.querySelector<HTMLElement>('#focus-number-chip')!;
const focusNumber = document.querySelector<HTMLElement>('#focus-number')!;
const focusPosition = document.querySelector<HTMLElement>('#focus-position')!;
const focusHeight = document.querySelector<HTMLElement>('#focus-height')!;
const focusStats = document.querySelector<HTMLDivElement>('#focus-stats')!;
const focusPickButton = document.querySelector<HTMLButtonElement>('#focus-pick-btn')!;
const focusHint = document.querySelector<HTMLParagraphElement>('#focus-hint')!;
const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const context = canvas.getContext('2d', { alpha: false });
if (!context) throw new Error('이 브라우저에서는 Canvas 2D를 지원하지 않습니다.');
context.imageSmoothingEnabled = false;

let selectedPlayers: PlayerProfile[] = [];
let cpuPlayers: PlayerProfile[] = [];
let activePosition: Position | 'ALL' = 'ALL';
let focusedPlayer: PlayerProfile = PLAYERS[0];
let game: GameEngine | null = null;
let showResult = false;
const keys = new Set<string>();
const pressed = new Set<string>();
const released = new Set<string>();
let lastFrame = 0;
let accumulator = 0;

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
};
function escapeText(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char] ?? char);
}

function drawMiniPlayer(target: HTMLCanvasElement, player: PlayerProfile, teamIndex = 0): void {
  const ctx = target.getContext('2d');
  if (!ctx) return;
  const w = target.width;
  const h = target.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#111b2c';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  const pixelScale = Math.max(1, Math.min(w / 48, h / 56));
  ctx.translate((w - 48 * pixelScale) / 2, (h - 56 * pixelScale) / 2);
  ctx.scale(pixelScale, pixelScale);
  ctx.fillStyle = 'rgba(255,255,255,.04)';
  for (let y = 5; y < 56; y += 8) ctx.fillRect(0, y, 48, 1);
  const skin = SKIN_COLORS[player.appearance.skinTone];
  const kit = TEAM_COLORS[teamIndex];
  const scale = player.appearance.heightScale;
  const bodyWidth = player.appearance.bodyWidth;
  const cx = 24;
  const foot = 51;
  const bodyH = Math.round(21 * scale);
  const torsoW = Math.round(13 * bodyWidth);
  const top = foot - bodyH;
  ctx.fillStyle = '#0b101b';
  ctx.fillRect(cx - 7, foot - 1, 14, 2);
  ctx.fillStyle = '#aebbd0';
  ctx.fillRect(cx - 5, foot - 2, 4, 1);
  ctx.fillRect(cx + 1, foot - 2, 4, 1);
  ctx.fillStyle = skin;
  ctx.fillRect(cx - 4, foot - 12, 3, 9);
  ctx.fillRect(cx + 1, foot - 12, 3, 9);
  ctx.fillStyle = '#eeeae0';
  ctx.fillRect(cx - 5, foot - 4, 5, 3);
  ctx.fillRect(cx + 1, foot - 4, 5, 3);
  ctx.fillStyle = '#b8c5d1';
  ctx.fillRect(cx - 5, foot - 1, 5, 1);
  ctx.fillRect(cx + 1, foot - 1, 5, 1);
  ctx.fillStyle = '#d1d8df';
  ctx.fillRect(cx - 4, foot - 3, 2, 1);
  ctx.fillRect(cx + 2, foot - 3, 2, 1);
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(cx - 6, foot - 14, 12, 5);
  ctx.fillStyle = kit.trim;
  ctx.fillRect(cx - 5, foot - 13, 1, 4);
  ctx.fillRect(cx + 4, foot - 13, 1, 4);
  ctx.fillStyle = kit.jersey;
  ctx.fillRect(cx - Math.floor(torsoW / 2), top + 7, torsoW, 11);
  ctx.fillStyle = kit.dark;
  ctx.fillRect(cx - Math.floor(torsoW / 2), top + 7, 2, 11);
  ctx.fillRect(cx + Math.floor(torsoW / 2) - 2, top + 7, 2, 11);
  ctx.fillStyle = kit.trim;
  ctx.fillRect(cx - 1, top + 8, 2, 3);
  ctx.fillRect(cx - 4, top + 7, 8, 1);
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.fillRect(cx - Math.floor(torsoW / 2) + 3, top + 10, 1, 6);
  ctx.fillStyle = kit.glow;
  ctx.fillRect(cx + 3, top + 15, 2, 1);
  ctx.fillStyle = kit.trim;
  ctx.font = 'bold 5px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), cx, top + 15);
  ctx.textAlign = 'left';
  const headHalf = player.appearance.headShape === 'square' ? 6 : player.appearance.headShape === 'long' ? 4 : 5;
  ctx.fillStyle = skin;
  ctx.fillRect(cx - headHalf, top + 1, headHalf * 2, 8);
  ctx.fillRect(cx - 7, top + 8, 3, 9);
  ctx.fillRect(cx + 4, top + 8, 3, 9);
  ctx.fillStyle = 'rgba(255,245,220,.32)';
  ctx.fillRect(cx - 3, top + 2, 6, 1);
  ctx.fillStyle = player.appearance.facialHairColor;
  ctx.fillRect(cx - 3, top + 5, 1, 1);
  ctx.fillRect(cx + 2, top + 5, 1, 1);
  ctx.fillRect(cx, top + 6, 1, 1);
  ctx.fillStyle = player.appearance.hairColor;
  const hair = player.appearance.hairStyle;
  if (hair === 'afro') ctx.fillRect(cx - 7, top - 2, 14, 5);
  else if (hair === 'bald') ctx.fillRect(cx - 4, top + 1, 8, 1);
  else if (hair === 'braids' || hair === 'dreads') {
    ctx.fillRect(cx - 5, top - 1, 10, 3);
    for (let i = -2; i <= 2; i += 1) ctx.fillRect(cx + i * 2, top + 1, 1, hair === 'dreads' ? 6 : 4);
  } else if (hair === 'long') {
    ctx.fillRect(cx - 6, top, 12, 3);
    ctx.fillRect(cx - 6, top + 2, 2, 9);
    ctx.fillRect(cx + 4, top + 2, 2, 9);
  } else ctx.fillRect(cx - 5, top, 10, 3);
  if (hair !== 'bald') {
    ctx.fillStyle = player.appearance.hairAccentColor;
    ctx.fillRect(cx - 3, top, 2, 1);
    ctx.fillRect(cx + 2, top + 1, 1, 1);
  }
  if (player.appearance.beardStyle !== 'none') {
    ctx.fillStyle = player.appearance.facialHairColor;
    ctx.fillRect(cx - 3, top + 7, 6, 2);
  }
  if (player.appearance.browStyle === 'unibrow') {
    ctx.fillStyle = player.appearance.facialHairColor;
    ctx.fillRect(cx - 3, top + 4, 6, 1);
  } else if (player.appearance.browStyle === 'heavy') {
    ctx.fillStyle = player.appearance.facialHairColor;
    ctx.fillRect(cx - 4, top + 4, 3, 1);
    ctx.fillRect(cx + 1, top + 4, 3, 1);
  }
  if (player.appearance.accessories.headband) {
    ctx.fillStyle = player.appearance.headbandColor;
    ctx.fillRect(cx - 6, top + 3, 12, 2);
    ctx.fillStyle = kit.jersey;
    ctx.fillRect(cx - 6, top + 4, 12, 1);
  }
  if (player.appearance.accessories.goggles) {
    ctx.fillStyle = '#172337';
    ctx.fillRect(cx - 5, top + 4, 10, 2);
  }
  if (player.appearance.accessories.armSleeve) {
    ctx.fillStyle = kit.dark;
    ctx.fillRect(cx - 8, top + 9, 2, 6);
  }
  if (player.appearance.accessories.armTattoos) {
    ctx.fillStyle = '#2d2528';
    ctx.fillRect(cx - 8, top + 13, 1, 3);
    ctx.fillRect(cx + 7, top + 12, 1, 3);
  }
  if (player.appearance.accessories.wristbands) {
    ctx.fillStyle = '#f3eee5';
    ctx.fillRect(cx - 9, top + 13, 2, 1);
    ctx.fillRect(cx + 7, top + 13, 2, 1);
  }
  ctx.restore();
}

function renderFocusedPlayer(): void {
  const player = focusedPlayer;
  drawMiniPlayer(focusPlayerCanvas, player, 0);
  focusPlayerName.textContent = localizePlayerName(player.name);
  focusPositionTag.textContent = player.position + ' · ' + ({
    PG: '포인트 가드', SG: '슈팅 가드', SF: '스몰 포워드', PF: '파워 포워드', C: '센터'
  }[player.position]);
  focusNumberChip.textContent = '#' + player.number;
  focusNumber.textContent = '#' + player.number;
  focusPosition.textContent = player.position;
  focusHeight.textContent = player.appearance.heightScale >= 1.18 ? '장신형' :
    player.appearance.heightScale <= 0.96 ? '단신형' : '표준형';

  const ratings: Array<[string, number, string]> = [
    ['민첩', player.stats.speed, 'speed'],
    ['3점슛', player.stats.threePoint, 'three'],
    ['덩크', player.stats.dunk, 'dunk'],
    ['수비', player.stats.defense, 'defense']
  ];
  focusStats.innerHTML = ratings.map(([label, value, kind]) => `
    <div class="focus-stat-row">
      <span>${label}</span>
      <div class="focus-stat-track ${kind}"><i style="width:${value * 10}%"></i></div>
      <b>${value}<small>/10</small></b>
    </div>
  `).join('');

  const selected = selectedPlayers.some((entry) => entry.id === player.id);
  focusPickButton.textContent = selected ? '선발에서 제외' : '홈팀에 추가';
  focusPickButton.disabled = !selected && selectedPlayers.length >= 3;
  focusHint.textContent = selected
    ? '현재 홈팀 라인업에 포함된 선수입니다.'
    : selectedPlayers.length >= 3
      ? '선발 3명이 모두 찼습니다. 라인업에서 한 명을 제외하세요.'
      : '이 선수를 홈팀 선발 라인업에 추가할 수 있습니다.';
}

function toggleFocusedPlayer(): void {
  const existing = selectedPlayers.findIndex((entry) => entry.id === focusedPlayer.id);
  if (existing >= 0) selectedPlayers.splice(existing, 1);
  else if (selectedPlayers.length < 3) selectedPlayers.push(focusedPlayer);
  else {
    focusHint.textContent = '선발은 최대 3명입니다. 먼저 한 명을 제외하세요.';
    return;
  }
  renderLobby();
}

function renderRoster(): void {
  const visible = activePosition === 'ALL' ? PLAYERS : PLAYERS.filter((player) => player.position === activePosition);
  rosterCount.textContent = visible.length.toString().padStart(3, '0') + '명';
  rosterGrid.innerHTML = visible.map((player) => {
    const selected = selectedPlayers.some((entry) => entry.id === player.id);
    const focused = focusedPlayer.id === player.id;
    const stats = [player.stats.speed, player.stats.threePoint, player.stats.dunk, player.stats.defense];
    return `
      <button class="player-card ${selected ? 'selected' : ''} ${focused ? 'focused' : ''}" data-player-id="${player.id}" type="button" aria-pressed="${selected}">
        <canvas width="48" height="56" data-card-player="${player.id}"></canvas>
        <span class="player-card-info">
          <span class="player-name">${escapeText(localizePlayerName(player.name))}</span>
          <span class="player-meta">#${player.number} <b>${player.position}</b></span>
          <span class="player-rating-labels"><i>민첩</i><i>3점</i><i>덩크</i><i>수비</i></span>
          <span class="player-rating">${stats.map((stat) => `<span class="rating-track"><i style="width:${stat * 10}%"></i></span>`).join('')}</span>
        </span>
      </button>`;
  }).join('');
  rosterGrid.querySelectorAll<HTMLCanvasElement>('canvas[data-card-player]').forEach((portrait) => {
    const profile = PLAYERS.find((player) => player.id === portrait.dataset.cardPlayer);
    if (profile) drawMiniPlayer(portrait, profile, 0);
  });
  rosterGrid.querySelectorAll<HTMLButtonElement>('.player-card').forEach((button) => {
    button.addEventListener('click', () => {
      const player = PLAYERS.find((entry) => entry.id === button.dataset.playerId);
      if (!player) return;
      focusedPlayer = player;
      renderLobby();
    });
  });
}

function renderLineup(): void {
  pickCount.textContent = String(selectedPlayers.length).padStart(2, '0') + ' / 03';
  lineupList.innerHTML = [0, 1, 2].map((index) => {
    const player = selectedPlayers[index];
    if (!player) return '<div class="lineup-card empty">빈 자리</div>';
    return `
      <div class="lineup-card">
        <canvas width="48" height="56" data-lineup-player="${player.id}"></canvas>
        <div><div class="lineup-name">${escapeText(localizePlayerName(player.name))}</div><div class="lineup-detail">#${player.number} / ${player.position}</div></div>
        <button class="remove-pick" type="button" data-remove-player="${player.id}" aria-label="${escapeText(localizePlayerName(player.name))} 선수 제외">×</button>
      </div>`;
  }).join('');
  lineupList.querySelectorAll<HTMLCanvasElement>('canvas[data-lineup-player]').forEach((portrait) => {
    const profile = selectedPlayers.find((player) => player.id === portrait.dataset.lineupPlayer);
    if (profile) drawMiniPlayer(portrait, profile, 0);
  });
  lineupList.querySelectorAll<HTMLButtonElement>('[data-remove-player]').forEach((button) => {
    button.addEventListener('click', () => {
      selectedPlayers = selectedPlayers.filter((player) => player.id !== button.dataset.removePlayer);
      renderLobby();
    });
  });
}

function renderLobby(): void {
  renderFocusedPlayer();
  renderRoster();
  renderLineup();
  startButton.disabled = selectedPlayers.length !== 3;
  hint.textContent = selectedPlayers.length === 3
    ? '선발 구성 완료! 경기 시작 준비 끝!'
    : '선수를 ' + (3 - selectedPlayers.length) + '명 더 선택해 주세요.';
}

focusPickButton.addEventListener('click', toggleFocusedPlayer);

function randomSelection(source: PlayerProfile[], count: number, exclude: Set<string> = new Set()): PlayerProfile[] {
  const pool = source.filter((player) => !exclude.has(player.id));
  const shuffled = [...pool];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  const result: PlayerProfile[] = [];
  const balancedPositions: Position[] = ['PG', 'SF', 'C'];
  for (const position of balancedPositions) {
    const candidates = shuffled.filter((player) => player.position === position && !result.some((item) => item.id === player.id));
    const candidate = candidates[0];
    if (candidate && result.length < count) result.push(candidate);
  }
  for (const candidate of shuffled) {
    if (result.length >= count) break;
    if (!result.some((item) => item.id === candidate.id)) result.push(candidate);
  }
  return result;
}

function makeCpuRoster(): PlayerProfile[] {
  const exclude = new Set(selectedPlayers.map((player) => player.id));
  return randomSelection(PLAYERS, 3, exclude);
}

function startMatch(): void {
  if (selectedPlayers.length !== 3) return;
  void unlockAudio();
  cpuPlayers = cpuPlayers.length === 3 ? cpuPlayers : makeCpuRoster();
  game = new GameEngine();
  game.start(selectedPlayers, cpuPlayers);
  lobbyScreen.classList.remove('active');
  gameScreen.classList.add('active');
  resultOverlay.hidden = true;
  showResult = false;
  keys.clear();
  pressed.clear();
  released.clear();
  lastFrame = 0;
  accumulator = 0;
}

function formatTeam(team: number): string {
  return team === 0 ? '홈팀' : '원정팀';
}

function renderResult(result: MatchResult): void {
  if (showResult) return;
  showResult = true;
  const winnerText = result.winner === 'draw' ? '무승부' : result.winner === 0 ? '승리했습니다!' : '원정팀이 승리했습니다!';
  const rows = result.players.map((player) => `
    <tr class="${player.team === 0 ? 'user-team' : 'cpu-team'}">
      <td>${formatTeam(player.team)} · #${player.number} ${escapeText(localizePlayerName(player.name))}</td>
      <td>${player.box.points}</td><td>${player.box.rebounds}</td><td>${player.box.assists}</td><td>${player.box.steals}</td><td>${player.box.blocks}</td>
    </tr>`).join('');
  resultOverlay.innerHTML = `
    <div class="result-card">
      <div class="result-label">경기 종료 / 최종 결과</div>
      <div class="result-score">
        <strong style="color:#ff8b89">${result.score[0]}</strong><span>—</span><strong style="color:#8fc4ff">${result.score[1]}</strong>
      </div>
      <h2 class="result-winner">${winnerText}</h2>
      <div class="mvp-box">
        <div class="mvp-star">★</div>
        <div><strong>오늘의 MVP — ${escapeText(localizePlayerName(result.mvp.name))}</strong><small>#${result.mvp.number} ${result.mvp.position} &nbsp;·&nbsp; 득점 ${result.mvp.box.points} / 리바운드 ${result.mvp.box.rebounds} / 어시스트 ${result.mvp.box.assists} / 블록 ${result.mvp.box.blocks}</small></div>
      </div>
      <div class="stats-wrap">
        <table class="stats-table">
          <thead><tr><th>선수</th><th>득점</th><th>리바운드</th><th>어시스트</th><th>스틸</th><th>블록</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="result-actions">
        <button class="arcade-btn" id="rematch-btn">다시 경기</button>
        <button class="arcade-btn secondary" id="roster-btn">선수 다시 선택</button>
      </div>
    </div>`;
  resultOverlay.hidden = false;
  document.querySelector<HTMLButtonElement>('#rematch-btn')?.addEventListener('click', () => startMatch());
  document.querySelector<HTMLButtonElement>('#roster-btn')?.addEventListener('click', () => {
    resultOverlay.hidden = true;
    gameScreen.classList.remove('active');
    lobbyScreen.classList.add('active');
    showResult = false;
    cpuPlayers = [];
    renderLobby();
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-position]').forEach((button) => {
  button.addEventListener('click', () => {
    activePosition = button.dataset.position as Position | 'ALL';
    document.querySelectorAll('[data-position]').forEach((tab) => tab.classList.toggle('active', tab === button));
    renderRoster();
  });
});

randomButton.addEventListener('click', () => {
  selectedPlayers = randomSelection(PLAYERS, 3);
  focusedPlayer = selectedPlayers[0] ?? PLAYERS[0];
  cpuPlayers = [];
  renderLobby();
});
startButton.addEventListener('click', startMatch);

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (!keys.has(key)) pressed.add(key);
  keys.add(key);
  if (gameScreen.classList.contains('active')) void unlockAudio();
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (keys.has(key)) released.add(key);
  keys.delete(key);
});
window.addEventListener('blur', () => {
  if (keys.has('x') || keys.has(' ')) { released.add('x'); released.add(' '); }
  keys.clear(); pressed.clear();
});

document.querySelectorAll<HTMLButtonElement>('[data-touch-key]').forEach((button) => {
  const key = button.dataset.touchKey;
  if (!key) return;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
    button.classList.add('pressed');
    button.setPointerCapture(event.pointerId);
    void unlockAudio();
  });
  const release = (event: PointerEvent) => {
    event.preventDefault();
    if (keys.has(key)) released.add(key);
    keys.delete(key);
    button.classList.remove('pressed');
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', () => {
    if (keys.has(key)) released.add(key);
    keys.delete(key);
    button.classList.remove('pressed');
  });
});

function getInput(): GameInput {
  return {
    moveX: (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0),
    moveY: (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0),
    turbo: keys.has('shift'),
    passPressed: pressed.has('z'),
    shootPressed: pressed.has('x') || pressed.has(' '),
    shootHeld: keys.has('x') || keys.has(' '),
    shootReleased: released.has('x') || released.has(' '),
    switchPressed: pressed.has('c')
  };
}

function frame(timestamp: number): void {
  requestAnimationFrame(frame);
  if (!lastFrame) lastFrame = timestamp;
  const elapsed = Math.min(0.1, (timestamp - lastFrame) / 1000);
  lastFrame = timestamp;

  if (game && gameScreen.classList.contains('active')) {
    accumulator += elapsed;
    let firstStep = true;
    while (accumulator >= FIXED_DT) {
      const input = getInput();
      game.update(FIXED_DT, firstStep ? input : {
        ...input, passPressed: false, shootPressed: false, switchPressed: false
      });
      firstStep = false;
      accumulator -= FIXED_DT;
    }
    pressed.clear();
    released.clear();
    renderGame(context!, game);
    if (game.state === 'result' && game.result) renderResult(game.result);
  }
}

renderLobby();
requestAnimationFrame(frame);
