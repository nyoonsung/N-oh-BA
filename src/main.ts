import './style.css';
import { FIXED_DT } from './constants';
import { PLAYERS, STARTER_PLAYERS, findPlayer, type PlayerProfile, type Position } from './players';
import {
  DRAW_COST, DUPLICATE_REFUND, MATCH_REWARD, RARITY_LABEL, RARITY_ODDS, awardMatchGold, canDraw, drawPlayer,
  getGold, getOwnedPlayers, getSavedLineup, ownedCount, poolSize, rarityOf, saveLineup, totalPlayerCount, type DrawResult
} from './progress';
import { localizePlayerName } from './localization';
import { drawPlayerPortrait } from './player-sprite';
import { prewarmPlayerSprites, trimPlayerSpriteCache } from './pixel-sprite';
import { GameEngine, type GameInput, type MatchResult } from './game';
import { renderGame, setControlHintMode } from './renderer';
import { unlockAudio } from './audio';
import { ApiError, apiRequest, getProfile, hasAdminAccess, hasStoredToken, isLoggedIn, login, logout, register, restoreSession, serverAvailable } from './account';
import { beginMatch, getLeagueCareer, saveLeagueCareer, useAccountSave, type SaveData } from './progress';
import { AI_LEVELS, NBA_TEAMS, getTeam, getTeamRoster, getCurrentLeagueRound, getLeagueOpponent, startLeagueSeason, startNextLeagueSeason, applyLeagueResult, type LeagueCareer, type Conference } from './league';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('앱을 표시할 #app 요소를 찾을 수 없습니다.');

app.innerHTML = `
  <div class="arcade-shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark">NB</div>
        <div><h1>N-OH-BA</h1><p>풀코트 아케이드 · 3대3</p></div>
      </div>
      <div class="topbar-right">
        <div class="topbar-tag">픽셀 농구<br>2026 · 코트를 누벼라</div>
        <div class="account-box" id="account-box" hidden>
          <span class="account-name" id="account-name">게스트</span>
          <button class="hud-btn" id="account-btn" type="button">로그인</button>
          <button class="hud-btn gm-open-btn" id="gm-open-btn" type="button" hidden>GM 관리</button>
        </div>
      </div>
    </header>

    <section id="lobby-screen" class="screen active">
      <div class="mode-switch">
        <div class="mode-switch-copy"><span>GAME MODES</span><strong>경기 모드 선택</strong></div>
        <div class="mode-switch-buttons">
          <button class="mode-switch-btn active" id="practice-mode-btn" type="button"><b>연습 경기</b><small>AI와 자유롭게 플레이</small></button>
          <button class="mode-switch-btn" id="league-mode-btn" type="button"><b>리그 모드</b><small>NBA 30개 구단 · 시즌 도전</small></button>
        </div>
      </div>
      <div class="player-select-window">
        <header class="player-select-header">
          <div>
            <p>PRACTICE MATCH / 자유 경기</p>
            <h2>연습 경기</h2>
          </div>
          <div class="player-select-header-right">
            <span>홈팀 <b class="red-dot"></b></span>
            <span>원정팀 <b class="blue-dot"></b></span>
            <div class="gold-chip" title="경기를 끝낼 때마다 골드를 받습니다 (승리 ${MATCH_REWARD.win} · 무승부 ${MATCH_REWARD.draw} · 패배 ${MATCH_REWARD.loss})">
              <b class="coin" aria-hidden="true"></b><span id="gold-amount">0</span><small>G</small>
            </div>
            <button class="arcade-btn draw-btn" id="draw-btn" type="button">선수 뽑기 · ${DRAW_COST}G</button>
          </div>
        </header>

        <div class="player-select-layout">
          <aside class="player-focus-panel">
            <div class="focus-panel-heading"><span>선수 미리보기</span><span>PLAYER PROFILE</span></div>
            <div class="player-focus-main">
              <div class="player-focus-art">
                <canvas id="focus-player-canvas" width="176" height="210"></canvas>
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
              <div><p>MY ROSTER / 보유 선수</p><h3>선수 명단</h3></div>
              <span id="roster-count">보유 3 / 103</span>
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
            <p class="roster-tip" id="roster-tip"></p>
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


    <section id="league-screen" class="screen league-screen">
      <div class="league-shell">
        <header class="league-heading">
          <div><p>NBA FRANCHISE MODE / 2026-27</p><h2>NBA 리그 모드</h2><span>30개 구단 · 동부 / 서부 콘퍼런스 · 14경기 정규시즌</span></div>
          <button class="hud-btn" id="league-back-btn" type="button">연습 경기로</button>
        </header>
        <div id="league-team-select" class="league-team-select">
          <div class="league-section-heading"><div><p>CHOOSE YOUR FRANCHISE</p><h3>응원하는 구단을 선택하세요</h3><span>선택한 구단의 콘퍼런스에서 한 시즌을 치릅니다.</span></div></div>
          <div class="league-conference-tabs"><button class="tab active" id="league-east-btn" type="button">동부 콘퍼런스</button><button class="tab" id="league-west-btn" type="button">서부 콘퍼런스</button></div>
          <div id="league-team-grid" class="league-team-grid"></div>
        </div>
        <div id="league-dashboard" class="league-dashboard" hidden>
          <div id="league-team-banner" class="league-team-banner"></div>
          <div id="league-metrics" class="league-metrics"></div>
          <div class="league-main-grid">
            <section class="league-panel league-standings-panel">
              <div class="league-panel-heading"><div><p>CONFERENCE STANDINGS</p><h3>콘퍼런스 순위</h3></div><span>상위 6팀 직행 · 7~10위 플레이인</span></div>
              <div class="league-table-wrap"><table class="league-table"><thead><tr><th>순위</th><th>구단</th><th>승</th><th>패</th><th>득실</th></tr></thead><tbody id="league-standings-body"></tbody></table></div>
            </section>
            <section class="league-panel league-roster-panel">
              <div class="league-panel-heading"><div><p>ACTIVE FRANCHISE LINEUP</p><h3>우리 팀 현역 라인업</h3></div></div>
              <div id="league-roster-list" class="league-roster-list"></div>
              <p class="league-roster-note">현역 선수 구성은 2026-27 NBA 구단 로스터를 기준으로 반영합니다.</p>
            </section>
          </div>
          <section class="league-panel league-schedule-panel">
            <div class="league-panel-heading"><div><p>SEASON / POSTSEASON</p><h3 id="league-schedule-title">시즌 일정</h3></div><span id="league-schedule-count"></span></div>
            <div id="league-schedule-list" class="league-schedule-list"></div>
          </section>
          <div class="league-action-bar">
            <p id="league-action-note">다음 상대가 준비되어 있습니다.</p>
            <button class="arcade-btn" id="league-action-btn" type="button">다음 경기 시작</button>
          </div>
        </div>
      </div>
    </section>

    <section id="game-screen" class="screen game-screen">
      <div class="game-topline" id="game-topline">
        <div class="game-topline-text">
          <h2>코트 01 / 네온 체육관</h2>
          <span>2쿼터 · 쿼터당 2분 · 공격 제한 시간 24초</span>
        </div>
        <div class="game-topline-actions">
          <button class="hud-btn" id="fullscreen-btn" type="button" hidden>전체화면</button>
          <button class="hud-btn" id="pause-btn" type="button">일시정지</button>
        </div>
      </div>
      <div class="stage-wrap" id="stage-wrap">
        <div class="game-stage" id="game-stage">
          <canvas id="game-canvas" width="640" height="360" aria-label="N-oh-BA 픽셀 아케이드 농구 게임"></canvas>
          <div id="pause-overlay" class="result-overlay pause-overlay" hidden>
            <div class="result-card pause-card">
              <div class="result-label">일시정지 / PAUSED</div>
              <h2 class="result-winner">잠시 멈췄습니다</h2>
              <div class="result-actions">
                <button class="arcade-btn" id="resume-btn" type="button">계속하기</button>
                <button class="arcade-btn secondary" id="restart-btn" type="button">처음부터 다시</button>
                <button class="arcade-btn secondary" id="quit-btn" type="button">선수 다시 선택</button>
              </div>
            </div>
          </div>
          <div id="result-overlay" class="result-overlay" hidden></div>
        </div>
      </div>
      <div class="touch-controls" id="touch-controls" aria-label="터치 게임 조작">
        <div class="touch-stick" id="touch-stick" aria-label="이동 조이스틱: 끌어서 이동, 끝까지 밀면 질주">
          <div class="stick-base" id="stick-base">
            <div class="stick-knob" id="stick-knob"></div>
          </div>
          <span class="stick-caption">끝까지 밀면 질주</span>
        </div>
        <div class="touch-actions">
          <button class="touch-key switch" type="button" data-touch-key="c" aria-label="선수 교체"><b>교체</b></button>
          <button class="touch-key turbo" type="button" data-touch-key="shift" aria-label="질주"><b>질주</b></button>
          <button class="touch-key pass" type="button" data-touch-key="z" aria-label="패스 또는 스틸"><b id="touch-pass-label">패스</b></button>
          <button class="touch-key shoot" type="button" data-touch-key="x" aria-label="슛 또는 블록"><b id="touch-shoot-label">슛</b><small id="touch-shoot-sub">누르고 떼기</small></button>
        </div>
      </div>
      <div class="controls-bar">
        <span><b class="keycap">↑ ↓ ← →</b> 이동</span>
        <span><b class="keycap">SHIFT</b> 질주</span>
        <span><b class="keycap">Z</b> 패스 / 스틸</span>
        <span><b class="keycap">X</b> 누르기: 게이지 · 놓기: 슛</span>
        <span><b class="keycap">C</b> 선수 교체</span>
        <span><b class="keycap">ESC</b> 일시정지</span>
      </div>
    </section>

    <div class="footer-note">N-OH-BA • 2.5D 픽셀 코트 • 버저가 울릴 때까지</div>

    <div id="account-overlay" class="draw-overlay" hidden>
      <form class="draw-card account-card" id="account-form" novalidate>
        <div class="result-label">ACCOUNT / 계정</div>
        <h2 class="account-title">N-OH-BA</h2>
        <div class="account-tabs" role="tablist">
          <button class="tab active" type="button" data-account-mode="login">로그인</button>
          <button class="tab" type="button" data-account-mode="register">회원가입</button>
        </div>
        <label class="account-field"><span>아이디</span>
          <input id="account-username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="16" required />
        </label>
        <label class="account-field"><span>비밀번호</span>
          <input id="account-password" name="password" type="password" autocomplete="current-password" maxlength="64" required />
        </label>
        <label class="account-field" id="account-nickname-field" hidden><span>닉네임 (순위표에 표시)</span>
          <input id="account-nickname" name="nickname" maxlength="12" />
        </label>
        <p class="account-note" id="account-note">로그인하면 골드와 선수가 계정에 저장되어 어느 기기에서든 이어서 할 수 있어요.</p>
        <p class="account-error" id="account-error" role="alert"></p>
        <div class="result-actions">
          <button class="arcade-btn" id="account-submit" type="submit">로그인</button>
          <button class="arcade-btn secondary" id="account-cancel" type="button">닫기</button>
        </div>
      </form>
    </div>

    <div id="gm-overlay" class="draw-overlay gm-overlay" hidden>
      <section class="draw-card gm-card" role="dialog" aria-modal="true" aria-labelledby="gm-title">
        <header class="gm-header">
          <div><p class="result-label">ADMIN CONTROL / SERVER VERIFIED</p><h2 id="gm-title">GM 관리 센터</h2><p class="gm-subtitle">등록 계정 · 선수 보유 현황 · 골드 관리</p></div>
          <button class="hud-btn" id="gm-close-btn" type="button" aria-label="GM 창 닫기">닫기 ×</button>
        </header>
        <div class="gm-layout">
          <aside class="gm-account-panel">
            <form id="gm-search-form" class="gm-search-form">
              <label for="gm-search">플레이어 계정 검색</label>
              <div><input id="gm-search" type="search" maxlength="40" placeholder="아이디 또는 닉네임" autocomplete="off"><button class="arcade-btn secondary" type="submit">검색</button></div>
            </form>
            <div class="gm-account-count" id="gm-account-count">계정 목록을 불러오는 중...</div>
            <div class="gm-account-list" id="gm-account-list"><p class="gm-empty">계정 목록을 불러오는 중...</p></div>
          </aside>
          <section class="gm-detail-panel" id="gm-detail-panel" hidden>
            <div class="gm-selected-heading">
              <div><span class="gm-eyebrow">SELECTED ACCOUNT</span><h3 id="gm-selected-name">계정</h3><p id="gm-selected-meta"></p></div>
              <div class="gm-balance"><small>보유 골드</small><strong id="gm-current-gold">0 G</strong><small id="gm-owned-count">선수 0명</small></div>
            </div>
            <section class="gm-section">
              <h4>재화 관리</h4>
              <p>입력한 금액을 지급하거나 회수하고, 보유량을 직접 설정할 수 있습니다.</p>
              <div class="gm-gold-controls">
                <label for="gm-gold-amount">골드 수량</label>
                <input id="gm-gold-amount" type="number" min="0" step="1" inputmode="numeric" placeholder="예: 100000">
                <div class="gm-action-row">
                  <button class="arcade-btn" id="gm-gold-add" type="button">골드 지급 +</button>
                  <button class="arcade-btn secondary" id="gm-gold-subtract" type="button">골드 회수 −</button>
                  <button class="arcade-btn secondary" id="gm-gold-set" type="button">보유량 설정</button>
                </div>
              </div>
            </section>
            <section class="gm-section">
              <h4>선수 관리</h4>
              <p>선수 이름이나 포지션을 검색해 계정에 지급할 수 있습니다. 보유 선수는 아래 목록에서 회수할 수 있습니다.</p>
              <label class="gm-player-search-label" for="gm-player-search">선수 검색</label>
              <input id="gm-player-search" type="search" maxlength="50" autocomplete="off" placeholder="예: 스테픈 커리 / S. Curry / PG">
              <div class="gm-player-choices" id="gm-player-choices"><p class="gm-empty">선수 이름을 검색해 주세요.</p></div>
              <h5>현재 보유 선수</h5>
              <div class="gm-owned-list" id="gm-owned-list"></div>
            </section>
            <p class="gm-status" id="gm-status" role="status" aria-live="polite"></p>
          </section>
          <section class="gm-detail-empty" id="gm-detail-empty"><strong>관리할 계정을 선택하세요.</strong><span>왼쪽 목록에서 계정을 선택하면 선수와 재화를 관리할 수 있습니다.</span></section>
        </div>
        <footer class="gm-footer"><span>모든 변경 사항은 서버 저장 데이터에 즉시 반영됩니다.</span><span>GM 전용 권한 확인됨</span></footer>
      </section>
    </div>

    <div id="draw-overlay" class="draw-overlay" hidden>
      <div class="draw-card" role="dialog" aria-modal="true" aria-labelledby="draw-name">
        <div class="result-label">PLAYER DRAW / 선수 뽑기</div>
        <button class="draw-reveal" id="draw-reveal" type="button" data-rarity="common" aria-label="카드 열기">
          <span class="draw-back" aria-hidden="true">?</span>
          <span class="draw-front">
            <span class="draw-rarity" id="draw-rarity">일반</span>
            <canvas id="draw-canvas" width="176" height="210"></canvas>
            <strong id="draw-name">선수</strong>
            <span class="draw-meta" id="draw-meta"></span>
            <span class="draw-stats" id="draw-stats"></span>
            <span class="draw-status" id="draw-status">NEW!</span>
          </span>
        </button>
        <p class="draw-odds" id="draw-odds"></p>
        <div class="result-actions">
          <button class="arcade-btn" id="draw-again-btn" type="button">한 번 더 · ${DRAW_COST}G</button>
          <button class="arcade-btn secondary" id="draw-close-btn" type="button">확인</button>
        </div>
      </div>
    </div>

  </div>
`;

