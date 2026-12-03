import './style.css';
import { FIXED_DT, SKIN_COLORS, TEAM_COLORS } from './constants';
import { PLAYERS, type PlayerProfile, type Position, type HairStyle, type BeardStyle, type SkinTone } from './players';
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
      <div class="lobby-head">
        <div>
          <div class="kicker">선수 선택 / 01</div>
          <h2 class="section-title">나만의 선발 3명을 구성하고,<br>코트를 지배하라.</h2>
          <p class="section-copy">100명의 선수 중 3명을 골라 팀을 구성하세요. 선수마다 다른 외형과 체형, 능력치를 가지고 있습니다.</p>
        </div>
        <div class="kicker">홈팀: 빨간 유니폼 &nbsp; / &nbsp; 원정팀: 파란 유니폼</div>
      </div>

      <div class="lobby-layout">
        <section class="panel roster-panel">
          <div class="roster-toolbar">
            <div class="tabs" id="position-tabs">
              <button class="tab active" data-position="ALL">전체</button>
              <button class="tab" data-position="PG">PG</button>
              <button class="tab" data-position="SG">SG</button>
              <button class="tab" data-position="SF">SF</button>
              <button class="tab" data-position="PF">PF</button>
              <button class="tab" data-position="C">C</button>
            </div>
            <div class="roster-count" id="roster-count">100명</div>
          </div>
          <div class="roster-grid" id="roster-grid"></div>
        </section>

        <aside class="panel selection-panel">
          <div class="team-heading"><h3>홈팀 라인업</h3><span id="pick-count">00 / 03</span></div>
          <div class="lineup-list" id="lineup-list"></div>
          <div class="vs-divider">VS</div>
          <div class="cpu-card">
            <div class="cpu-emblem">CPU</div>
            <div><strong>원정팀 도전자</strong><small>선수 3명 · 파란 유니폼 · 인공지능 조작</small></div>
          </div>
          <div class="action-row">
            <button class="arcade-btn secondary" id="random-btn">팀 무작위 구성</button>
            <button class="arcade-btn" id="start-btn" disabled>경기 시작</button>
          </div>
          <p class="selection-hint" id="selection-hint">선수 3명을 선택하면 경기를 시작할 수 있습니다.</p>
        </aside>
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

    <div class="player-editor-overlay" id="player-editor" hidden>
      <section class="player-editor-window" role="dialog" aria-modal="true" aria-labelledby="editor-title">
        <header class="player-editor-header">
          <div><p>선수 설정 / PLAYER LAB</p><h2 id="editor-title">선수 편집</h2></div>
          <button class="editor-close" id="editor-close" type="button">닫기 ✕</button>
        </header>
        <div class="player-editor-layout">
          <aside class="editor-preview-panel">
            <div class="editor-preview-stage"><canvas id="editor-preview" width="144" height="168"></canvas></div>
            <strong id="editor-player-name">선수 이름</strong>
            <span id="editor-player-meta">#00 · PG</span>
            <p>픽셀 선수 미리보기</p>
          </aside>
          <div class="editor-fields">
            <div class="editor-field-row">
              <label>등번호<input id="editor-number" type="number" min="0" max="99" /></label>
              <label>포지션<select id="editor-position"><option value="PG">PG · 포인트 가드</option><option value="SG">SG · 슈팅 가드</option><option value="SF">SF · 스몰 포워드</option><option value="PF">PF · 파워 포워드</option><option value="C">C · 센터</option></select></label>
            </div>
            <label class="editor-height">선수 키 비율 <strong id="editor-height-value">100%</strong><input id="editor-height" type="range" min="0.90" max="1.28" step="0.01" /></label>
            <div class="editor-option-group"><span>피부 색상</span><div class="editor-swatches" id="editor-skin-swatches">
              <button type="button" data-skin-tone="light" aria-label="밝은 피부색"></button><button type="button" data-skin-tone="tan" aria-label="황갈색 피부색"></button><button type="button" data-skin-tone="medium" aria-label="중간 피부색"></button><button type="button" data-skin-tone="brown" aria-label="갈색 피부색"></button><button type="button" data-skin-tone="dark" aria-label="짙은 피부색"></button>
            </div></div>
            <div class="editor-field-row">
              <label>헤어스타일<select id="editor-hair-style"><option value="short">짧은 머리</option><option value="fade">페이드</option><option value="afro">아프로</option><option value="braids">브레이드</option><option value="dreads">드레드</option><option value="bald">삭발</option><option value="long">장발</option></select></label>
              <label>수염<select id="editor-beard"><option value="none">없음</option><option value="stubble">짧은 수염</option><option value="goatee">턱수염</option><option value="full_beard">풍성한 수염</option><option value="mustache">콧수염</option></select></label>
            </div>
            <div class="editor-option-group"><span>머리 색상</span><div class="editor-swatches hair-swatches" id="editor-hair-swatches">
              <button type="button" data-hair-color="#201e26" aria-label="검은색"></button><button type="button" data-hair-color="#49352d" aria-label="짙은 갈색"></button><button type="button" data-hair-color="#8b633d" aria-label="갈색"></button><button type="button" data-hair-color="#d4b16c" aria-label="금발"></button><button type="button" data-hair-color="#9d5145" aria-label="적갈색"></button><button type="button" data-hair-color="#466b9c" aria-label="파란색"></button>
            </div></div>
            <div class="editor-rating-panel"><div class="editor-rating-title">선수 능력치</div><div id="editor-stats" class="editor-stats"></div></div>
          </div>
        </div>
        <footer class="player-editor-footer"><p id="editor-hint">선수 외형을 설정하고 라인업에 추가하세요.</p><button class="arcade-btn" id="editor-pick-btn" type="button">라인업에 추가</button></footer>
      </section>
    </div>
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
const playerEditor = document.querySelector<HTMLDivElement>('#player-editor')!;
const editorPreview = document.querySelector<HTMLCanvasElement>('#editor-preview')!;
const editorPlayerName = document.querySelector<HTMLElement>('#editor-player-name')!;
const editorPlayerMeta = document.querySelector<HTMLElement>('#editor-player-meta')!;
const editorNumber = document.querySelector<HTMLInputElement>('#editor-number')!;
const editorPosition = document.querySelector<HTMLSelectElement>('#editor-position')!;
const editorHeight = document.querySelector<HTMLInputElement>('#editor-height')!;
const editorHeightValue = document.querySelector<HTMLElement>('#editor-height-value')!;
const editorHairStyle = document.querySelector<HTMLSelectElement>('#editor-hair-style')!;
const editorBeard = document.querySelector<HTMLSelectElement>('#editor-beard')!;
const editorStats = document.querySelector<HTMLDivElement>('#editor-stats')!;
const editorHint = document.querySelector<HTMLParagraphElement>('#editor-hint')!;
const editorPickButton = document.querySelector<HTMLButtonElement>('#editor-pick-btn')!;
const editorCloseButton = document.querySelector<HTMLButtonElement>('#editor-close')!;
let editingPlayer: PlayerProfile | null = null;
const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const context = canvas.getContext('2d', { alpha: false });
if (!context) throw new Error('이 브라우저에서는 Canvas 2D를 지원하지 않습니다.');
context.imageSmoothingEnabled = false;