const root = document.documentElement;
const lobbyScreen = document.querySelector<HTMLElement>('#lobby-screen')!;
const leagueScreen = document.querySelector<HTMLElement>('#league-screen')!;
const practiceModeButton = document.querySelector<HTMLButtonElement>('#practice-mode-btn')!;
const leagueModeButton = document.querySelector<HTMLButtonElement>('#league-mode-btn')!;
const leagueTeamSelect = document.querySelector<HTMLDivElement>('#league-team-select')!;
const leagueTeamGrid = document.querySelector<HTMLDivElement>('#league-team-grid')!;
const leagueDashboard = document.querySelector<HTMLDivElement>('#league-dashboard')!;
const leagueTeamBanner = document.querySelector<HTMLDivElement>('#league-team-banner')!;
const leagueMetrics = document.querySelector<HTMLDivElement>('#league-metrics')!;
const leagueStandingsBody = document.querySelector<HTMLTableSectionElement>('#league-standings-body')!;
const leagueRosterList = document.querySelector<HTMLDivElement>('#league-roster-list')!;
const leagueScheduleTitle = document.querySelector<HTMLHeadingElement>('#league-schedule-title')!;
const leagueScheduleCount = document.querySelector<HTMLElement>('#league-schedule-count')!;
const leagueScheduleList = document.querySelector<HTMLDivElement>('#league-schedule-list')!;
const leagueActionNote = document.querySelector<HTMLParagraphElement>('#league-action-note')!;
const leagueActionButton = document.querySelector<HTMLButtonElement>('#league-action-btn')!;
let leagueCareer: LeagueCareer = getLeagueCareer();
let leagueConferenceFilter: Conference = 'Eastern';
let matchMode: 'practice' | 'league' = 'practice';
let currentLeagueOpponentId: string | null = null;
const gameScreen = document.querySelector<HTMLElement>('#game-screen')!;
const rosterGrid = document.querySelector<HTMLDivElement>('#roster-grid')!;
const lineupList = document.querySelector<HTMLDivElement>('#lineup-list')!;
const rosterCount = document.querySelector<HTMLDivElement>('#roster-count')!;
const pickCount = document.querySelector<HTMLSpanElement>('#pick-count')!;
const hint = document.querySelector<HTMLParagraphElement>('#selection-hint')!;
const startButton = document.querySelector<HTMLButtonElement>('#start-btn')!;
const randomButton = document.querySelector<HTMLButtonElement>('#random-btn')!;
const resultOverlay = document.querySelector<HTMLDivElement>('#result-overlay')!;
const pauseOverlay = document.querySelector<HTMLDivElement>('#pause-overlay')!;
const pauseButton = document.querySelector<HTMLButtonElement>('#pause-btn')!;
const fullscreenButton = document.querySelector<HTMLButtonElement>('#fullscreen-btn')!;
const gameTopline = document.querySelector<HTMLDivElement>('#game-topline')!;
const stageWrap = document.querySelector<HTMLDivElement>('#stage-wrap')!;
const gameStage = document.querySelector<HTMLDivElement>('#game-stage')!;
const touchControls = document.querySelector<HTMLDivElement>('#touch-controls')!;
const stickZone = document.querySelector<HTMLDivElement>('#touch-stick')!;
const stickBase = document.querySelector<HTMLDivElement>('#stick-base')!;
const stickKnob = document.querySelector<HTMLDivElement>('#stick-knob')!;
const touchPassLabel = document.querySelector<HTMLElement>('#touch-pass-label')!;
const touchShootLabel = document.querySelector<HTMLElement>('#touch-shoot-label')!;
const touchShootSub = document.querySelector<HTMLElement>('#touch-shoot-sub')!;
const focusPanel = document.querySelector<HTMLElement>('.player-focus-panel')!;
const goldAmount = document.querySelector<HTMLElement>('#gold-amount')!;
const drawButton = document.querySelector<HTMLButtonElement>('#draw-btn')!;
const rosterTip = document.querySelector<HTMLParagraphElement>('#roster-tip')!;
const drawOverlay = document.querySelector<HTMLDivElement>('#draw-overlay')!;
const drawReveal = document.querySelector<HTMLButtonElement>('#draw-reveal')!;
const drawRarity = document.querySelector<HTMLElement>('#draw-rarity')!;
const drawCanvas = document.querySelector<HTMLCanvasElement>('#draw-canvas')!;
const drawName = document.querySelector<HTMLElement>('#draw-name')!;
const drawMeta = document.querySelector<HTMLElement>('#draw-meta')!;
const drawStats = document.querySelector<HTMLElement>('#draw-stats')!;
const drawStatus = document.querySelector<HTMLElement>('#draw-status')!;
const drawOdds = document.querySelector<HTMLParagraphElement>('#draw-odds')!;
const drawAgainButton = document.querySelector<HTMLButtonElement>('#draw-again-btn')!;
const drawCloseButton = document.querySelector<HTMLButtonElement>('#draw-close-btn')!;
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

// The last lineup is restored; a new save starts with the three starters picked.
let selectedPlayers: PlayerProfile[] = getSavedLineup();
let cpuPlayers: PlayerProfile[] = [];
let activePosition: Position | 'ALL' = 'ALL';
let focusedPlayer: PlayerProfile = STARTER_PLAYERS[0];
let game: GameEngine | null = null;
let showResult = false;
let paused = false;
/** Keys held on a hardware keyboard. */
const keys = new Set<string>();
/** Keys held through the on-screen touch buttons. */
const touchHeld = new Set<string>();
/**
 * Edge-triggered presses / releases. They stay queued until a fixed physics
 * step has consumed them, so a quick tap is never lost on a frame that happens
 * to run zero steps (120 Hz ProMotion displays, frame-timing jitter).
 */
const pressed = new Set<string>();
const released = new Set<string>();
let lastFrame = 0;
let accumulator = 0;

const isHeld = (key: string): boolean => keys.has(key) || touchHeld.has(key);
const isGameActive = (): boolean => gameScreen.classList.contains('active');

// ---------------------------------------------------------------------------
// Touch device detection (iPadOS Safari reports a desktop "Macintosh" user
// agent, so feature detection is used instead of user-agent sniffing).

const coarsePointer = window.matchMedia('(any-pointer: coarse)');
let touchMode = false;

function detectTouchDevice(): boolean {
  return navigator.maxTouchPoints > 0 || coarsePointer.matches || 'ontouchstart' in window;
}

function updateControlHints(): void {
  setControlHintMode(touchMode && !root.classList.contains('keyboard-play') ? 'touch' : 'keyboard');
}

function setTouchMode(enabled: boolean): void {
  if (touchMode === enabled) return;
  touchMode = enabled;
  root.classList.toggle('touch-mode', enabled);
  updateControlHints();
  scheduleLayout();
}

/** A hardware keyboard (e.g. Magic Keyboard on an iPad) hides the on-screen pad. */
function setKeyboardPlay(enabled: boolean): void {
  if (root.classList.contains('keyboard-play') === enabled) return;
  root.classList.toggle('keyboard-play', enabled);
  if (enabled) releaseTouchInputs();
  updateControlHints();
  scheduleLayout();
}

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
};
function escapeText(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char] ?? char);
}

function drawMiniPlayer(target: HTMLCanvasElement, player: PlayerProfile, teamIndex = 0): void {
  drawPlayerPortrait(target, player, teamIndex === 1 ? 1 : 0, { framing: 'bust', background: '#d9a86c' });
}

/** Lets WebKit release a discarded canvas' backing store immediately. */
function releaseCanvases(container: HTMLElement): void {
  container.querySelectorAll('canvas').forEach((element) => {
    element.width = 0;
    element.height = 0;
  });
}