let selectedPlayers: PlayerProfile[] = [];
let cpuPlayers: PlayerProfile[] = [];
let activePosition: Position | 'ALL' = 'ALL';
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
  ctx.fillStyle = skin;
  ctx.fillRect(cx - 5, top + 1, 10, 8);
  ctx.fillRect(cx - 7, top + 8, 3, 9);
  ctx.fillRect(cx + 4, top + 8, 3, 9);
  ctx.fillStyle = 'rgba(255,245,220,.32)';
  ctx.fillRect(cx - 3, top + 2, 6, 1);
  ctx.fillStyle = '#30262a';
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
    ctx.fillStyle = '#55434a';
    ctx.fillRect(cx - 3, top, 2, 1);
    ctx.fillRect(cx + 2, top + 1, 1, 1);
  }
  if (player.appearance.beardStyle !== 'none') {
    ctx.fillStyle = '#30211d';
    ctx.fillRect(cx - 3, top + 7, 6, 2);
  }
  if (player.appearance.accessories.headband) {
    ctx.fillStyle = '#f6f0e5';
    ctx.fillRect(cx - 6, top + 3, 12, 2);
  }
  if (player.appearance.accessories.goggles) {
    ctx.fillStyle = '#172337';
    ctx.fillRect(cx - 5, top + 4, 10, 2);
  }
  if (player.appearance.accessories.armSleeve) {
    ctx.fillStyle = kit.dark;
    ctx.fillRect(cx - 8, top + 9, 2, 6);
  }
  ctx.restore();
}

function refreshPlayerEditor(): void {
  const player = editingPlayer;
  if (!player) return;
  editorPlayerName.textContent = localizePlayerName(player.name);
  editorPlayerMeta.textContent = '#' + player.number + ' · ' + player.position;
  editorNumber.value = String(player.number);
  editorPosition.value = player.position;
  editorHeight.value = String(player.appearance.heightScale);
  editorHeightValue.textContent = Math.round(player.appearance.heightScale * 100) + '%';
  editorHairStyle.value = player.appearance.hairStyle;
  editorBeard.value = player.appearance.beardStyle;
  drawMiniPlayer(editorPreview, player, 0);

  editorStats.innerHTML = [
    ['민첩', player.stats.speed],
    ['3점슛', player.stats.threePoint],
    ['덩크', player.stats.dunk],
    ['수비', player.stats.defense]
  ].map(([label, value]) => `
    <div class="editor-stat"><span>${label}</span><div><i style="width:${Number(value) * 10}%"></i></div><b>${value}/10</b></div>
  `).join('');

  document.querySelectorAll<HTMLButtonElement>('[data-skin-tone]').forEach((button) => {
    button.classList.toggle('active', button.dataset.skinTone === player.appearance.skinTone);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-hair-color]').forEach((button) => {
    button.classList.toggle('active', button.dataset.hairColor === player.appearance.hairColor);
  });
  const selected = selectedPlayers.some((entry) => entry.id === player.id);
  editorPickButton.textContent = selected ? '라인업에서 제외' : '라인업에 추가';
  editorPickButton.disabled = !selected && selectedPlayers.length >= 3;
  editorHint.textContent = selected
    ? '현재 홈팀 라인업에 포함된 선수입니다.'
    : selectedPlayers.length >= 3
      ? '라인업은 최대 3명입니다. 먼저 한 명을 제외하세요.'
      : '외형을 조정한 뒤 라인업에 추가하세요.';
}