function renderFocusedPlayer(): void {
  const player = focusedPlayer;
  drawPlayerPortrait(focusPlayerCanvas, player, 0, { framing: 'full', withBall: true });
  focusPlayerName.textContent = localizePlayerName(player.name);
  focusPositionTag.textContent = player.position + ' · ' + ({
    PG: '포인트 가드', SG: '슈팅 가드', SF: '스몰 포워드', PF: '파워 포워드', C: '센터'
  }[player.position]) + ' · ' + RARITY_LABEL[rarityOf(player)];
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
      <b>${value.toFixed(1)}<small>/10</small></b>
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

/**
 * Builds the roster cards. Only needed when the position filter changes;
 * selection and focus changes just update classes (syncRoster), which keeps
 * taps responsive and avoids re-creating 100 portrait canvases per tap.
 */
function renderRoster(): void {
  const owned = getOwnedPlayers();
  const visible = activePosition === 'ALL' ? owned : owned.filter((player) => player.position === activePosition);
  rosterCount.textContent = '보유 ' + ownedCount() + ' / ' + totalPlayerCount();
  rosterTip.textContent = visible.length === 0
    ? '이 포지션 선수가 아직 없어요. 경기에서 골드를 모아 선수를 뽑아 보세요.'
    : '경기를 끝낼 때마다 골드를 받아요 · 승리 ' + MATCH_REWARD.win + 'G · 무승부 ' + MATCH_REWARD.draw + 'G · 패배 ' + MATCH_REWARD.loss + 'G';
  rosterTip.classList.toggle('empty', visible.length === 0);
  releaseCanvases(rosterGrid);
  rosterGrid.innerHTML = visible.map((player) => {
    const stats = [player.stats.speed, player.stats.threePoint, player.stats.dunk, player.stats.defense];
    const rarity = rarityOf(player);
    return `
      <button class="player-card" data-player-id="${player.id}" data-rarity="${rarity}" type="button" aria-pressed="false">
        <canvas width="48" height="60" data-card-player="${player.id}"></canvas>
        <span class="player-card-info">
          <span class="player-name">${escapeText(localizePlayerName(player.name))}</span>
          <span class="player-meta">#${player.number} <b>${player.position}</b><em class="rarity-badge">${RARITY_LABEL[rarity]}</em></span>
          <span class="player-rating-labels"><i>민첩</i><i>3점</i><i>덩크</i><i>수비</i></span>
          <span class="player-rating">${stats.map((stat) => `<span class="rating-track"><i style="width:${stat * 10}%"></i></span>`).join('')}</span>
        </span>
      </button>`;
  }).join('');
  rosterGrid.querySelectorAll<HTMLCanvasElement>('canvas[data-card-player]').forEach((portrait) => {
    const profile = findPlayer(portrait.dataset.cardPlayer ?? '');
    if (profile) drawMiniPlayer(portrait, profile, 0);
  });
  rosterGrid.scrollTop = 0;
  syncRoster();
}

function syncRoster(): void {
  rosterGrid.querySelectorAll<HTMLButtonElement>('.player-card').forEach((card) => {
    const id = card.dataset.playerId;
    const selected = selectedPlayers.some((entry) => entry.id === id);
    card.classList.toggle('selected', selected);
    card.classList.toggle('focused', focusedPlayer.id === id);
    card.setAttribute('aria-pressed', String(selected));
  });
}

rosterGrid.addEventListener('click', (event) => {
  const card = (event.target as Element).closest<HTMLButtonElement>('.player-card');
  if (!card) return;
  const player = findPlayer(card.dataset.playerId ?? '');
  if (!player) return;
  focusedPlayer = player;
  renderLobby();
  // In the single-column (phone) layout the preview sits above the roster.
  if (window.matchMedia('(max-width: 700px)').matches) {
    const top = focusPanel.getBoundingClientRect().top;
    if (top < 0) focusPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

function renderLineup(): void {
  pickCount.textContent = String(selectedPlayers.length).padStart(2, '0') + ' / 03';
  releaseCanvases(lineupList);
  lineupList.innerHTML = [0, 1, 2].map((index) => {
    const player = selectedPlayers[index];
    if (!player) return '<div class="lineup-card empty">빈 자리</div>';
    return `
      <div class="lineup-card">
        <canvas width="40" height="48" data-lineup-player="${player.id}"></canvas>
        <div><div class="lineup-name">${escapeText(localizePlayerName(player.name))}</div><div class="lineup-detail">#${player.number} / ${player.position}</div></div>
        <button class="remove-pick" type="button" data-remove-player="${player.id}" aria-label="${escapeText(localizePlayerName(player.name))} 선수 제외">×</button>
      </div>`;
  }).join('');
  lineupList.querySelectorAll<HTMLCanvasElement>('canvas[data-lineup-player]').forEach((portrait) => {
    const profile = selectedPlayers.find((player) => player.id === portrait.dataset.lineupPlayer);
    if (profile) drawMiniPlayer(portrait, profile, 0);
  });
}

lineupList.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-remove-player]');
  if (!button) return;
  selectedPlayers = selectedPlayers.filter((player) => player.id !== button.dataset.removePlayer);
  renderLobby();
});

function syncEconomy(): void {
  goldAmount.textContent = getGold().toLocaleString('ko-KR');
  drawButton.disabled = !canDraw();
  drawButton.title = canDraw()
    ? '선수 1명을 뽑습니다 (' + DRAW_COST + '골드)'
    : '골드가 부족합니다. 경기를 끝내면 골드를 받아요.';
  drawAgainButton.disabled = !canDraw();
}

function renderLobby(): void {
  saveLineup(selectedPlayers);
  syncEconomy();
  renderFocusedPlayer();
  syncRoster();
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

function clearInputs(): void {
  keys.clear();
  pressed.clear();
  released.clear();
  releaseTouchInputs();
}

function launchMatch(
  userRoster: PlayerProfile[],
  opponentRoster: PlayerProfile[],
  cpuSkill = 0.62,
  mode: 'practice' | 'league' = 'practice',
  opponentId: string | null = null
): void {
  if (userRoster.length !== 3 || opponentRoster.length !== 3) return;
  void unlockAudio();
  matchMode = mode;
  currentLeagueOpponentId = mode === 'league' ? opponentId : null;
  trimPlayerSpriteCache([
    ...userRoster.map((player) => ({ player, team: 0 as const })),
    ...opponentRoster.map((player) => ({ player, team: 1 as const }))
  ]);
  for (const player of userRoster) prewarmPlayerSprites(player, 0);
  for (const player of opponentRoster) prewarmPlayerSprites(player, 1);
  game = new GameEngine();
  game.start(userRoster, opponentRoster, cpuSkill);
  if (!new URLSearchParams(location.search).has('demo')) beginMatch();
  if (new URLSearchParams(location.search).has('demo')) game.demoMode = true;
  (window as unknown as { __nohba?: GameEngine }).__nohba = game;
  lobbyScreen.classList.remove('active');
  leagueScreen.classList.remove('active');
  gameScreen.classList.add('active');
  document.body.classList.add('in-game');
  resultOverlay.hidden = true;
  gameScreen.classList.remove('overlay-open');
  showResult = false;
  setPaused(false);
  clearInputs();
  lastFrame = 0;
  accumulator = 0;
  lastLabelMode = '';
  const title = gameTopline.querySelector('h2');
  const subtitle = gameTopline.querySelector('span');
  if (mode === 'league' && opponentId) {
    const home = getTeam(leagueCareer.season?.teamId);
    const away = getTeam(opponentId);
    if (title) title.textContent = (home?.name ?? '우리 팀') + ' vs ' + (away?.name ?? '상대 팀');
    if (subtitle) subtitle.textContent = getCurrentLeagueRound(leagueCareer) + ' · ' + (AI_LEVELS[leagueCareer.aiLevel - 1]?.name ?? '초급 1') + ' AI';
  } else {
    if (title) title.textContent = '연습 경기 / 네온 체육관';
    if (subtitle) subtitle.textContent = '쿼터당 2분 · 공격 제한 시간 24초 · 자유롭게 연습';
  }
  layoutStage();
}

function startMatch(): void {
  if (selectedPlayers.length !== 3) return;
  cpuPlayers = cpuPlayers.length === 3 ? cpuPlayers : makeCpuRoster();
  launchMatch(selectedPlayers, cpuPlayers, 0.38, 'practice');
}

function startLeagueMatch(): void {
  leagueCareer = getLeagueCareer();
  const season = leagueCareer.season;
  const home = getTeam(season?.teamId);
  const away = getLeagueOpponent(leagueCareer);
  if (!season || !home || !away) {
    showLeagueScreen();
    return;
  }
  const level = AI_LEVELS[Math.max(0, Math.min(AI_LEVELS.length - 1, leagueCareer.aiLevel - 1))];
  launchMatch(getTeamRoster(home.id), getTeamRoster(away.id), level.skill, 'league', away.id);
}

function showLobby(): void {
  setPaused(false);
  resultOverlay.hidden = true;
  gameScreen.classList.remove('active', 'overlay-open');
  leagueScreen.classList.remove('active');
  lobbyScreen.classList.add('active');
  practiceModeButton.classList.add('active');
  leagueModeButton.classList.remove('active');
  document.body.classList.remove('in-game');
  showResult = false;
  matchMode = 'practice';
  currentLeagueOpponentId = null;
  cpuPlayers = [];
  game = null;
  clearInputs();
  renderLobby();
  layoutStage();
}

function showLeagueScreen(): void {
  setPaused(false);
  resultOverlay.hidden = true;
  gameScreen.classList.remove('active', 'overlay-open');
  lobbyScreen.classList.remove('active');
  leagueScreen.classList.add('active');
  practiceModeButton.classList.remove('active');
  leagueModeButton.classList.add('active');
  document.body.classList.remove('in-game');
  showResult = false;
  game = null;
  clearInputs();
  renderLeagueScreen();
  layoutStage();
}

function renderLeagueScreen(): void {
  leagueCareer = getLeagueCareer();
  const favorite = getTeam(leagueCareer.favoriteTeamId);
  leagueTeamSelect.hidden = !!favorite;
  leagueDashboard.hidden = !favorite;
  if (!favorite) {
    const teams = NBA_TEAMS.filter((team) => team.conference === leagueConferenceFilter);
    leagueTeamGrid.innerHTML = teams.map((team) =>
      '<button class="league-team-card" type="button" data-team-id="' + team.id +
      '" style="--franchise-color:' + team.colors[0] + ';--franchise-accent:' + team.colors[1] + '">' +
      '<span class="league-team-mark">' + team.id + '</span><strong>' + escapeText(team.name) +
      '</strong><small>' + team.division + ' Division</small></button>'
    ).join('');
    return;
  }

  const season = leagueCareer.season;
  const ai = AI_LEVELS[leagueCareer.aiLevel - 1] ?? AI_LEVELS[0];
  const teamRoster = getTeamRoster(favorite.id);
  const userStanding = season?.standings.find((row) => row.teamId === favorite.id);
  const played = season?.fixtures.filter((fixture) => fixture.played).length ?? 0;
  const opponent = getLeagueOpponent(leagueCareer);
  const record = userStanding ? userStanding.wins + '-' + userStanding.losses : '0-0';
  const stageText = season ? getCurrentLeagueRound(leagueCareer) : '시즌 대기';
  const seasonNumber = season?.number ?? (leagueCareer.seasonsPlayed || 1);
  leagueTeamBanner.innerHTML =
    '<div class="league-banner-mark" style="--franchise-color:' + favorite.colors[0] +
    ';--franchise-accent:' + favorite.colors[1] + '">' + favorite.id + '</div>' +
    '<div class="league-banner-copy"><span>' +
    (favorite.conference === 'Eastern' ? 'EASTERN CONFERENCE' : 'WESTERN CONFERENCE') +
    ' · ' + favorite.division.toUpperCase() + ' DIVISION</span><h3>' + escapeText(favorite.name) +
    '</h3><small>' + stageText + ' · 시즌 ' + seasonNumber + '</small></div>' +
    '<div class="league-banner-right"><span>우승 ' + leagueCareer.championships +
    '회</span><b>' + ai.name + '</b><small>AI 난이도</small></div>';
  const playoffLabel = season?.stage === 'playoffs' ? '진출'
    : season?.stage === 'champion' ? '우승'
    : season?.stage === 'eliminated' ? '탈락'
    : season?.stage === 'playIn' ? '플레이인' : '진행 중';
  leagueMetrics.innerHTML =
    '<div class="league-metric"><span>시즌 성적</span><strong>' + record +
    '</strong><small>' + (season?.stage === 'regular' ? played + ' / 14경기' : '정규시즌 기록') + '</small></div>' +
    '<div class="league-metric"><span>AI 단계</span><strong>' + ai.name +
    '</strong><small>우승할 때마다 한 단계 상승</small></div>' +
    '<div class="league-metric"><span>플레이오프</span><strong>' + playoffLabel +
    '</strong><small>상위 6팀 직행 · 7~10위 플레이인</small></div>';

  if (season) {
    const rows = [...season.standings].sort((a, b) => {
      const gamesA = a.wins + a.losses;
      const gamesB = b.wins + b.losses;
      const percentageA = gamesA > 0 ? a.wins / gamesA : 0;
      const percentageB = gamesB > 0 ? b.wins / gamesB : 0;
      return percentageB - percentageA ||
        (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst) ||
        b.pointsFor - a.pointsFor;
    });
    leagueStandingsBody.innerHTML = rows.map((row, index) => {
      const club = getTeam(row.teamId);
      const differential = row.pointsFor - row.pointsAgainst;
      const playoffRange = index < 6 ? 'seed-direct' : index < 10 ? 'seed-playin' : '';
      return '<tr class="' + (row.teamId === favorite.id ? 'user-standing' : '') + ' ' + playoffRange + '">' +
        '<td>' + (index + 1) + '</td><td><b>' + (club?.id ?? row.teamId) + '</b> ' +
        escapeText(club?.name ?? row.teamId) + '</td><td>' + row.wins + '</td><td>' +
        row.losses + '</td><td>' + (differential > 0 ? '+' : '') + differential + '</td></tr>';
    }).join('');
  } else {
    leagueStandingsBody.innerHTML = '<tr><td colspan="5">새 시즌을 시작하면 순위가 표시됩니다.</td></tr>';
  }

  leagueRosterList.innerHTML = teamRoster.map((rosterPlayer, index) =>
    '<div class="league-roster-card"><span>' + (index + 1) + '</span><b>' +
    escapeText(rosterPlayer.name) + '</b><small>#' + rosterPlayer.number + ' · ' +
    rosterPlayer.position + '</small></div>'
  ).join('');

  if (season?.stage === 'regular') {
    leagueScheduleTitle.textContent = '정규시즌 14경기 일정';
    leagueScheduleCount.textContent = played + ' / 14 완료';
    const nextId = season.fixtures.find((item) => !item.played)?.opponentId;
    leagueScheduleList.innerHTML = season.fixtures.map((fixture, index) => {
      const rival = getTeam(fixture.opponentId);
      const isNext = !fixture.played && fixture.opponentId === nextId;
      const result = fixture.played ? (fixture.won ? '승리' : '패배') : isNext ? 'NEXT' : '예정';
      const score = fixture.score ? fixture.score[0] + ' : ' + fixture.score[1] : '—';
      return '<div class="league-fixture ' + (fixture.played ? (fixture.won ? 'won' : 'lost') : '') +
        ' ' + (isNext ? 'next' : '') + '"><span class="fixture-number">' +
        String(index + 1).padStart(2, '0') + '</span><b>' + (rival?.id ?? fixture.opponentId) +
        '</b><strong>' + escapeText(rival?.name ?? fixture.opponentId) + '</strong><span>' +
        score + '</span><em>' + result + '</em></div>';
    }).join('');
  } else if (season?.stage === 'playIn' && season.playIn) {
    leagueScheduleTitle.textContent = '플레이인 토너먼트';
    leagueScheduleCount.textContent = '콘퍼런스 7~10위 결정';
    const games = [
      ['7-8위전', season.playIn.sevenEight],
      ['9-10위전', season.playIn.nineTen],
      ['8번 시드 결정전', season.playIn.eightSeed]
    ] as const;
    leagueScheduleList.innerHTML = games.map(([label, gameInfo]) => {
      if (!gameInfo) return '';
      const a = getTeam(gameInfo.teamAId);
      const b = getTeam(gameInfo.teamBId);
      return '<div class="league-fixture ' + (gameInfo.winnerId ? 'won' : '') +
        '"><span class="fixture-number">PI</span><b>' + (a?.id ?? '') +
        '</b><strong>' + label + ' · ' + escapeText(a?.name ?? '') + ' vs ' +
        escapeText(b?.name ?? '') + '</strong><span>단판</span><em>' +
        (gameInfo.winnerId ? '완료' : '대기') + '</em></div>';
    }).join('');
  } else if (season?.stage === 'playoffs') {
    leagueScheduleTitle.textContent = stageText;
    leagueScheduleCount.textContent = '3전 2선승 · NBA 파이널 5전 3선승';
    leagueScheduleList.innerHTML = season.series.map((series) => {
      const a = getTeam(series.teamAId);
      const b = getTeam(series.teamBId);
      return '<div class="league-fixture ' + (series.winnerId ? 'won' : '') +
        '"><span class="fixture-number">PO</span><b>' + (a?.id ?? '') +
        '</b><strong>' + escapeText(a?.name ?? '') + ' vs ' + escapeText(b?.name ?? '') +
        '</strong><span>' + series.winsA + ' : ' + series.winsB + '</span><em>' +
        (series.winnerId ? '종료' : '진행 중') + '</em></div>';
    }).join('');
  } else {
    leagueScheduleTitle.textContent = season?.stage === 'champion' ? '시즌 우승'
      : season?.stage === 'eliminated' ? '시즌 종료' : '시즌 준비';
    leagueScheduleCount.textContent = season?.stage === 'champion' ? '챔피언' : '';
    leagueScheduleList.innerHTML = '<div class="league-season-message">' +
      (season?.stage === 'champion'
        ? 'NBA 챔피언에 등극했습니다! AI 난이도가 상승했습니다.'
        : season?.stage === 'eliminated'
          ? '이번 시즌은 여기서 종료됩니다. 다음 시즌에 다시 도전하세요.'
          : '새 시즌을 시작하면 정규시즌 일정이 생성됩니다.') +
      '</div>';
  }

  if (season && ['regular','playIn','playoffs'].includes(season.stage) && opponent) {
    leagueActionButton.disabled = false;
    leagueActionButton.dataset.action = 'play';
    leagueActionButton.textContent = getCurrentLeagueRound(leagueCareer) + ' · ' + opponent.name + ' 경기 시작';
    leagueActionNote.textContent = '상대 구단의 현역 3인 라인업과 현재 AI 단계가 적용됩니다.';
  } else {
    leagueActionButton.disabled = false;
    leagueActionButton.dataset.action = 'new-season';
    leagueActionButton.textContent = season ? '다음 시즌 시작' : '정규시즌 시작';
    leagueActionNote.textContent = season?.stage === 'champion'
      ? '우승을 달성했습니다. 더 높은 AI 단계에서 새 시즌을 시작하세요.'
      : season?.stage === 'eliminated'
        ? '새 시즌에서 다시 플레이오프 진출을 노려보세요.'
        : '14경기 정규시즌을 시작합니다.';
  }
}

function startSelectedFranchise(teamId: string): void {
  leagueCareer = startLeagueSeason(leagueCareer, teamId);
  void saveLeagueCareer(leagueCareer).catch((error: unknown) => {
    leagueActionNote.textContent = '리그 저장에 실패했습니다: ' + (error instanceof Error ? error.message : '서버 오류');
  });
  renderLeagueScreen();
}

function startOrContinueLeague(): void {
  if (leagueActionButton.dataset.action === 'play') {
    startLeagueMatch();
    return;
  }
  leagueCareer = startNextLeagueSeason(leagueCareer);
  void saveLeagueCareer(leagueCareer).catch((error: unknown) => {
    leagueActionNote.textContent = '리그 저장에 실패했습니다: ' + (error instanceof Error ? error.message : '서버 오류');
  });
  renderLeagueScreen();
}

practiceModeButton.addEventListener('click', showLobby);
leagueModeButton.addEventListener('click', showLeagueScreen);
document.querySelector<HTMLButtonElement>('#league-back-btn')!.addEventListener('click', showLobby);
document.querySelector<HTMLButtonElement>('#league-east-btn')!.addEventListener('click', () => {
  leagueConferenceFilter = 'Eastern';
  document.querySelector<HTMLButtonElement>('#league-east-btn')!.classList.add('active');
  document.querySelector<HTMLButtonElement>('#league-west-btn')!.classList.remove('active');
  renderLeagueScreen();
});
document.querySelector<HTMLButtonElement>('#league-west-btn')!.addEventListener('click', () => {
  leagueConferenceFilter = 'Western';
  document.querySelector<HTMLButtonElement>('#league-west-btn')!.classList.add('active');
  document.querySelector<HTMLButtonElement>('#league-east-btn')!.classList.remove('active');
  renderLeagueScreen();
});
leagueTeamGrid.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-team-id]');
  if (button?.dataset.teamId) startSelectedFranchise(button.dataset.teamId);
});
leagueActionButton.addEventListener('click', startOrContinueLeague);

function formatTeam(team: number): string {
  if (matchMode === 'league') {
    const teamId = team === 0 ? leagueCareer.season?.teamId : currentLeagueOpponentId;
    return getTeam(teamId)?.name ?? (team === 0 ? '우리 팀' : '상대 팀');
  }
  return team === 0 ? '홈팀' : '원정팀';
}

function renderResult(result: MatchResult): void {
  if (showResult) return;
  showResult = true;
  setPaused(false);
  releaseTouchInputs();
  const demo = game?.demoMode ?? false;
  let leagueMessage = '';
  let leagueSavePromise: Promise<void> = Promise.resolve();
  if (!demo && matchMode === 'league') {
    const progress = applyLeagueResult(leagueCareer, result.score);
    leagueCareer = progress.career;
    leagueMessage = progress.message;
    if (progress.recorded) {
      leagueSavePromise = saveLeagueCareer(leagueCareer).catch((error: unknown) => {
        leagueMessage += ' · 저장 실패: ' + (error instanceof Error ? error.message : '서버 오류');
      });
    }
  }
  const winnerText = result.winner === 'draw' ? '무승부' : result.winner === 0 ? '승리했습니다!' : '원정팀이 승리했습니다!';
  const rewardHtml = demo ? '' : `
      <div class="reward-box" id="reward-box">
        <b class="coin" aria-hidden="true"></b>
        <strong>골드 지급 중…</strong>
      </div>`;
  if (!demo) {
    const outcome = result.winner === 'draw' ? 'draw' : result.winner === 0 ? 'win' : 'loss';
    void leagueSavePromise.then(() => awardMatchGold(outcome)).then((reward) => {
      const box = document.querySelector<HTMLDivElement>('#reward-box');
      if (!box) return;
      box.innerHTML = `<b class="coin" aria-hidden="true"></b><strong>+${reward} 골드</strong>
        <span>보유 ${getGold().toLocaleString('ko-KR')}G${canDraw() ? ' · 선수 뽑기 가능!' : ' · 뽑기까지 ' + (DRAW_COST - getGold()) + 'G'}</span>`;
    }).catch((error: unknown) => {
      const box = document.querySelector<HTMLDivElement>('#reward-box');
      if (box) box.innerHTML = `<strong>골드를 받지 못했어요</strong><span>${escapeText(error instanceof Error ? error.message : '')}</span>`;
    });
  }
  const rows = result.players.map((player) => `
    <tr class="${player.team === 0 ? 'user-team' : 'cpu-team'}">
      <td>${formatTeam(player.team)} · #${player.number} ${escapeText(localizePlayerName(player.name))}</td>
      <td>${player.box.points}</td><td>${player.box.rebounds}</td><td>${player.box.assists}</td><td>${player.box.steals}</td><td>${player.box.blocks}</td>
    </tr>`).join('');
  const leagueSeasonDone = matchMode === 'league' &&
    (leagueCareer.season?.stage === 'champion' || leagueCareer.season?.stage === 'eliminated');
  resultOverlay.innerHTML = `
    <div class="result-card">
      <div class="result-label">경기 종료 / 최종 결과</div>
      <div class="result-score">
        <strong style="color:#ff8b89">${result.score[0]}</strong><span>—</span><strong style="color:#8fc4ff">${result.score[1]}</strong>
      </div>
      <h2 class="result-winner">${winnerText}</h2>${matchMode === "league" ? '<p class="league-result-note">' + escapeText(leagueMessage) + '</p>' : ''}${rewardHtml}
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
        <button class="arcade-btn" id="rematch-btn" type="button">${leagueSeasonDone ? "리그 일정 / 다음 시즌" : matchMode === "league" ? "다음 경기" : "다시 경기"}</button>
        <button class="arcade-btn secondary" id="roster-btn" type="button">${matchMode === "league" ? "리그 일정" : "선수 다시 선택"}</button>
      </div>
    </div>`;
  resultOverlay.hidden = false;
  gameScreen.classList.add('overlay-open');
  pauseButton.disabled = true;
  document.querySelector<HTMLButtonElement>('#rematch-btn')?.addEventListener('click', () => {
    if (matchMode !== 'league') { startMatch(); return; }
    if (leagueSeasonDone) { showLeagueScreen(); return; }
    startLeagueMatch();
  });
  document.querySelector<HTMLButtonElement>('#roster-btn')?.addEventListener('click', () => matchMode === 'league' ? showLeagueScreen() : showLobby());
}

document.querySelectorAll<HTMLButtonElement>('[data-position]').forEach((button) => {
  button.addEventListener('click', () => {
    activePosition = button.dataset.position as Position | 'ALL';
    document.querySelectorAll('[data-position]').forEach((tab) => tab.classList.toggle('active', tab === button));
    renderRoster();
  });
});

randomButton.addEventListener('click', () => {
  selectedPlayers = randomSelection(getOwnedPlayers(), 3);
  focusedPlayer = selectedPlayers[0] ?? STARTER_PLAYERS[0];
  cpuPlayers = [];
  renderLobby();
});
startButton.addEventListener('click', startMatch);

// ---------------------------------------------------------------------------
// Player draw

drawOdds.textContent = RARITY_ODDS
  .map(([tier, chance]) => RARITY_LABEL[tier] + ' ' + Math.round(chance * 100) + '% (' + poolSize(tier) + '명)')
  .join(' · ') + ' — 같은 등급 안에서는 모두 같은 확률 · 중복이면 ' + DUPLICATE_REFUND + 'G 환급';

let lastDraw: DrawResult | null = null;
let revealTimer = 0;

function revealCard(): void {
  window.clearTimeout(revealTimer);
  drawReveal.classList.remove('is-hidden');
  drawReveal.classList.add('is-revealed');
  drawAgainButton.disabled = !canDraw();
  drawCloseButton.disabled = false;
  drawCloseButton.focus({ preventScroll: true });
}

function showDraw(result: DrawResult): void {
  lastDraw = result;
  const { player, rarity, isNew, refund } = result;
  drawReveal.dataset.rarity = rarity;
  drawRarity.textContent = RARITY_LABEL[rarity];
  drawPlayerPortrait(drawCanvas, player, 0, { framing: 'full', withBall: true });
  drawName.textContent = localizePlayerName(player.name);
  drawMeta.textContent = '#' + player.number + ' · ' + player.position;
  drawStats.innerHTML = ([
    ['민첩', player.stats.speed], ['3점', player.stats.threePoint], ['덩크', player.stats.dunk], ['수비', player.stats.defense]
  ] as Array<[string, number]>).map(([label, value]) => `<span><i>${label}</i><b>${value.toFixed(1)}</b></span>`).join('');
  drawStatus.textContent = isNew ? 'NEW! 명단에 추가됨' : '이미 보유 · +' + refund + 'G 환급';
  drawStatus.classList.toggle('duplicate', !isNew);
  drawOverlay.hidden = false;
  drawReveal.classList.remove('is-revealed');
  drawReveal.classList.add('is-hidden');
  drawAgainButton.disabled = true;
  drawCloseButton.disabled = true;
  // Short suspense; tapping the card reveals it right away.
  revealTimer = window.setTimeout(revealCard, rarity === 'legend' ? 1100 : 700);
}