function openPlayerEditor(player: PlayerProfile): void {
  editingPlayer = player;
  refreshPlayerEditor();
  playerEditor.hidden = false;
}

function closePlayerEditor(): void {
  playerEditor.hidden = true;
  editingPlayer = null;
  renderLobby();
}

function renderRoster(): void {
  const visible = activePosition === 'ALL' ? PLAYERS : PLAYERS.filter((player) => player.position === activePosition);
  rosterCount.textContent = visible.length.toString().padStart(3, '0') + '명';
  rosterGrid.innerHTML = visible.map((player) => {
    const selected = selectedPlayers.some((entry) => entry.id === player.id);
    const stats = [player.stats.speed, player.stats.threePoint, player.stats.dunk, player.stats.defense];
    return `
      <button class="player-card ${selected ? 'selected' : ''}" data-player-id="${player.id}" type="button" aria-pressed="${selected}">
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
      openPlayerEditor(player);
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
  renderRoster();
  renderLineup();
  startButton.disabled = selectedPlayers.length !== 3;
  hint.textContent = selectedPlayers.length === 3
    ? '선발 구성 완료! 경기 시작 준비 끝!'
    : '선수를 ' + (3 - selectedPlayers.length) + '명 더 선택해 주세요.';
}

const skinSwatchColors: Record<SkinTone, string> = {
  light: '#f5d0b1', tan: '#e0ac69', medium: '#c68b59', brown: '#8d5524', dark: '#523218'
};
document.querySelectorAll<HTMLButtonElement>('[data-skin-tone]').forEach((button) => {
  const tone = button.dataset.skinTone as SkinTone;
  button.style.backgroundColor = skinSwatchColors[tone];
  button.addEventListener('click', () => {
    if (!editingPlayer) return;
    editingPlayer.appearance.skinTone = tone;
    refreshPlayerEditor();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-hair-color]').forEach((button) => {
  button.style.backgroundColor = button.dataset.hairColor ?? '#201e26';
  button.addEventListener('click', () => {
    if (!editingPlayer || !button.dataset.hairColor) return;
    editingPlayer.appearance.hairColor = button.dataset.hairColor;
    refreshPlayerEditor();
  });
});
editorNumber.addEventListener('change', () => {
  if (!editingPlayer) return;
  const parsed = Number.parseInt(editorNumber.value, 10);
  if (!Number.isFinite(parsed)) return;
  editingPlayer.number = Math.max(0, Math.min(99, parsed));
  refreshPlayerEditor();
  renderLobby();
  refreshPlayerEditor();
});
editorPosition.addEventListener('change', () => {
  if (!editingPlayer) return;
  editingPlayer.position = editorPosition.value as Position;
  refreshPlayerEditor();
  renderLobby();
  refreshPlayerEditor();
});
editorHeight.addEventListener('input', () => {
  if (!editingPlayer) return;
  editingPlayer.appearance.heightScale = Number(editorHeight.value);
  refreshPlayerEditor();
});
editorHairStyle.addEventListener('change', () => {
  if (!editingPlayer) return;
  editingPlayer.appearance.hairStyle = editorHairStyle.value as HairStyle;
  refreshPlayerEditor();
});
editorBeard.addEventListener('change', () => {
  if (!editingPlayer) return;
  editingPlayer.appearance.beardStyle = editorBeard.value as BeardStyle;
  refreshPlayerEditor();
});
editorPickButton.addEventListener('click', () => {
  if (!editingPlayer) return;
  const existing = selectedPlayers.findIndex((entry) => entry.id === editingPlayer!.id);
  if (existing >= 0) selectedPlayers.splice(existing, 1);
  else if (selectedPlayers.length < 3) selectedPlayers.push(editingPlayer);
  else {
    editorHint.textContent = '라인업은 최대 3명입니다. 먼저 한 명을 제외하세요.';
    return;
  }
  renderLobby();
  refreshPlayerEditor();
});
editorCloseButton.addEventListener('click', closePlayerEditor);
playerEditor.addEventListener('click', (event) => {
  if (event.target === playerEditor) closePlayerEditor();
});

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