let drawing = false;
async function doDraw(): Promise<void> {
  if (drawing) return;
  drawing = true;
  drawButton.disabled = true;
  drawAgainButton.disabled = true;
  try {
    const result = await drawPlayer();
    syncEconomy();
    if (result) showDraw(result);
  } catch (error) {
    syncEconomy();
    rosterTip.textContent = error instanceof Error ? error.message : '뽑기에 실패했습니다.';
    rosterTip.classList.add('error');
  } finally {
    drawing = false;
  }
}

function closeDraw(): void {
  window.clearTimeout(revealTimer);
  drawOverlay.hidden = true;
  if (lastDraw?.isNew) {
    focusedPlayer = lastDraw.player;
    activePosition = 'ALL';
    document.querySelectorAll('[data-position]').forEach((tab) => tab.classList.toggle('active', (tab as HTMLElement).dataset.position === 'ALL'));
  }
  lastDraw = null;
  renderRoster();
  renderLobby();
  drawButton.focus({ preventScroll: true });
}

drawButton.addEventListener('click', () => { void doDraw(); });
drawAgainButton.addEventListener('click', () => {
  if (lastDraw?.isNew) {
    focusedPlayer = lastDraw.player;
  }
  void doDraw();
});
drawCloseButton.addEventListener('click', closeDraw);
drawReveal.addEventListener('click', () => {
  if (drawReveal.classList.contains('is-hidden')) revealCard();
});
drawOverlay.addEventListener('click', (event) => {
  if (event.target === drawOverlay && drawReveal.classList.contains('is-revealed')) closeDraw();
});
window.addEventListener('keydown', (event) => {
  if (drawOverlay.hidden) return;
  if (event.key === 'Escape') {
    if (drawReveal.classList.contains('is-hidden')) revealCard();
    else closeDraw();
  }
});

// ---------------------------------------------------------------------------
// Pause

function canPause(): boolean {
  return !!game && isGameActive() && game.state === 'playing' && !showResult;
}

function setPaused(value: boolean): void {
  const next = value && canPause();
  paused = next;
  pauseOverlay.hidden = !next;
  gameScreen.classList.toggle('overlay-open', next || !resultOverlay.hidden);
  pauseButton.textContent = next ? '계속하기' : '일시정지';
  pauseButton.setAttribute('aria-pressed', String(next));
  pauseButton.disabled = !next && !canPause();
  clearInputs();
  if (!next) {
    lastFrame = 0;
    accumulator = 0;
  }
}

pauseButton.addEventListener('click', () => setPaused(!paused));
document.querySelector<HTMLButtonElement>('#resume-btn')!.addEventListener('click', () => setPaused(false));
document.querySelector<HTMLButtonElement>('#restart-btn')!.addEventListener('click', () => matchMode === 'league' ? startLeagueMatch() : startMatch());
document.querySelector<HTMLButtonElement>('#quit-btn')!.addEventListener('click', () => matchMode === 'league' ? showLeagueScreen() : showLobby());

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    // Switching apps, opening the iPad app switcher or locking the screen.
    if (canPause()) setPaused(true);
    else clearInputs();
  }
});

// ---------------------------------------------------------------------------
// Keyboard

const GAME_KEYS = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd', 'shift', 'z', 'x', 'c']);

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  const inGame = isGameActive();
  if (inGame && (key === 'escape' || key === 'p')) {
    if (!event.repeat && (paused || canPause())) {
      event.preventDefault();
      setPaused(!paused);
    }
    return;
  }
  if (inGame && ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (inGame && paused) return;
  if (inGame && touchMode && GAME_KEYS.has(key)) setKeyboardPlay(true);
  if (!keys.has(key)) pressed.add(key);
  keys.add(key);
  if (inGame) void unlockAudio();
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (keys.has(key) && !touchHeld.has(key)) released.add(key);
  keys.delete(key);
});
window.addEventListener('blur', () => {
  if (keys.has('x') || keys.has(' ')) { released.add('x'); released.add(' '); }
  keys.clear();
  for (const key of [...pressed]) if (!touchHeld.has(key)) pressed.delete(key);
});

// ---------------------------------------------------------------------------
// Touch buttons

const touchButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-touch-key]')];
const buttonPointers = new Map<HTMLButtonElement, number>();

function releaseTouchButton(button: HTMLButtonElement): void {
  const key = button.dataset.touchKey;
  buttonPointers.delete(button);
  button.classList.remove('pressed');
  if (!key || !touchHeld.has(key)) return;
  touchHeld.delete(key);
  if (!keys.has(key)) released.add(key);
}

for (const button of touchButtons) {
  const key = button.dataset.touchKey;
  if (!key) continue;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (buttonPointers.has(button) || paused) return;
    buttonPointers.set(button, event.pointerId);
    if (!isHeld(key)) pressed.add(key);
    touchHeld.add(key);
    button.classList.add('pressed');
    try { button.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
  });
  const release = (event: PointerEvent) => {
    if (buttonPointers.get(button) !== event.pointerId) return;
    event.preventDefault();
    releaseTouchButton(button);
  };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
  // A long press must never open the iOS callout / context menu.
  button.addEventListener('contextmenu', (event) => event.preventDefault());
}

// ---------------------------------------------------------------------------
// Virtual joystick (analog, any direction; pushing past the rim = sprint)

const STICK_DEAD_ZONE = 0.14;
const STICK_FULL_SPEED = 0.72;
const STICK_SPRINT = 1.08;
const stick = { pointerId: null as number | null, x: 0, y: 0, sprint: false };

function updateStick(clientX: number, clientY: number): void {
  const rect = stickBase.getBoundingClientRect();
  const radius = rect.width / 2;
  if (radius <= 0) return;
  const dx = (clientX - (rect.left + radius)) / radius;
  const dy = (clientY - (rect.top + rect.height / 2)) / radius;
  const dist = Math.hypot(dx, dy);
  if (dist < STICK_DEAD_ZONE) {
    stick.x = 0;
    stick.y = 0;
  } else {
    const magnitude = Math.min(1, (dist - STICK_DEAD_ZONE) / (STICK_FULL_SPEED - STICK_DEAD_ZONE));
    stick.x = dx / dist * magnitude;
    stick.y = dy / dist * magnitude;
  }
  stick.sprint = dist > STICK_SPRINT;
  const travel = Math.max(0, radius - stickKnob.offsetWidth / 2);
  const visual = dist > 0 ? Math.min(dist, 1) / dist : 0;
  stickKnob.style.transform = `translate(${dx * visual * travel}px, ${dy * visual * travel}px)`;
  stickZone.classList.toggle('sprint', stick.sprint);
}

function resetStick(): void {
  stick.pointerId = null;
  stick.x = 0;
  stick.y = 0;
  stick.sprint = false;
  stickKnob.style.transform = '';
  stickZone.classList.remove('active', 'sprint');
}

stickZone.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  if (stick.pointerId !== null || paused) return;
  stick.pointerId = event.pointerId;
  try { stickZone.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
  stickZone.classList.add('active');
  updateStick(event.clientX, event.clientY);
});
stickZone.addEventListener('pointermove', (event) => {
  if (event.pointerId !== stick.pointerId) return;
  event.preventDefault();
  updateStick(event.clientX, event.clientY);
});
const endStick = (event: PointerEvent) => {
  if (event.pointerId !== stick.pointerId) return;
  resetStick();
};
stickZone.addEventListener('pointerup', endStick);
stickZone.addEventListener('pointercancel', endStick);
stickZone.addEventListener('lostpointercapture', endStick);
stickZone.addEventListener('contextmenu', (event) => event.preventDefault());

function releaseTouchInputs(): void {
  for (const button of touchButtons) releaseTouchButton(button);
  touchHeld.clear();
  resetStick();
}

// Context-sensitive labels: shoot / pass on offense, block / steal on defense.
let lastLabelMode = '';
function syncTouchLabels(): void {
  if (!touchMode || !game) return;
  const mode = game.controlledActor?.hasBall ? 'offense' : 'defense';
  if (mode === lastLabelMode) return;
  lastLabelMode = mode;
  touchControls.dataset.mode = mode;
  touchPassLabel.textContent = mode === 'offense' ? '패스' : '스틸';
  touchShootLabel.textContent = mode === 'offense' ? '슛' : '블록';
  touchShootSub.textContent = mode === 'offense' ? '누르고 떼기' : '점프';
}

// Any touch brings the on-screen pad back after keyboard play, and a touch on
// a device that was not detected as touch-capable switches touch mode on.
// (Android tablets in Chrome often request the desktop site, so touch support
// is detected from maxTouchPoints, never from the user agent.)
window.addEventListener('pointerdown', (event) => {
  // Finger or stylus (Galaxy Tab S Pen, Apple Pencil).
  if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
  if (!touchMode) setTouchMode(true);
  setKeyboardPlay(false);
}, { capture: true, passive: true });

// iOS only unlocks Web Audio from touchend / click / keydown, not touchstart,
// and resumes it after interruptions (calls, Siri, app switching).
for (const type of ['touchend', 'click'] as const) {
  window.addEventListener(type, () => {
    if (isGameActive()) void unlockAudio();
  }, { capture: true, passive: true });
}

// Keep pinch-zoom, double-tap zoom, rubber-band scrolling and text selection
// from hijacking the game while a match is on screen.
document.addEventListener('gesturestart', (event) => {
  if (isGameActive()) event.preventDefault();
});
document.addEventListener('touchmove', (event) => {
  if (!isGameActive() || !touchMode) return;
  const target = event.target as Element | null;
  if (target?.closest('.result-card')) return;
  event.preventDefault();
}, { passive: false });
gameScreen.addEventListener('contextmenu', (event) => {
  if (touchMode) event.preventDefault();
});

// ---------------------------------------------------------------------------
// Full-screen and layout

type FullscreenDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
const fsDocument = document as FullscreenDocument;
const isStandalone = window.matchMedia('(display-mode: standalone)').matches
  || window.matchMedia('(display-mode: fullscreen)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const fullscreenSupported = !isStandalone && !!(document.fullscreenEnabled || fsDocument.webkitFullscreenEnabled);
fullscreenButton.hidden = !fullscreenSupported;
root.classList.toggle('standalone', isStandalone);

const fullscreenElement = (): Element | null => document.fullscreenElement ?? fsDocument.webkitFullscreenElement ?? null;

async function toggleFullscreen(): Promise<void> {
  try {
    if (fullscreenElement()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else await fsDocument.webkitExitFullscreen?.();
    } else {
      const target = root as FullscreenElement;
      if (target.requestFullscreen) await target.requestFullscreen();
      else await target.webkitRequestFullscreen?.();
    }
  } catch {
    // The browser refused (e.g. not triggered by a user gesture); ignore.
  }
}

function syncFullscreenButton(): void {
  fullscreenButton.textContent = fullscreenElement() ? '전체화면 종료' : '전체화면';
  scheduleLayout();
}
fullscreenButton.addEventListener('click', () => { void toggleFullscreen(); });
document.addEventListener('fullscreenchange', syncFullscreenButton);
document.addEventListener('webkitfullscreenchange', syncFullscreenButton);

/**
 * On touch devices a match fills the whole viewport. The 16:9 court is fitted
 * inside the space left by the top bar; the pad sits below the court when
 * there is room (portrait iPad), otherwise it floats over the court's corners
 * (landscape iPad / phones).
 */
function layoutStage(): void {
  const immersive = touchMode && isGameActive();
  root.classList.toggle('immersive', immersive);
  if (!immersive) {
    gameStage.style.width = '';
    gameStage.style.height = '';
    gameScreen.classList.remove('controls-below', 'controls-overlay');
    return;
  }
  const padVisible = !root.classList.contains('keyboard-play');
  gameScreen.classList.add('controls-below');
  gameScreen.classList.remove('controls-overlay');
  const padHeight = padVisible ? touchControls.offsetHeight : 0;
  const style = getComputedStyle(gameScreen);
  const px = (value: string): number => {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const contentHeight = gameScreen.clientHeight - px(style.paddingTop) - px(style.paddingBottom)
    - gameTopline.offsetHeight - px(style.rowGap) * (padVisible ? 2 : 1);
  const width = stageWrap.clientWidth;
  const border = gameStage.offsetWidth - canvas.clientWidth || 8;
  const fullWidthHeight = (width - border) * 9 / 16 + border;
  if (padVisible && contentHeight - padHeight < fullWidthHeight * 0.92) {
    gameScreen.classList.remove('controls-below');
    gameScreen.classList.add('controls-overlay');
  }
  const availableWidth = stageWrap.clientWidth;
  const availableHeight = stageWrap.clientHeight;
  const innerWidth = Math.max(160, Math.min(availableWidth - border, (availableHeight - border) * 16 / 9));
  gameStage.style.width = Math.floor(innerWidth + border) + 'px';
  gameStage.style.height = Math.floor(innerWidth * 9 / 16 + border) + 'px';
}

let layoutQueued = false;
function scheduleLayout(): void {
  if (layoutQueued) return;
  layoutQueued = true;
  requestAnimationFrame(() => {
    layoutQueued = false;
    layoutStage();
  });
}
window.addEventListener('resize', scheduleLayout);
window.addEventListener('orientationchange', () => {
  scheduleLayout();
  // iOS reports the final size a little after the rotation event.
  window.setTimeout(scheduleLayout, 300);
});
window.visualViewport?.addEventListener('resize', scheduleLayout);
if ('ResizeObserver' in window) new ResizeObserver(scheduleLayout).observe(gameScreen);

// ---------------------------------------------------------------------------
// Main loop

function getInput(): GameInput {
  const keyX = (isHeld('arrowright') || isHeld('d') ? 1 : 0) - (isHeld('arrowleft') || isHeld('a') ? 1 : 0);
  const keyY = (isHeld('arrowdown') || isHeld('s') ? 1 : 0) - (isHeld('arrowup') || isHeld('w') ? 1 : 0);
  const useStick = stick.pointerId !== null;
  return {
    moveX: useStick ? stick.x : keyX,
    moveY: useStick ? stick.y : keyY,
    turbo: isHeld('shift') || (useStick && stick.sprint),
    passPressed: pressed.has('z'),
    shootPressed: pressed.has('x') || pressed.has(' '),
    shootHeld: isHeld('x') || isHeld(' '),
    shootReleased: released.has('x') || released.has(' '),
    switchPressed: pressed.has('c')
  };
}

function frame(timestamp: number): void {
  requestAnimationFrame(frame);
  if (!lastFrame) lastFrame = timestamp;
  const elapsed = Math.min(0.1, (timestamp - lastFrame) / 1000);
  lastFrame = timestamp;

  if (!game || !isGameActive()) return;
  if (paused) {
    pressed.clear();
    released.clear();
    return;
  }
  accumulator += elapsed;
  let stepped = false;
  while (accumulator >= FIXED_DT) {
    const input = getInput();
    game.update(FIXED_DT, stepped ? {
      ...input, passPressed: false, shootPressed: false, shootReleased: false, switchPressed: false
    } : input);
    stepped = true;
    accumulator -= FIXED_DT;
  }
  if (stepped) {
    pressed.clear();
    released.clear();
  }
  syncTouchLabels();
  renderGame(context!, game);
  if (game.state === 'result' && game.result) renderResult(game.result);
}

// ---------------------------------------------------------------------------
// Accounts

const accountBox = document.querySelector<HTMLDivElement>('#account-box')!;
const accountName = document.querySelector<HTMLSpanElement>('#account-name')!;
const accountButton = document.querySelector<HTMLButtonElement>('#account-btn')!;
const gmOpenButton = document.querySelector<HTMLButtonElement>('#gm-open-btn')!;
const gmOverlay = document.querySelector<HTMLDivElement>('#gm-overlay')!;
const gmCloseButton = document.querySelector<HTMLButtonElement>('#gm-close-btn')!;
const gmSearchForm = document.querySelector<HTMLFormElement>('#gm-search-form')!;
const gmSearch = document.querySelector<HTMLInputElement>('#gm-search')!;
const gmAccountCount = document.querySelector<HTMLElement>('#gm-account-count')!;
const gmAccountList = document.querySelector<HTMLDivElement>('#gm-account-list')!;
const gmDetailPanel = document.querySelector<HTMLElement>('#gm-detail-panel')!;
const gmDetailEmpty = document.querySelector<HTMLElement>('#gm-detail-empty')!;
const gmSelectedName = document.querySelector<HTMLElement>('#gm-selected-name')!;
const gmSelectedMeta = document.querySelector<HTMLElement>('#gm-selected-meta')!;
const gmCurrentGold = document.querySelector<HTMLElement>('#gm-current-gold')!;
const gmOwnedCount = document.querySelector<HTMLElement>('#gm-owned-count')!;
const gmGoldAmount = document.querySelector<HTMLInputElement>('#gm-gold-amount')!;
const gmGoldAdd = document.querySelector<HTMLButtonElement>('#gm-gold-add')!;
const gmGoldSubtract = document.querySelector<HTMLButtonElement>('#gm-gold-subtract')!;
const gmGoldSet = document.querySelector<HTMLButtonElement>('#gm-gold-set')!;
const gmPlayerSearch = document.querySelector<HTMLInputElement>('#gm-player-search')!;
const gmPlayerChoices = document.querySelector<HTMLDivElement>('#gm-player-choices')!;
const gmOwnedList = document.querySelector<HTMLDivElement>('#gm-owned-list')!;
const gmStatus = document.querySelector<HTMLElement>('#gm-status')!;
const accountOverlay = document.querySelector<HTMLDivElement>('#account-overlay')!;
const accountForm = document.querySelector<HTMLFormElement>('#account-form')!;
const accountUsername = document.querySelector<HTMLInputElement>('#account-username')!;
const accountPassword = document.querySelector<HTMLInputElement>('#account-password')!;
const accountNickname = document.querySelector<HTMLInputElement>('#account-nickname')!;
const accountNicknameField = document.querySelector<HTMLLabelElement>('#account-nickname-field')!;
const accountError = document.querySelector<HTMLParagraphElement>('#account-error')!;
const accountSubmit = document.querySelector<HTMLButtonElement>('#account-submit')!;
let accountMode: 'login' | 'register' = 'login';

function setAccountMode(mode: 'login' | 'register'): void {
  accountMode = mode;
  document.querySelectorAll<HTMLButtonElement>('[data-account-mode]').forEach((tab) => tab.classList.toggle('active', tab.dataset.accountMode === mode));
  accountNicknameField.hidden = mode !== 'register';
  accountPassword.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
  accountSubmit.textContent = mode === 'register' ? '가입하고 시작' : '로그인';
  accountError.textContent = '';
}

function syncAccountUi(): void {
  const profile = getProfile();
  gmOpenButton.hidden = !hasAdminAccess();
  accountName.textContent = profile ? profile.nickname : '게스트';
  accountName.title = profile ? '아이디: ' + profile.username : '로그인하지 않으면 이 기기에만 저장돼요';
  accountButton.textContent = isLoggedIn() ? '로그아웃' : '로그인';
}

/** Re-reads the lobby after switching between the guest save and an account save. */
function applySave(save: SaveData | null): void {
  useAccountSave(save);
  leagueCareer = getLeagueCareer();
  selectedPlayers = getSavedLineup();
  focusedPlayer = selectedPlayers[0] ?? STARTER_PLAYERS[0];
  cpuPlayers = [];
  syncAccountUi();
  renderRoster();
  renderLobby();
}

const accountCancel = document.querySelector<HTMLButtonElement>('#account-cancel')!;

/** atStart: the welcome screen shown when the game opens (closing it = play as guest). */
function openAccount(atStart = false): void {
  setAccountMode('login');
  accountCancel.textContent = atStart ? '게스트로 시작' : '닫기';
  accountOverlay.classList.toggle('welcome', atStart);
  accountOverlay.hidden = false;
  accountUsername.focus({ preventScroll: true });
}

accountButton.addEventListener('click', () => {
  if (!isLoggedIn()) { openAccount(); return; }
  void logout().then(() => applySave(null));
});
document.querySelectorAll<HTMLButtonElement>('[data-account-mode]').forEach((tab) => {
  tab.addEventListener('click', () => setAccountMode(tab.dataset.accountMode === 'register' ? 'register' : 'login'));
});
accountCancel.addEventListener('click', () => { accountOverlay.hidden = true; });
accountForm.addEventListener('submit', (event) => {
  event.preventDefault();
  accountError.textContent = '';
  accountSubmit.disabled = true;
  const username = accountUsername.value;
  const password = accountPassword.value;
  const request = accountMode === 'register'
    ? register<SaveData>(username, password, accountNickname.value)
    : login<SaveData>(username, password);
  request.then((session) => {
    accountOverlay.hidden = true;
    accountPassword.value = '';
    applySave(session.save);
  }).catch((error: unknown) => {
    accountError.textContent = error instanceof ApiError || error instanceof Error ? error.message : '로그인하지 못했습니다.';
  }).finally(() => {
    accountSubmit.disabled = false;
  });
});

type GmAccountSummary = {
  username: string; nickname: string; created: number; gold: number; player_count: number; draws: number;
};
type GmAccountDetail = {
  username: string; nickname: string; created: number; gold: number; owned: string[]; draws: number; lineup: string[];
};
type GmAccountListResponse = { accounts: GmAccountSummary[]; total: number; limit: number };
type GmAccountResponse = { account: GmAccountDetail; save: SaveData; changed?: boolean };
let gmSelectedAccount: GmAccountDetail | null = null;
let gmAccountRows: GmAccountSummary[] = [];
const GM_PLAYER_CATALOG = [...STARTER_PLAYERS, ...PLAYERS];

function setGmStatus(message: string, isError = false): void {
  gmStatus.textContent = message;
  gmStatus.classList.toggle('error', isError);
}

function renderGmAccounts(): void {
  if (!gmAccountRows.length) {
    gmAccountList.innerHTML = '<p class="gm-empty">검색 결과가 없습니다.</p>';
    return;
  }
  gmAccountList.innerHTML = gmAccountRows.map((account) => `
    <button class="gm-account-row ${gmSelectedAccount?.username === account.username ? 'active' : ''}" type="button" data-gm-account="${escapeText(account.username)}">
      <span class="gm-account-row-main"><strong>${escapeText(account.nickname)}</strong><small>@${escapeText(account.username)}</small></span>
      <span class="gm-account-row-stats"><b>${account.gold.toLocaleString('ko-KR')} G</b><small>선수 ${account.player_count}명</small></span>
    </button>
  `).join('');
}

async function loadGmAccounts(query = ''): Promise<void> {
  gmAccountCount.textContent = '계정 목록을 불러오는 중...';
  gmAccountList.innerHTML = '<p class="gm-empty">검색 중...</p>';
  try {
    const data = await apiRequest<GmAccountListResponse>('/api/admin/accounts', { query });
    gmAccountRows = data.accounts;
    gmAccountCount.textContent = query
      ? '검색 결과 ' + data.accounts.length + '명 / 전체 일치 ' + data.total + '명'
      : '등록 계정 ' + data.total + '명 · 최근 ' + data.accounts.length + '명 표시';
    renderGmAccounts();
  } catch (error) {
    gmAccountRows = [];
    gmAccountCount.textContent = '계정 목록을 불러오지 못했습니다.';
    gmAccountList.innerHTML = '<p class="gm-empty error">' + escapeText(error instanceof Error ? error.message : '권한을 확인해 주세요.') + '</p>';
  }
}

function renderGmOwnedPlayers(): void {
  if (!gmSelectedAccount) {
    gmOwnedList.innerHTML = '';
    return;
  }
  const ownedPlayers = gmSelectedAccount.owned
    .map((id) => findPlayer(id))
    .filter((player): player is PlayerProfile => !!player);
  gmOwnedList.innerHTML = ownedPlayers.length ? ownedPlayers.map((player) => `
    <div class="gm-owned-row">
      <span><strong>${escapeText(localizePlayerName(player.name))}</strong><small>${player.position} · #${player.number}</small></span>
      ${STARTER_PLAYERS.some((starter) => starter.id === player.id)
        ? '<em>기본</em>'
        : `<button type="button" class="gm-remove-player" data-gm-revoke-player="${escapeText(player.id)}">회수</button>`}
    </div>
  `).join('') : '<p class="gm-empty">보유 선수가 없습니다.</p>';
}

function renderGmPlayerChoices(): void {
  const query = gmPlayerSearch.value.trim().toLowerCase();
  if (!query) {
    gmPlayerChoices.innerHTML = '<p class="gm-empty">선수 이름 또는 포지션을 입력해 검색하세요.</p>';
    return;
  }
  const matches = GM_PLAYER_CATALOG.filter((player) =>
    player.name.toLowerCase().includes(query) ||
    localizePlayerName(player.name).toLowerCase().includes(query) ||
    player.position.toLowerCase() === query
  ).slice(0, 18);
  gmPlayerChoices.innerHTML = matches.length ? matches.map((player) => {
    const owned = !!gmSelectedAccount?.owned.includes(player.id);
    return `
      <div class="gm-player-choice">
        <span><strong>${escapeText(localizePlayerName(player.name))}</strong><small>${player.position} · #${player.number} · 민첩 ${player.stats.speed.toFixed(1)} / 3점 ${player.stats.threePoint.toFixed(1)}</small></span>
        <button type="button" class="gm-grant-player" data-gm-grant-player="${escapeText(player.id)}" ${owned ? 'disabled' : ''}>${owned ? '보유 중' : '선수 지급 +'}</button>
      </div>`;
  }).join('') : '<p class="gm-empty">일치하는 선수가 없습니다.</p>';
}

function renderGmSelectedAccount(): void {
  const account = gmSelectedAccount;
  gmDetailPanel.hidden = !account;
  gmDetailEmpty.hidden = !!account;
  if (!account) return;
  gmSelectedName.textContent = account.nickname + ' (@' + account.username + ')';
  gmSelectedMeta.textContent = '가입일 ' + new Date(account.created).toLocaleDateString('ko-KR') +
    ' · 선수 뽑기 ' + account.draws.toLocaleString('ko-KR') + '회';
  gmCurrentGold.textContent = account.gold.toLocaleString('ko-KR') + ' G';
  gmOwnedCount.textContent = '보유 선수 ' + account.owned.length + '명';
  renderGmOwnedPlayers();
  renderGmPlayerChoices();
  renderGmAccounts();
}

async function selectGmAccount(username: string): Promise<void> {
  setGmStatus('');
  try {
    const data = await apiRequest<GmAccountResponse>('/api/admin/account', { username });
    gmSelectedAccount = data.account;
    renderGmSelectedAccount();
  } catch (error) {
    setGmStatus(error instanceof Error ? error.message : '계정 정보를 불러오지 못했습니다.', true);
  }
}

async function refreshGmAfterMutation(data: GmAccountResponse, successMessage: string): Promise<void> {
  gmSelectedAccount = data.account;
  renderGmSelectedAccount();
  if (getProfile()?.username === data.account.username) applySave(data.save);
  setGmStatus(successMessage);
  await loadGmAccounts(gmSearch.value.trim());
}

async function changeGmPlayer(playerId: string, grant: boolean): Promise<void> {
  if (!gmSelectedAccount) return;
  try {
    const data = await apiRequest<GmAccountResponse>(
      grant ? '/api/admin/player/grant' : '/api/admin/player/revoke',
      { username: gmSelectedAccount.username, playerId }
    );
    const player = findPlayer(playerId);
    await refreshGmAfterMutation(data, data.changed === false
      ? '이미 보유 중인 선수입니다.'
      : (player ? localizePlayerName(player.name) : '선수') + (grant ? ' 지급 완료!' : ' 회수 완료!'));
  } catch (error) {
    setGmStatus(error instanceof Error ? error.message : '선수 변경에 실패했습니다.', true);
  }
}

async function changeGmGold(mode: 'add' | 'subtract' | 'set'): Promise<void> {
  if (!gmSelectedAccount) {
    setGmStatus('먼저 관리할 계정을 선택해 주세요.', true);
    return;
  }
  const amount = Number(gmGoldAmount.value);
  if (!Number.isSafeInteger(amount) || amount < 0 || (mode !== 'set' && amount === 0)) {
    setGmStatus('골드 수량을 0 이상의 정수로 입력해 주세요. 지급·회수는 1 이상이어야 합니다.', true);
    return;
  }
  try {
    const data = await apiRequest<GmAccountResponse>('/api/admin/gold', {
      username: gmSelectedAccount.username, mode, amount
    });
    const message = mode === 'set'
      ? '보유 골드를 ' + amount.toLocaleString('ko-KR') + ' G로 설정했습니다.'
      : amount.toLocaleString('ko-KR') + ' G ' + (mode === 'add' ? '지급' : '회수') + ' 완료!';
    await refreshGmAfterMutation(data, message);
  } catch (error) {
    setGmStatus(error instanceof Error ? error.message : '골드 변경에 실패했습니다.', true);
  }
}

gmOpenButton.addEventListener('click', () => {
  if (!hasAdminAccess()) return;
  gmOverlay.hidden = false;
  gmSelectedAccount = null;
  renderGmSelectedAccount();
  setGmStatus('');
  gmPlayerSearch.value = '';
  void loadGmAccounts();
  gmSearch.focus({ preventScroll: true });
});
gmCloseButton.addEventListener('click', () => { gmOverlay.hidden = true; });
gmOverlay.addEventListener('click', (event) => {
  if (event.target === gmOverlay) gmOverlay.hidden = true;
});
gmSearchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  gmSelectedAccount = null;
  renderGmSelectedAccount();
  void loadGmAccounts(gmSearch.value.trim());
});
gmAccountList.addEventListener('click', (event) => {
  const row = (event.target as Element).closest<HTMLButtonElement>('[data-gm-account]');
  if (row?.dataset.gmAccount) void selectGmAccount(row.dataset.gmAccount);
});
gmPlayerSearch.addEventListener('input', renderGmPlayerChoices);
gmPlayerChoices.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-gm-grant-player]');
  if (button?.dataset.gmGrantPlayer && !button.disabled) void changeGmPlayer(button.dataset.gmGrantPlayer, true);
});
gmOwnedList.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-gm-revoke-player]');
  if (!button?.dataset.gmRevokePlayer) return;
  const player = findPlayer(button.dataset.gmRevokePlayer);
  if (player && window.confirm(localizePlayerName(player.name) + ' 선수를 이 계정에서 회수할까요?')) {
    void changeGmPlayer(player.id, false);
  }
});
gmGoldAdd.addEventListener('click', () => { void changeGmGold('add'); });
gmGoldSubtract.addEventListener('click', () => { void changeGmGold('subtract'); });
gmGoldSet.addEventListener('click', () => { void changeGmGold('set'); });


// The account features exist only where the N-OH-BA server runs (Cloudflare);
// a static mirror such as GitHub Pages keeps the guest-only game.
void serverAvailable().then(async (online) => {
  if (!online) return;
  accountBox.hidden = false;
  syncAccountUi();
  if (hasStoredToken()) {
    const session = await restoreSession<SaveData>();
    if (session) applySave(session.save);
    else syncAccountUi();
  }
  // Not logged in: start with the login screen (guests can skip it).
  if (!isLoggedIn() && !isGameActive()) openAccount(true);
});

setTouchMode(detectTouchDevice());
updateControlHints();
renderRoster();
renderLobby();
requestAnimationFrame(frame);
