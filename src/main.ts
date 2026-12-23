import './style.css';
import { FIXED_DT } from './constants';
import { getShootKeyLabel, mapGameActionKeys, normalizePassKey, type PassKey } from './controls';
import { createFrameLoop } from './frame-loop';
import { estimateServerClockOffsetMs, getPvpServerNowMs } from './pvp-sync';
import { RollbackSession, captureSimulation, restoreSimulation, type EngineSnapshot } from './pvp-rollback';
import { setSfxMuted } from './audio';
import { PLAYERS, STARTER_PLAYERS, findPlayer, type PlayerProfile, type Position } from './players';
import {
  DRAW_COST, DRAW_TEN_COST, MATCH_REWARD, SEASON_AWARD_REWARD_GOLD, RARITY_LABEL, RARITY_ODDS, SELL_PRICE, awardMatchGold, canDraw, drawPlayers,
  getGold, getOwnedPlayers, getCollectedPlayers, isOwned, collectionCount, getSavedLineup, ownedCount, poolSize, rarityOf, sortPlayersByRarity, saveLineup, sellOwnedPlayer, sellOwnedPlayers, totalPlayerCount, type DrawResult
} from './progress';
import { localizePlayerName } from './localization';
import { applyTeamSynergies, getActiveTeamSynergies, getEligibleTeamSynergies, getTeamSynergyProgress, getTeamSynergiesForPlayer, requiresTeamSynergyChoice, TEAM_SYNERGIES, ALL_SYNERGIES } from './synergy';
import { drawPlayerPortrait } from './player-sprite';
import { prewarmPlayerSprites, trimPlayerSpriteCache } from './pixel-sprite';
import { GameEngine, type GameInput, type MatchResult } from './game';
import { swapGameRandomState, withSeededRandom, type RandomState } from './random';
import { COURT_THEMES, drawArenaCourtPreview, drawCourtPreview, getCourtTheme, renderGame, setControlHintMode, setCourtTheme, setArenaTeam, setScoreboardTeams, type CourtThemeId, type ScoreboardTeamInfo } from './renderer';
import { unlockAudio } from './audio';
import { getFranchiseArena } from './franchise-arenas';
import { ApiError, apiRequest, getProfile, getSessionToken, hasStoredToken, isLoggedIn, login, logout, register, restoreSession, serverAvailable } from './account';
import { beginMatch, getLeagueCareer, saveLeagueCareer, useAccountSave, type SaveData } from './progress';
import { AI_LEVELS, NBA_TEAMS, getTeam, getTeamRoster, getTeamUniform, getCurrentLeagueRound, getLeagueOpponent, startLeagueSeason, startNextLeagueSeason, applyLeagueResult, getLeagueVenueTeamId, type LeagueCareer, type Conference, type LeagueAwardPlayer, type LeagueAwardTeam } from './league';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('앱을 표시할 #app 요소를 찾을 수 없습니다.');

const PASS_KEY_STORAGE_KEY = 'n-oh-ba-pass-key';
function readSavedPassKey(): PassKey {
  try {
    return normalizePassKey(window.localStorage.getItem(PASS_KEY_STORAGE_KEY));
  } catch {
    return 'r';
  }
}
let passKey = readSavedPassKey();

const PRACTICE_AI_LEVEL_STORAGE_KEY = 'n-oh-ba-practice-ai-level';
function readPracticeAiLevel(): number {
  try {
    const saved = Number(window.localStorage.getItem(PRACTICE_AI_LEVEL_STORAGE_KEY));
    return Number.isInteger(saved) && saved >= 1 && saved <= AI_LEVELS.length ? saved : 4;
  } catch {
    return 4;
  }
}
let practiceAiLevel = readPracticeAiLevel();
const PRACTICE_OPPONENT_TEAM_STORAGE_KEY = 'n-oh-ba-practice-opponent-team';
function readPracticeOpponentTeam(): string {
  try {
    const saved = window.localStorage.getItem(PRACTICE_OPPONENT_TEAM_STORAGE_KEY) ?? '';
    return NBA_TEAMS.some((team) => team.id === saved) ? saved : '';
  } catch {
    return '';
  }
}
let practiceOpponentTeamId = readPracticeOpponentTeam();

app.innerHTML = `
  <div class="arcade-shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark">NB</div>
        <div><h1>N-OH-BA</h1><p>풀코트 아케이드 · 3대3</p></div>
      </div>
      <div class="topbar-right">
        <div class="topbar-tag">픽셀 농구<br>2026 · 코트를 누벼라</div>
        <button class="favorite-team-topbar-btn" id="favorite-team-button" type="button" hidden aria-label="응원 구단 변경">
          <span class="favorite-team-topbar-mark" id="favorite-team-mark">NBA</span>
          <span class="favorite-team-topbar-copy"><small>MY FRANCHISE</small><b id="favorite-team-name">응원 구단 선택</b></span>
          <span class="favorite-team-topbar-change">변경</span>
        </button>
        <div class="account-box" id="account-box" hidden>
          <span class="account-name" id="account-name">게스트</span>
          <button class="hud-btn" id="account-btn" type="button">로그인</button>
        </div>
      </div>
    </header>

    <section id="favorite-team-setup" class="favorite-team-overlay" hidden aria-label="응원 구단 선택">
      <div class="favorite-team-dialog">
        <header class="favorite-team-dialog-heading">
          <div>
            <p>YOUR NBA FRANCHISE</p>
            <h2>가장 좋아하는 NBA 구단은?</h2>
            <span>게임을 시작하기 전에 응원하는 팀을 선택하세요. 선택한 팀은 모든 모드의 유니폼에 적용됩니다.</span>
          </div>
          <button class="favorite-team-close" id="favorite-team-close" type="button" hidden>닫기</button>
        </header>
        <div class="favorite-team-conference-tabs">
          <button class="tab active" id="favorite-team-east-btn" type="button">동부 콘퍼런스</button>
          <button class="tab" id="favorite-team-west-btn" type="button">서부 콘퍼런스</button>
        </div>
        <div class="favorite-team-grid" id="favorite-team-grid"></div>
        <p class="favorite-team-note">연습 경기·연습장·PVP에서는 내가 보유하거나 뽑은 선수를 사용합니다. 구단 현역 선수 3인 로스터는 리그 모드에서만 사용합니다.</p>
        <p class="favorite-team-status" id="favorite-team-status" role="status" aria-live="polite"></p>
      </div>
    </section>

    <section id="lobby-screen" class="screen active">
      <div class="mode-switch">
        <div class="mode-switch-copy"><span>GAME MODES</span><strong>경기 모드 선택</strong></div>
        <div class="mode-switch-buttons">
          <button class="mode-switch-btn active" id="practice-mode-btn" type="button"><b>연습 경기</b><small>AI와 자유롭게 플레이</small></button>
          <button class="mode-switch-btn" id="league-mode-btn" type="button"><b>리그 모드</b><small>NBA 30개 구단 · 시즌 도전</small></button>
          <button class="mode-switch-btn" id="training-mode-btn" type="button"><b>연습장</b><small>슛 · 블록 · 스틸 기술 훈련</small></button>
          <button class="mode-switch-btn" id="pvp-mode-btn" type="button"><b>온라인 PVP</b><small>친구와 실시간 3대3 대전</small></button>
          <button class="mode-switch-btn leaderboard-launch-btn" id="leaderboard-btn" type="button"><b>순위표</b><small>PVP 승리 · 리그 성적</small></button>
          <button class="mode-switch-btn" id="trade-btn" type="button" hidden><b>선수 거래</b><small>온라인 이용자 · 선수 / 골드</small></button>
        </div>
      </div>
      <section class="keybinding-settings" aria-label="키보드 조작 설정">
        <div class="keybinding-copy">
          <strong>키보드 패스 버튼</strong>
          <small>패스 입력에 사용할 키를 선택하세요.</small>
        </div>
        <label class="keybinding-select" for="pass-key-select">
          <span>패스 키</span>
          <select id="pass-key-select" aria-label="패스 키 선택">
            <option value="z">Z</option>
            <option value="r">R</option>
          </select>
        </label>
        <p class="keybinding-note" id="pass-key-hint" role="status" aria-live="polite"></p>
      </section>
      <section class="court-theme-picker practice-court-picker" aria-label="연습 경기 및 연습장 구장 선택">
        <div class="court-theme-picker-heading">
          <div><p>COURT SELECT / PRACTICE & TRAINING</p><h3>오늘 플레이할 구장을 선택하세요</h3><small>기존 5개 코트 테마 또는 NBA 30개 구단의 홈 경기장을 고를 수 있습니다.</small></div>
          <div class="court-theme-current"><span>현재 선택</span><strong data-court-theme-current>네온 실내 체육관</strong></div>
        </div>
        <div class="court-selector-group">
          <div class="court-selector-group-heading"><strong>ORIGINAL COURT THEMES</strong><span>기존 코트 디자인 5종</span></div>
          <div class="court-theme-options"></div>
        </div>
        <div class="court-selector-group">
          <div class="court-selector-group-heading"><strong>NBA FRANCHISE ARENAS</strong><span>구단별 홈 경기장 30종</span></div>
          <div class="court-arena-options"></div>
        </div>
        <p class="court-selector-footnote">선택한 경기장은 연습 경기와 연습장에 적용됩니다. NBA 리그 경기는 일정에 따라 홈·원정 구장이 자동으로 바뀝니다.</p>
      </section>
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
            <button class="arcade-btn draw-btn" id="draw-btn" type="button">1회 뽑기 · ${DRAW_COST}G</button>
            <button class="arcade-btn draw-btn draw-ten-btn" id="draw10-btn" type="button">10회 뽑기 · ${DRAW_TEN_COST.toLocaleString('ko-KR')}G</button>
          </div>
        </header>

        <section class="pvp-room-panel" id="pvp-room-panel" hidden>
          <div class="pvp-room-copy"><span>ONLINE MATCHMAKING</span><strong>친구와 실시간 대전</strong><small>선수 3명을 선택한 뒤 방을 만들거나 친구의 6자리 방 코드로 참가하세요.</small></div>
          <div class="pvp-room-actions">
            <button class="arcade-btn" id="pvp-create-btn" type="button">대전 방 만들기</button>
            <form id="pvp-join-form"><input id="pvp-room-code" type="text" maxlength="6" inputmode="text" autocomplete="off" placeholder="6자리 방 코드" aria-label="PVP 방 코드"><button class="arcade-btn secondary" type="submit">방 참가</button></form>
            <button class="hud-btn" id="pvp-copy-btn" type="button" hidden>코드 복사</button>
          </div>
          <p class="pvp-room-status" id="pvp-room-status" role="status" aria-live="polite">방을 만들거나 초대 코드를 입력하세요.</p>
        </section>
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
            <div class="roster-view-tabs" role="tablist" aria-label="선수 명단 보기">
              <button class="tab active" id="roster-select-tab" type="button" aria-pressed="true">선수 선택</button>
              <button class="tab" id="roster-sell-tab" type="button" aria-pressed="false">선수 판매</button>
              <button class="tab" id="roster-collection-tab" type="button" aria-pressed="false">선수 도감</button>
            </div>
            <div class="roster-search-row">
              <label class="roster-search-box" for="roster-search">
                <span>선수 검색</span>
                <input id="roster-search" type="search" autocomplete="off" placeholder="한국어·영문 이름, 등번호, 포지션 검색" aria-label="선수 검색">
              </label>
              <span class="roster-search-count" id="roster-search-count">검색 결과 0명</span>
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
              <div class="tabs roster-rarity-tabs" id="rarity-filter-tabs" role="group" aria-label="선수 등급 필터" hidden>
                <button class="tab active" type="button" data-rarity-filter="ALL">전체 등급</button>
                <button class="tab" type="button" data-rarity-filter="legend">전설</button>
                <button class="tab" type="button" data-rarity-filter="epic">에픽</button>
                <button class="tab" type="button" data-rarity-filter="rare">레어</button>
                <button class="tab" type="button" data-rarity-filter="common">일반</button>
                <button class="tab" type="button" data-rarity-filter="starter">기본</button>
              </div>
            </div>
            <div class="collection-synergy-filter-row" id="collection-synergy-filter-row" hidden>
              <label for="collection-synergy-filter">팀 시너지로 찾기</label>
              <select id="collection-synergy-filter" aria-label="역대 팀 시너지 선택">
                <option value="">전체 팀 시너지</option>
              </select>
              <span>선택한 역대 팀·시즌의 선수만 표시</span>
            </div>
            <div class="bulk-sale-toolbar" id="bulk-sale-toolbar" hidden>
              <label class="bulk-sale-select-all"><input id="bulk-sale-select-all" type="checkbox"><span>현재 검색 결과 모두 선택</span></label>
              <span class="bulk-sale-summary" id="bulk-sale-summary">선택 0명 · 0G</span>
              <button class="arcade-btn bulk-sale-button" id="bulk-sale-button" type="button" disabled>선택 선수 일괄 판매</button>
            </div>
            <div class="roster-grid" id="roster-grid"></div>
            <p class="roster-tip" id="roster-tip"></p>
          </section>
        </div>

        <footer class="team-selection-footer">
          <div class="team-heading"><h3>홈팀 선발 라인업</h3><span id="pick-count">00 / 03</span></div>
          <div class="lineup-synergy-panel" id="lineup-synergy-panel" aria-live="polite"></div>
          <div class="team-selection-row">
            <div class="lineup-list" id="lineup-list"></div>
            <div class="cpu-card">
              <div class="cpu-emblem">CPU</div>
              <div><strong>원정팀 도전자</strong><small>선수 3명 · 파란 유니폼 · 인공지능 조작</small></div>
            </div>
          </div>
          <div class="practice-opponent-picker" id="practice-opponent-picker">
            <div class="practice-opponent-picker-copy">
              <span>OPPONENT FRANCHISE</span>
              <strong>연습 경기 상대 구단</strong>
              <small>선택한 구단의 3인 대표 로스터와 유니폼으로 AI가 출전합니다.</small>
            </div>
            <select id="practice-opponent-team" aria-label="연습 경기 상대 구단">
              <optgroup label="동부 콘퍼런스">
                ${NBA_TEAMS.filter((team) => team.conference === 'Eastern').map((team) =>
                  '<option value="' + team.id + '">' + escapeText(team.name) + ' · ' + team.id + '</option>'
                ).join('')}
              </optgroup>
              <optgroup label="서부 콘퍼런스">
                ${NBA_TEAMS.filter((team) => team.conference === 'Western').map((team) =>
                  '<option value="' + team.id + '">' + escapeText(team.name) + ' · ' + team.id + '</option>'
                ).join('')}
              </optgroup>
            </select>
          </div>
          <div class="practice-ai-difficulty" id="practice-ai-difficulty">
            <div class="practice-ai-difficulty-copy">
              <span>CPU DIFFICULTY</span>
              <strong>연습 경기 AI 난이도</strong>
              <small>리그 모드와 동일한 10단계 · 선택한 단계는 자동 저장됩니다.</small>
            </div>
            <select id="practice-ai-level" aria-label="연습 경기 AI 난이도">
              ${AI_LEVELS.map((level, index) => '<option value="' + (index + 1) + '"' + (practiceAiLevel === index + 1 ? ' selected' : '') + '>' + level.name + '</option>').join('')}
            </select>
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
        <section class="league-venue-info" aria-label="리그 홈 및 원정 경기장">
          <div><p>NBA ARENA ROTATION / HOME & AWAY</p><h3>실제 홈·원정 경기장 자동 적용</h3><small>정규시즌과 플레이오프 일정에 따라 30개 구단의 홈 경기장으로 자동 이동합니다.</small></div>
          <span>30 NBA ARENAS</span>
        </section>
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
          <section id="league-awards-panel" class="league-panel league-awards-panel" hidden>
            <div class="league-panel-heading"><div><p>NBA SEASON AWARDS</p><h3>시즌 시상식</h3></div><span id="league-awards-champion"></span></div>
            <div id="league-awards-content" class="league-awards-content"></div>
          </section>
          <div class="league-action-bar">
            <p id="league-action-note">다음 상대가 준비되어 있습니다.</p>
            <button class="arcade-btn" id="league-action-btn" type="button">다음 경기 시작</button>
          </div>
        </div>
      </div>
    </section>

    <section id="training-screen" class="screen training-screen">
      <div class="training-shell">
        <header class="training-heading">
          <div><p>TRAINING COURT / PLAYER DEVELOPMENT</p><h2>연습장</h2><span>보유 선수 중 한 명을 선택하고 원하는 기술을 반복 연습하세요.</span></div>
          <button class="hud-btn" id="training-back-btn" type="button">연습 경기로</button>
        </header>
        <section class="court-theme-picker training-court-picker" aria-label="연습장 구장 선택">
          <div class="court-theme-picker-heading">
            <div><p>TRAINING COURT SELECT</p><h3>연습할 코트 선택</h3><small>여기서 고른 코트는 다음 연습에도 기억됩니다.</small></div>
            <div class="court-theme-current"><span>현재 선택</span><strong data-court-theme-current>네온 실내 체육관</strong></div>
          </div>
          <div class="court-selector-group">
            <div class="court-selector-group-heading"><strong>ORIGINAL COURT THEMES</strong><span>기존 코트 디자인 5종</span></div>
            <div class="court-theme-options"></div>
          </div>
          <div class="court-selector-group">
            <div class="court-selector-group-heading"><strong>NBA FRANCHISE ARENAS</strong><span>구단별 홈 경기장 30종</span></div>
            <div class="court-arena-options"></div>
          </div>
        </section>
        <section class="training-panel">
          <div class="training-panel-heading"><div><p>SELECT YOUR PLAYER</p><h3>훈련할 선수 선택</h3></div><span id="training-selected-label">선수 선택 대기</span></div>
          <input class="training-player-search" id="training-player-search" type="search" maxlength="40" placeholder="선수 이름 또는 포지션 검색" autocomplete="off">
          <div class="training-player-grid" id="training-player-grid"></div>
        </section>
        <section class="training-drill-section">
          <div class="training-panel-heading"><div><p>CHOOSE YOUR DRILL</p><h3>훈련 종류 선택</h3></div><span>원하는 훈련을 누르면 바로 시작합니다.</span></div>
          <div class="training-drill-grid">
            <button class="training-drill-card shoot" type="button" data-training-mode="shoot">
              <span class="training-drill-icon">01</span><strong>슛 연습</strong><small>코트 어디서든 자유롭게 슛을 쏘세요. 득점하거나 놓치면 공이 자동으로 돌아옵니다.</small><b>자유 슈팅 · 반복 연습</b>
            </button>
            <button class="training-drill-card block" type="button" data-training-mode="block">
              <span class="training-drill-icon">02</span><strong>블록 연습</strong><small>상대 한 명이 계속 돌파해 옵니다. 수비 위치를 잡고 X로 점프해 슛을 막으세요.</small><b>1 대 1 수비 · 블록 타이밍</b>
            </button>
            <button class="training-drill-card steal" type="button" data-training-mode="steal">
              <span class="training-drill-icon">03</span><strong>스틸 연습</strong><small>상대가 공을 몰고 돌파합니다. 가까이 붙어 Z로 공을 빼앗는 타이밍을 익히세요.</small><b>1 대 1 수비 · 스틸 타이밍</b>
            </button>
          </div>
        </section>
      </div>
    </section>

    <section id="game-screen" class="screen game-screen">
      <div class="game-topline" id="game-topline">
        <div class="game-topline-text">
          <h2>코트 01 / 네온 체육관</h2>
          <span>2쿼터 · 쿼터당 2분 · 공격 제한 시간 24초</span>
        </div>
        <div class="game-topline-actions">
          <button class="hud-btn" id="training-exit-btn" type="button" hidden>연습장 나가기</button>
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
          <div id="quarter-break-overlay" class="result-overlay quarter-break-overlay" hidden>
            <div class="result-card pause-card quarter-break-card">
              <div class="result-label">1쿼터 종료 / INTERMISSION</div>
              <h2 class="result-winner">선수 휴식 시간</h2>
              <p class="quarter-break-copy" id="quarter-break-note">잠시 휴식한 뒤 계속 진행을 눌러 2쿼터를 시작하세요.</p>
              <div class="result-actions">
                <button class="arcade-btn" id="quarter-continue-btn" type="button">계속 진행</button>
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
          <button class="touch-key pass" type="button" data-touch-key="touch-pass" aria-label="패스 또는 스틸"><b id="touch-pass-label">패스</b></button>
          <button class="touch-key shoot" type="button" data-touch-key="touch-shoot" aria-label="슛 또는 블록"><b id="touch-shoot-label">슛</b><small id="touch-shoot-sub">짧게: 페이크 · 길게: 슛</small></button>
        </div>
      </div>
      <div class="controls-bar">
        <span><b class="keycap">↑ ↓ ← →</b> 이동</span>
        <span><b class="keycap">SHIFT</b> 질주</span>
        <span><b class="keycap" id="control-pass-key">R</b> 패스 / 스틸</span>
        <span><b class="keycap" id="control-shoot-key">X / SPACE</b> 짧게: 슛페이크 · 길게 눌렀다 떼기: 슛</span>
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

    <div id="draw-overlay" class="draw-overlay" hidden>
      <div class="draw-card" role="dialog" aria-modal="true" aria-labelledby="draw-name">
        <div class="result-label" id="draw-title">PLAYER DRAW / 선수 뽑기</div>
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
        <section class="draw-batch-results" id="draw-batch-results" aria-live="polite" hidden>
          <div class="draw-batch-summary" id="draw-batch-summary"></div>
          <div class="draw-batch-grid" id="draw-batch-grid" role="list" aria-label="10회 뽑기 결과"></div>
        </section>
        <p class="draw-odds" id="draw-odds"></p>
        <div class="result-actions">
          <button class="arcade-btn" id="draw-again-btn" type="button">한 번 더 · ${DRAW_COST}G</button>
          <button class="arcade-btn secondary" id="draw-close-btn" type="button">확인</button>
        </div>
      </div>
    </div>
    <div id="trade-overlay" class="trade-overlay" hidden>
      <div class="trade-backdrop" data-trade-close></div>
      <section class="trade-modal" role="dialog" aria-modal="true" aria-labelledby="trade-title">
        <header class="trade-header">
          <div><span>PLAYER EXCHANGE / ONLINE</span><h2 id="trade-title">선수 · 골드 거래</h2>
            <p>접속 중인 이용자를 선택해 거래를 신청하세요. 거래 요청은 24시간 후 만료됩니다.</p></div>
          <button class="trade-close" id="trade-close-btn" type="button" aria-label="거래 창 닫기">×</button>
        </header>
        <div class="trade-layout">
          <aside class="trade-online-panel">
            <div class="trade-section-title"><div><span>LIVE USERS</span><h3>현재 온라인</h3></div><b id="trade-online-count">0명</b></div>
            <p class="trade-muted">최근 90초 안에 활동한 계정입니다. 내 계정도 표시되며, 다른 이용자만 거래 상대로 선택할 수 있어요.</p>
            <div class="trade-online-list" id="trade-online-list"><p class="trade-empty">온라인 이용자를 확인하는 중...</p></div>
            <button class="hud-btn trade-refresh-btn" id="trade-refresh-btn" type="button">목록 새로고침</button>
          </aside>
          <main class="trade-main-panel">
            <section class="trade-compose-panel">
              <div class="trade-section-title"><div><span>CREATE OFFER</span><h3>거래 신청</h3></div>
                <b id="trade-target-label">상대 미선택</b></div>
              <form id="trade-form">
                <div class="trade-exchange-grid">
                  <section class="trade-side">
                    <span class="trade-side-kicker">내가 제시할 내용</span>
                    <label>선수
                      <select id="trade-offer-player" aria-label="제시할 선수"><option value="">선수 선택 안 함</option></select>
                    </label>
                    <label>골드
                      <div class="trade-gold-input"><input id="trade-offer-gold" type="number" min="0" step="1" value="0" inputmode="numeric"><span>G</span></div>
                    </label>
                  </section>
                  <div class="trade-exchange-mark" aria-hidden="true">⇄</div>
                  <section class="trade-side requested">
                    <span class="trade-side-kicker">상대에게 요청할 내용</span>
                    <label>선수
                      <select id="trade-request-player" aria-label="요청할 선수"><option value="">선수 선택 안 함</option></select>
                    </label>
                    <label>골드
                      <div class="trade-gold-input"><input id="trade-request-gold" type="number" min="0" step="1" value="0" inputmode="numeric"><span>G</span></div>
                    </label>
                  </section>
                </div>
                <p class="trade-form-note">선수와 골드를 함께 제시하거나, 한 종류만 선택할 수도 있습니다. 기본 지급 선수와 현재 선발 선수는 거래할 수 없습니다.</p>
                <button class="arcade-btn trade-submit" id="trade-submit-btn" type="submit" disabled>거래 요청 보내기</button>
              </form>
            </section>
            <p class="trade-status" id="trade-status" role="status" aria-live="polite">먼저 왼쪽에서 거래 상대를 선택하세요.</p>
            <div class="trade-history-grid">
              <section class="trade-history-panel">
                <div class="trade-section-title"><div><span>INBOX</span><h3>받은 거래</h3></div></div>
                <div id="trade-incoming-list" class="trade-card-list"><p class="trade-empty">받은 거래가 없습니다.</p></div>
              </section>
              <section class="trade-history-panel">
                <div class="trade-section-title"><div><span>OUTBOX</span><h3>보낸 거래</h3></div></div>
                <div id="trade-outgoing-list" class="trade-card-list"><p class="trade-empty">보낸 거래가 없습니다.</p></div>
              </section>
            </div>
            <p class="trade-footnote">거래 요청 중에는 자산이 잠기지 않습니다. 수락하는 순간 양쪽의 보유 선수와 골드를 다시 확인합니다.</p>
          </main>
        </div>
      </section>
    </div>

  </div>
`;

const root = document.documentElement;
const lobbyScreen = document.querySelector<HTMLElement>('#lobby-screen')!;
const leagueScreen = document.querySelector<HTMLElement>('#league-screen')!;
const practiceModeButton = document.querySelector<HTMLButtonElement>('#practice-mode-btn')!;
const leagueModeButton = document.querySelector<HTMLButtonElement>('#league-mode-btn')!;
const trainingModeButton = document.querySelector<HTMLButtonElement>('#training-mode-btn')!;
const pvpModeButton = document.querySelector<HTMLButtonElement>('#pvp-mode-btn')!;
const leaderboardButton = document.querySelector<HTMLButtonElement>('#leaderboard-btn')!;
const tradeButton = document.querySelector<HTMLButtonElement>('#trade-btn')!;
const pvpRoomPanel = document.querySelector<HTMLElement>('#pvp-room-panel')!;
const practiceAiDifficulty = document.querySelector<HTMLElement>('#practice-ai-difficulty')!;
const practiceAiLevelSelect = document.querySelector<HTMLSelectElement>('#practice-ai-level')!;
const practiceOpponentPicker = document.querySelector<HTMLElement>('#practice-opponent-picker')!;
const practiceOpponentTeamSelect = document.querySelector<HTMLSelectElement>('#practice-opponent-team')!;
const pvpCreateButton = document.querySelector<HTMLButtonElement>('#pvp-create-btn')!;
const pvpJoinForm = document.querySelector<HTMLFormElement>('#pvp-join-form')!;
const pvpRoomCodeInput = document.querySelector<HTMLInputElement>('#pvp-room-code')!;
const pvpCopyButton = document.querySelector<HTMLButtonElement>('#pvp-copy-btn')!;
const pvpRoomStatus = document.querySelector<HTMLElement>('#pvp-room-status')!;
const trainingScreen = document.querySelector<HTMLElement>('#training-screen')!;
const trainingBackButton = document.querySelector<HTMLButtonElement>('#training-back-btn')!;
const trainingPlayerGrid = document.querySelector<HTMLDivElement>('#training-player-grid')!;
const trainingPlayerSearch = document.querySelector<HTMLInputElement>('#training-player-search')!;
const trainingSelectedLabel = document.querySelector<HTMLElement>('#training-selected-label')!;
const trainingExitButton = document.querySelector<HTMLButtonElement>('#training-exit-btn')!;
const leagueTeamSelect = document.querySelector<HTMLDivElement>('#league-team-select')!;
const leagueTeamGrid = document.querySelector<HTMLDivElement>('#league-team-grid')!;
const favoriteTeamSetup = document.querySelector<HTMLElement>('#favorite-team-setup')!;
const favoriteTeamGrid = document.querySelector<HTMLDivElement>('#favorite-team-grid')!;
const favoriteTeamButton = document.querySelector<HTMLButtonElement>('#favorite-team-button')!;
const favoriteTeamMark = document.querySelector<HTMLElement>('#favorite-team-mark')!;
const favoriteTeamName = document.querySelector<HTMLElement>('#favorite-team-name')!;
const favoriteTeamCloseButton = document.querySelector<HTMLButtonElement>('#favorite-team-close')!;
const favoriteTeamStatus = document.querySelector<HTMLParagraphElement>('#favorite-team-status')!;
const leagueDashboard = document.querySelector<HTMLDivElement>('#league-dashboard')!;
const leagueTeamBanner = document.querySelector<HTMLDivElement>('#league-team-banner')!;
const leagueMetrics = document.querySelector<HTMLDivElement>('#league-metrics')!;
const leagueStandingsBody = document.querySelector<HTMLTableSectionElement>('#league-standings-body')!;
const leagueRosterList = document.querySelector<HTMLDivElement>('#league-roster-list')!;
const leagueScheduleTitle = document.querySelector<HTMLHeadingElement>('#league-schedule-title')!;
const leagueScheduleCount = document.querySelector<HTMLElement>('#league-schedule-count')!;
const leagueScheduleList = document.querySelector<HTMLDivElement>('#league-schedule-list')!;
const leagueAwardsPanel = document.querySelector<HTMLElement>('#league-awards-panel')!;
const leagueAwardsChampion = document.querySelector<HTMLElement>('#league-awards-champion')!;
const leagueAwardsContent = document.querySelector<HTMLDivElement>('#league-awards-content')!;
const leagueActionNote = document.querySelector<HTMLParagraphElement>('#league-action-note')!;
const leagueActionButton = document.querySelector<HTMLButtonElement>('#league-action-btn')!;
let leagueCareer: LeagueCareer = getLeagueCareer();
let leagueConferenceFilter: Conference = 'Eastern';
let favoriteTeamConference: Conference = 'Eastern';

function renderFavoriteTeamGrid(): void {
  const currentId = leagueCareer.favoriteTeamId;
  favoriteTeamGrid.innerHTML = NBA_TEAMS
    .filter((team) => team.conference === favoriteTeamConference)
    .map((team) => {
      const selected = team.id === currentId;
      return '<button class="favorite-team-card ' + (selected ? 'selected' : '') +
        '" type="button" data-favorite-team-id="' + team.id + '" aria-pressed="' + selected +
        '" style="--franchise-color:' + team.colors[0] + ';--franchise-accent:' + team.colors[1] + '">' +
        '<span class="favorite-team-card-mark">' + team.id + '</span>' +
        '<strong>' + escapeText(team.name) + '</strong>' +
        '<small>' + team.division + ' DIVISION</small>' +
        '<em>' + (selected ? '현재 응원 구단' : '응원 구단으로 선택') + '</em></button>';
    }).join('');
}

function syncFavoriteTeamUi(): void {
  const team = getTeam(leagueCareer.favoriteTeamId);
  favoriteTeamButton.hidden = !team;
  favoriteTeamCloseButton.hidden = !team;
  if (!team) return;
  favoriteTeamMark.textContent = team.id;
  favoriteTeamName.textContent = team.name;
  favoriteTeamButton.style.setProperty('--franchise-color', team.colors[0]);
  favoriteTeamButton.style.setProperty('--franchise-accent', team.colors[1]);
}

function openFavoriteTeamSetup(): void {
  renderFavoriteTeamGrid();
  syncFavoriteTeamUi();
  favoriteTeamStatus.textContent = getTeam(leagueCareer.favoriteTeamId)
    ? '현재 응원 구단을 바꾸면 다음 경기부터 새 유니폼이 적용됩니다.'
    : '구단을 선택해야 게임 모드로 들어갈 수 있습니다.';
  favoriteTeamSetup.hidden = false;
}

async function selectFavoriteTeam(teamId: string): Promise<void> {
  const team = getTeam(teamId);
  if (!team) return;
  const previousCareer = leagueCareer;
  if (leagueCareer.favoriteTeamId === team.id) {
    favoriteTeamSetup.hidden = true;
    return;
  }
  if (leagueCareer.favoriteTeamId && leagueCareer.season && leagueCareer.season.teamId !== team.id) {
    const confirmed = window.confirm('응원 구단을 바꾸면 진행 중인 리그 시즌이 초기화됩니다. 구단을 변경할까요?');
    if (!confirmed) return;
  }
  leagueCareer = {
    ...leagueCareer,
    favoriteTeamId: team.id,
    season: leagueCareer.favoriteTeamId && leagueCareer.favoriteTeamId !== team.id ? null : leagueCareer.season
  };
  favoriteTeamGrid.querySelectorAll<HTMLButtonElement>('button').forEach((button) => { button.disabled = true; });
  favoriteTeamStatus.textContent = team.name + ' 응원 구단 저장 중...';
  try {
    await saveLeagueCareer(leagueCareer);
    syncFavoriteTeamUi();
    favoriteTeamSetup.hidden = true;
    renderLobby();
    if (leagueScreen.classList.contains('active')) renderLeagueScreen();
  } catch (error) {
    leagueCareer = previousCareer;
    renderFavoriteTeamGrid();
    syncFavoriteTeamUi();
    favoriteTeamStatus.textContent = '구단을 저장하지 못했습니다: ' + (error instanceof Error ? error.message : '저장 오류');
  }
}

favoriteTeamButton.addEventListener('click', openFavoriteTeamSetup);
favoriteTeamCloseButton.addEventListener('click', () => {
  if (getTeam(leagueCareer.favoriteTeamId)) favoriteTeamSetup.hidden = true;
});
favoriteTeamGrid.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-favorite-team-id]');
  if (button?.dataset.favoriteTeamId) void selectFavoriteTeam(button.dataset.favoriteTeamId);
});
document.querySelector<HTMLButtonElement>('#favorite-team-east-btn')!.addEventListener('click', () => {
  favoriteTeamConference = 'Eastern';
  document.querySelector<HTMLButtonElement>('#favorite-team-east-btn')!.classList.add('active');
  document.querySelector<HTMLButtonElement>('#favorite-team-west-btn')!.classList.remove('active');
  renderFavoriteTeamGrid();
});
document.querySelector<HTMLButtonElement>('#favorite-team-west-btn')!.addEventListener('click', () => {
  favoriteTeamConference = 'Western';
  document.querySelector<HTMLButtonElement>('#favorite-team-west-btn')!.classList.add('active');
  document.querySelector<HTMLButtonElement>('#favorite-team-east-btn')!.classList.remove('active');
  renderFavoriteTeamGrid();
});
let matchMode: 'practice' | 'league' | 'training' | 'pvp' = 'practice';
let lobbyMode: 'practice' | 'pvp' = 'practice';
let currentTrainingMode: 'shoot' | 'block' | 'steal' = 'shoot';
let pvpSocket: WebSocket | null = null;
const COURT_THEME_STORAGE_KEY = 'n-oh-ba-court-theme';
const COURT_ARENA_STORAGE_KEY = 'n-oh-ba-practice-arena';
function readSavedArenaTeam(): string | null {
  try {
    const saved = window.localStorage.getItem(COURT_ARENA_STORAGE_KEY);
    return saved && getFranchiseArena(saved) ? saved : null;
  } catch {
    return null;
  }
}
let selectedArenaTeamId: string | null = readSavedArenaTeam();
function readSavedCourtTheme(): CourtThemeId {
  try {
    const saved = window.localStorage.getItem(COURT_THEME_STORAGE_KEY);
    return COURT_THEMES.find((theme) => theme.id === saved)?.id ?? 'arena';
  } catch {
    return 'arena';
  }
}
let selectedCourtTheme: CourtThemeId = readSavedCourtTheme();
setCourtTheme(selectedCourtTheme);
setArenaTeam(selectedArenaTeamId);

function getCourtThemeName(themeId: CourtThemeId = getCourtTheme()): string {
  return COURT_THEMES.find((theme) => theme.id === themeId)?.name ?? '네온 실내 체육관';
}

function getSelectedPracticeVenueName(): string {
  return getFranchiseArena(selectedArenaTeamId)?.arenaName ??
    (COURT_THEMES.find((theme) => theme.id === selectedCourtTheme)?.name ?? '네온 실내 체육관');
}

function updateCourtThemeSelection(): void {
  const current = COURT_THEMES.find((theme) => theme.id === selectedCourtTheme) ?? COURT_THEMES[0];
  document.querySelectorAll<HTMLButtonElement>('.court-theme-card').forEach((button) => {
    const active = !selectedArenaTeamId && button.dataset.courtTheme === selectedCourtTheme;
    button.classList.toggle('active', active);
    button.disabled = !!pvpSocket;
    button.title = pvpSocket ? 'PVP 방 연결 중에는 구장을 바꿀 수 없습니다.' : '';
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll<HTMLButtonElement>('.court-arena-card').forEach((button) => {
    const active = button.dataset.arenaTeam === selectedArenaTeamId;
    const isPvpLobby = !!button.closest('#lobby-screen') && lobbyMode === 'pvp';
    button.classList.toggle('active', active);
    button.disabled = !!pvpSocket || isPvpLobby;
    button.title = isPvpLobby ? 'NBA 구단 경기장은 연습 경기와 연습장에서 사용할 수 있습니다.' : '';
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll<HTMLElement>('[data-court-theme-current]').forEach((label) => {
    label.textContent = label.closest('.league-court-theme-picker')
      ? current.name
      : getSelectedPracticeVenueName();
  });
}

function renderCourtThemePickers(): void {
  const arenaPreviewSources = new Map<string, HTMLCanvasElement>();
  document.querySelectorAll<HTMLElement>('.court-theme-options').forEach((container) => {
    container.innerHTML = COURT_THEMES.map((theme) => `
      <button class="court-theme-card" type="button" data-court-theme="${theme.id}" aria-pressed="false">
        <canvas class="court-theme-preview" width="180" height="76" data-court-preview="${theme.id}" aria-hidden="true"></canvas>
        <span class="court-theme-card-copy"><strong>${theme.name}</strong><small>${theme.tagline}</small></span>
        <span class="court-theme-check" aria-hidden="true">✓</span>
      </button>`).join('');
    container.querySelectorAll<HTMLCanvasElement>('[data-court-preview]').forEach((canvas) => {
      drawCourtPreview(canvas, canvas.dataset.courtPreview as CourtThemeId);
    });
  });
  document.querySelectorAll<HTMLElement>('.court-arena-options').forEach((container) => {
    container.innerHTML = NBA_TEAMS.map((team) => {
      const arena = getFranchiseArena(team.id);
      if (!arena) return '';
      return `
        <button class="court-arena-card" type="button" data-arena-team="${team.id}" aria-pressed="false"
          style="--arena-primary:${arena.primary};--arena-secondary:${arena.secondary}">
          <canvas class="court-theme-preview" width="180" height="76" data-arena-preview="${team.id}" aria-hidden="true"></canvas>
          <span class="court-theme-card-copy"><strong>${escapeText(team.name)}</strong><small>${escapeText(arena.arenaName)} · ${escapeText(arena.city)}</small></span>
          <span class="court-theme-check" aria-hidden="true">✓</span>
        </button>`;
    }).join('');
    container.querySelectorAll<HTMLCanvasElement>('[data-arena-preview]').forEach((canvas) => {
      const teamId = canvas.dataset.arenaPreview ?? '';
      const existingPreview = arenaPreviewSources.get(teamId);
      if (existingPreview) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(existingPreview, 0, 0, canvas.width, canvas.height);
        }
        return;
      }
      drawArenaCourtPreview(canvas, teamId);
      arenaPreviewSources.set(teamId, canvas);
    });
  });
  updateCourtThemeSelection();
}

function chooseCourtTheme(themeId: CourtThemeId): void {
  const theme = COURT_THEMES.find((item) => item.id === themeId);
  if (!theme) return;
  selectedCourtTheme = theme.id;
  selectedArenaTeamId = null;
  setCourtTheme(theme.id);
  setArenaTeam(null);
  try {
    window.localStorage.setItem(COURT_THEME_STORAGE_KEY, theme.id);
    window.localStorage.removeItem(COURT_ARENA_STORAGE_KEY);
  } catch { /* storage may be disabled */ }
  updateCourtThemeSelection();
}

function chooseArenaTeam(teamId: string): void {
  const arena = getFranchiseArena(teamId);
  if (!arena) return;
  selectedArenaTeamId = teamId;
  setArenaTeam(teamId);
  try { window.localStorage.setItem(COURT_ARENA_STORAGE_KEY, teamId); } catch { /* storage may be disabled */ }
  updateCourtThemeSelection();
}

renderCourtThemePickers();
app.addEventListener('click', (event) => {
  const target = event.target as Element;
  const themeButton = target.closest<HTMLButtonElement>('[data-court-theme]');
  if (themeButton) {
    chooseCourtTheme(themeButton.dataset.courtTheme as CourtThemeId);
    return;
  }
  const arenaButton = target.closest<HTMLButtonElement>('[data-arena-team]');
  if (arenaButton?.dataset.arenaTeam && !arenaButton.disabled) chooseArenaTeam(arenaButton.dataset.arenaTeam);
});

let trainingPlayer: PlayerProfile = getSavedLineup()[0] ?? STARTER_PLAYERS[0];
let currentLeagueOpponentId: string | null = null;
let pvpHomeTeamId: string | null = null;
let pvpAwayTeamId: string | null = null;
let matchHomeTeamId: string | null = null;
let matchAwayTeamId: string | null = null;
type PvpRole = 'host' | 'guest';
interface PvpMatchReady {
  home: { nickname: string; players: PlayerProfile[]; favoriteTeamId: string; synergyId?: string | null };
  away: { nickname: string; players: PlayerProfile[]; favoriteTeamId: string; synergyId?: string | null };
  seed: number;
  matchId: string;
  courtTheme?: CourtThemeId;
  startAt: number;
  playoutDelayMs?: number;
}
let pvpRole: PvpRole | null = null;
let pvpRoomCode = '';
let pvpMatchId = '';
let pvpResultSent = false;
let pvpResultVerified = false;
let pvpQuarterWaiting = false;
let pvpResumeAtFrame: number | null = null;
let pvpStarted = false;
let pvpIntentionalClose = false;
let pvpRandomState: RandomState | null = null;
let pvpHomeNickname = '홈팀';
let pvpAwayNickname = '원정팀';
let pvpMatchStartAt = 0;
let pvpServerClockOffsetMs = Date.now() - performance.now();
let pvpBestClockRttMs = Number.POSITIVE_INFINITY;
let pvpLastClockPingAt = 0;
interface PendingPvpInputFrame { frame: number; input: GameInput }
let pvpOutgoingHead = 0;
let pvpOutgoingCount = 0;
const pvpBatchFrames: PendingPvpInputFrame[] = [];
const pvpBatchEnvelope = { type: 'input-batch', frames: pvpBatchFrames };
let lastPvpRenderTimestamp = 0;
const PVP_RENDER_INTERVAL = 1000 / 60;
const PVP_REDUCED_RENDER_INTERVAL = 1000 / 30;
const GAME_RENDER_INTERVAL = 1000 / 60;
let pvpActiveRenderInterval = PVP_RENDER_INTERVAL;
let pvpSlowFrameSeconds = 0;
let pvpStableFrameSeconds = 0;
let lastGameRenderTimestamp = 0;
const PVP_SOCKET_BUFFER_LIMIT = 8 * 1024;
/** The room accepts up to four frames per message; one message per animation frame. */
const PVP_INPUT_BATCH_LIMIT = 4;
/** Unsent local frames (bounded by the prediction window, so this never overflows). */
const PVP_MAX_PENDING_INPUT_FRAMES = 64;
/**
 * Rollback netcode. Local input is shown after two frames (33 ms) instead of a full
 * network round trip; the opponent is predicted and corrected when the room confirms.
 */
const PVP_LOCAL_INPUT_DELAY_FRAMES = 2;
/** How far (in 60 Hz frames) the screen may run ahead of confirmed inputs before it waits. */
const PVP_MAX_PREDICTION_FRAMES = 30;
/** Catch-up limits after a device hiccup, so a stall never turns into a fast-forward burst. */
const PVP_MAX_INPUT_FRAMES_PER_TICK = 6;
const PVP_MAX_SIMULATION_STEPS_PER_FRAME = 8;
/** Rollback corrections larger than this are snapped instead of smoothed (world units). */
const PVP_CORRECTION_SNAP_DISTANCE = 90;
/** Time constant for blending a rollback correction away. */
const PVP_CORRECTION_SMOOTHING_SECONDS = 0.07;
const EMPTY_PVP_INPUT: GameInput = {
  moveX: 0, moveY: 0, turbo: false, passPressed: false,
  shootPressed: false, shootHeld: false, shootReleased: false, switchPressed: false
};
const pvpOutgoingBatch: PendingPvpInputFrame[] = Array.from({ length: PVP_MAX_PENDING_INPUT_FRAMES }, () => ({
  frame: -1, input: { ...EMPTY_PVP_INPUT }
}));
interface PvpSnapshot { engine: EngineSnapshot; rng: number }
let pvpSession: RollbackSession<PvpSnapshot> | null = null;

function stepPvpFrame(frame: number, home: GameInput, away: GameInput, replay: boolean): void {
  const activeGame = game;
  if (!activeGame || !pvpRandomState) return;
  const previousRandomState = swapGameRandomState(pvpRandomState);
  // Frames being replayed after a correction were already heard once.
  setSfxMuted(replay);
  try {
    if (activeGame.quarterBreak && pvpResumeAtFrame !== null && frame >= pvpResumeAtFrame) activeGame.continueQuarter();
    activeGame.update(FIXED_DT, home, away);
  } finally {
    setSfxMuted(false);
    swapGameRandomState(previousRandomState);
  }
}

function ensurePvpSession(): RollbackSession<PvpSnapshot> | null {
  if (pvpSession) return pvpSession;
  if (!game || !pvpRandomState || matchMode !== 'pvp') return null;
  pvpSession = new RollbackSession<PvpSnapshot>({
    step: stepPvpFrame,
    capture: () => ({ engine: captureSimulation(game!), rng: pvpRandomState!.value }),
    restore: (snapshot) => {
      restoreSimulation(game!, snapshot.engine);
      pvpRandomState!.value = snapshot.rng;
    },
    isPlaying: () => game?.state === 'playing'
  }, pvpRole === 'guest' ? 1 : 0, { maxPredictionFrames: PVP_MAX_PREDICTION_FRAMES });
  return pvpSession;
}

// ---- rollback correction smoothing (visual only; the simulation state is never altered)
interface PvpRenderOffset { x: number; y: number; z: number }
const pvpRenderOffsets = new Map<string, PvpRenderOffset>();
const pvpBallRenderOffset: PvpRenderOffset = { x: 0, y: 0, z: 0 };
const pvpPreRollbackPositions = new Map<string, PvpRenderOffset>();
const pvpPreRollbackBall: PvpRenderOffset & { valid: boolean } = { x: 0, y: 0, z: 0, valid: false };
const pvpRenderRestore: number[] = [];

function offsetFor(id: string): PvpRenderOffset {
  let offset = pvpRenderOffsets.get(id);
  if (!offset) { offset = { x: 0, y: 0, z: 0 }; pvpRenderOffsets.set(id, offset); }
  return offset;
}

const pvpRollbackHooks = {
  beforeRollback(): void {
    if (!game) return;
    for (const actor of game.actors) {
      const offset = offsetFor(actor.id);
      let pre = pvpPreRollbackPositions.get(actor.id);
      if (!pre) { pre = { x: 0, y: 0, z: 0 }; pvpPreRollbackPositions.set(actor.id, pre); }
      // Where the actor was drawn last, including any correction still being blended.
      pre.x = actor.x + offset.x; pre.y = actor.y + offset.y; pre.z = actor.z;
    }
    const ball = game.ball;
    pvpPreRollbackBall.valid = !!ball;
    if (ball) {
      pvpPreRollbackBall.x = ball.x + pvpBallRenderOffset.x;
      pvpPreRollbackBall.y = ball.y + pvpBallRenderOffset.y;
      pvpPreRollbackBall.z = ball.z + pvpBallRenderOffset.z;
    }
  },
  afterReplay(): void {
    if (!game) return;
    for (const actor of game.actors) {
      const pre = pvpPreRollbackPositions.get(actor.id);
      if (!pre) continue;
      const offset = offsetFor(actor.id);
      const dx = pre.x - actor.x, dy = pre.y - actor.y;
      if (Math.hypot(dx, dy) > PVP_CORRECTION_SNAP_DISTANCE) { offset.x = 0; offset.y = 0; }
      else { offset.x = dx; offset.y = dy; }
    }
    const ball = game.ball;
    if (ball && pvpPreRollbackBall.valid) {
      const dx = pvpPreRollbackBall.x - ball.x, dy = pvpPreRollbackBall.y - ball.y, dz = pvpPreRollbackBall.z - ball.z;
      if (Math.hypot(dx, dy, dz) > PVP_CORRECTION_SNAP_DISTANCE) { pvpBallRenderOffset.x = 0; pvpBallRenderOffset.y = 0; pvpBallRenderOffset.z = 0; }
      else { pvpBallRenderOffset.x = dx; pvpBallRenderOffset.y = dy; pvpBallRenderOffset.z = dz; }
    }
  }
};

function decayPvpRenderOffsets(elapsed: number): void {
  const keep = Math.exp(-Math.max(0, elapsed) / PVP_CORRECTION_SMOOTHING_SECONDS);
  for (const offset of pvpRenderOffsets.values()) {
    offset.x = Math.abs(offset.x * keep) < 0.05 ? 0 : offset.x * keep;
    offset.y = Math.abs(offset.y * keep) < 0.05 ? 0 : offset.y * keep;
  }
  const ball = pvpBallRenderOffset;
  ball.x = Math.abs(ball.x * keep) < 0.05 ? 0 : ball.x * keep;
  ball.y = Math.abs(ball.y * keep) < 0.05 ? 0 : ball.y * keep;
  ball.z = Math.abs(ball.z * keep) < 0.05 ? 0 : ball.z * keep;
}

function resetPvpRenderOffsets(): void {
  pvpRenderOffsets.clear();
  pvpPreRollbackPositions.clear();
  pvpPreRollbackBall.valid = false;
  pvpBallRenderOffset.x = 0; pvpBallRenderOffset.y = 0; pvpBallRenderOffset.z = 0;
}

/** Draws with smoothing offsets applied, then puts back the exact simulated values. */
function renderPvpGame(context: CanvasRenderingContext2D, activeGame: GameEngine): void {
  const restore = pvpRenderRestore;
  restore.length = 0;
  for (const actor of activeGame.actors) {
    const offset = pvpRenderOffsets.get(actor.id);
    restore.push(actor.x, actor.y);
    if (offset) { actor.x += offset.x; actor.y += offset.y; }
  }
  const ball = activeGame.ball;
  if (ball) {
    restore.push(ball.x, ball.y, ball.z);
    const owner = ball.ownerId ? pvpRenderOffsets.get(ball.ownerId) : undefined;
    // A held ball follows its carrier's correction so it stays in the hand.
    const offset = owner ?? pvpBallRenderOffset;
    ball.x += offset.x; ball.y += offset.y; if (!owner) ball.z += offset.z;
  }
  try {
    renderGame(context, activeGame);
  } finally {
    let i = 0;
    for (const actor of activeGame.actors) { actor.x = restore[i++]; actor.y = restore[i++]; }
    if (ball) { ball.x = restore[i++]; ball.y = restore[i++]; ball.z = restore[i++]; }
  }
}

function resetPvpOutgoingBatch(): void {
  pvpOutgoingHead = 0;
  pvpOutgoingCount = 0;
  pvpBatchFrames.length = 0;
  for (const slot of pvpOutgoingBatch) {
    slot.frame = -1;
    Object.assign(slot.input, EMPTY_PVP_INPUT);
  }
}

function resetPvpNetcode(): void {
  pvpSession = null;
  resetPvpOutgoingBatch();
  resetPvpRenderOffsets();
}

function resetPvpRenderLoad(): void {
  pvpActiveRenderInterval = PVP_RENDER_INTERVAL;
  pvpSlowFrameSeconds = 0;
  pvpStableFrameSeconds = 0;
}

/** Reduce draw submissions only after sustained slow frames; simulation remains fixed-step. */
function observePvpRenderLoad(elapsed: number, renderCostMs = 0): void {
  const frameMs = Math.min(250, Math.max(0, elapsed * 1000, renderCostMs));
  if (frameMs >= 21.5) {
    pvpSlowFrameSeconds += elapsed;
    pvpStableFrameSeconds = 0;
  } else if (frameMs <= 18.5) {
    pvpStableFrameSeconds += elapsed;
    pvpSlowFrameSeconds = Math.max(0, pvpSlowFrameSeconds - elapsed * 0.35);
  } else {
    pvpSlowFrameSeconds = Math.max(0, pvpSlowFrameSeconds - elapsed);
    pvpStableFrameSeconds = 0;
  }
  if (pvpActiveRenderInterval === PVP_RENDER_INTERVAL && pvpSlowFrameSeconds >= 0.9) {
    pvpActiveRenderInterval = PVP_REDUCED_RENDER_INTERVAL;
    pvpStableFrameSeconds = 0;
  } else if (pvpActiveRenderInterval === PVP_REDUCED_RENDER_INTERVAL && pvpStableFrameSeconds >= 3) {
    pvpActiveRenderInterval = PVP_RENDER_INTERVAL;
    pvpSlowFrameSeconds = 0;
  }
}

const gameScreen = document.querySelector<HTMLElement>('#game-screen')!;
const rosterGrid = document.querySelector<HTMLDivElement>('#roster-grid')!;
const rosterSelectTab = document.querySelector<HTMLButtonElement>('#roster-select-tab')!;
const rosterSellTab = document.querySelector<HTMLButtonElement>('#roster-sell-tab')!;
const rosterCollectionTab = document.querySelector<HTMLButtonElement>('#roster-collection-tab')!;
const rosterSearchInput = document.querySelector<HTMLInputElement>('#roster-search')!;
const rosterSearchCount = document.querySelector<HTMLSpanElement>('#roster-search-count')!;
const rarityFilterTabs = document.querySelector<HTMLDivElement>('#rarity-filter-tabs')!;
const collectionSynergyFilterRow = document.querySelector<HTMLDivElement>('#collection-synergy-filter-row')!;
const collectionSynergyFilter = document.querySelector<HTMLSelectElement>('#collection-synergy-filter')!;
const rosterEyebrow = document.querySelector<HTMLElement>('.roster-main-heading p')!;
const rosterHeading = document.querySelector<HTMLElement>('.roster-main-heading h3')!;
const bulkSaleToolbar = document.querySelector<HTMLDivElement>('#bulk-sale-toolbar')!;
const bulkSaleSelectAll = document.querySelector<HTMLInputElement>('#bulk-sale-select-all')!;
const bulkSaleSummary = document.querySelector<HTMLSpanElement>('#bulk-sale-summary')!;
const bulkSaleButton = document.querySelector<HTMLButtonElement>('#bulk-sale-button')!;
const lineupList = document.querySelector<HTMLDivElement>('#lineup-list')!;
const rosterCount = document.querySelector<HTMLDivElement>('#roster-count')!;
const pickCount = document.querySelector<HTMLSpanElement>('#pick-count')!;
const lineupSynergyPanel = document.querySelector<HTMLDivElement>('#lineup-synergy-panel')!;
const hint = document.querySelector<HTMLParagraphElement>('#selection-hint')!;
const startButton = document.querySelector<HTMLButtonElement>('#start-btn')!;
const randomButton = document.querySelector<HTMLButtonElement>('#random-btn')!;
const resultOverlay = document.querySelector<HTMLDivElement>('#result-overlay')!;
const pauseOverlay = document.querySelector<HTMLDivElement>('#pause-overlay')!;
const quarterBreakOverlay = document.querySelector<HTMLDivElement>('#quarter-break-overlay')!;
const quarterBreakNote = document.querySelector<HTMLParagraphElement>('#quarter-break-note')!;
const quarterContinueButton = document.querySelector<HTMLButtonElement>('#quarter-continue-btn')!;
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
const passKeySelect = document.querySelector<HTMLSelectElement>('#pass-key-select')!;
const passKeyHint = document.querySelector<HTMLElement>('#pass-key-hint')!;
const controlPassKeyLabel = document.querySelector<HTMLElement>('#control-pass-key')!;
const controlShootKeyLabel = document.querySelector<HTMLElement>('#control-shoot-key')!;
const touchShootSub = document.querySelector<HTMLElement>('#touch-shoot-sub')!;
const focusPanel = document.querySelector<HTMLElement>('.player-focus-panel')!;
const goldAmount = document.querySelector<HTMLElement>('#gold-amount')!;
const drawButton = document.querySelector<HTMLButtonElement>('#draw-btn')!;
const drawTenButton = document.querySelector<HTMLButtonElement>('#draw10-btn')!;
const rosterTip = document.querySelector<HTMLParagraphElement>('#roster-tip')!;
const drawOverlay = document.querySelector<HTMLDivElement>('#draw-overlay')!;
const drawCard = drawOverlay.querySelector<HTMLDivElement>('.draw-card')!;
const drawTitle = document.querySelector<HTMLElement>('#draw-title')!;
const drawBatchResults = document.querySelector<HTMLElement>('#draw-batch-results')!;
const drawBatchSummary = document.querySelector<HTMLElement>('#draw-batch-summary')!;
const drawBatchGrid = document.querySelector<HTMLElement>('#draw-batch-grid')!;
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
const tradeOverlay = document.querySelector<HTMLDivElement>('#trade-overlay')!;
const tradeCloseButton = document.querySelector<HTMLButtonElement>('#trade-close-btn')!;
const tradeOnlineList = document.querySelector<HTMLDivElement>('#trade-online-list')!;
const tradeOnlineCount = document.querySelector<HTMLElement>('#trade-online-count')!;
const tradeRefreshButton = document.querySelector<HTMLButtonElement>('#trade-refresh-btn')!;
const tradeTargetLabel = document.querySelector<HTMLElement>('#trade-target-label')!;
const tradeForm = document.querySelector<HTMLFormElement>('#trade-form')!;
const tradeOfferPlayer = document.querySelector<HTMLSelectElement>('#trade-offer-player')!;
const tradeRequestPlayer = document.querySelector<HTMLSelectElement>('#trade-request-player')!;
const tradeOfferGold = document.querySelector<HTMLInputElement>('#trade-offer-gold')!;
const tradeRequestGold = document.querySelector<HTMLInputElement>('#trade-request-gold')!;
const tradeSubmitButton = document.querySelector<HTMLButtonElement>('#trade-submit-btn')!;
const tradeStatus = document.querySelector<HTMLParagraphElement>('#trade-status')!;
const tradeIncomingList = document.querySelector<HTMLDivElement>('#trade-incoming-list')!;
const tradeOutgoingList = document.querySelector<HTMLDivElement>('#trade-outgoing-list')!;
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
// Desynchronized Canvas2D can reduce input-to-photon latency in supporting browsers.
const context = canvas.getContext('2d', { alpha: false, desynchronized: true });
if (!context) throw new Error('이 브라우저에서는 Canvas 2D를 지원하지 않습니다.');
context.imageSmoothingEnabled = false;

// The last lineup is restored; a new save starts with the three starters picked.
let selectedPlayers: PlayerProfile[] = getSavedLineup();
let selectedTeamSynergyId: string | null = null;
let lastSynergyLineupKey = '';
let cpuPlayers: PlayerProfile[] = [];
let activePosition: Position | 'ALL' = 'ALL';
let activeRosterView: 'select' | 'sell' | 'collection' = 'select';
let activeCollectionRarity: 'ALL' | 'legend' | 'epic' | 'rare' | 'common' | 'starter' = 'ALL';
let rosterSearchQuery = '';
let activeCollectionSynergyId = '';
const COLLECTION_RARITY_ORDER = ['legend', 'epic', 'rare', 'common', 'starter'] as const;
const COLLECTION_PLAYERS = sortPlayersByRarity([...PLAYERS, ...STARTER_PLAYERS]);
const TEAM_SYNERGY_SEARCH_NAMES = new Map<string, string[]>();
for (const synergy of TEAM_SYNERGIES) {
  for (const playerId of synergy.playerIds) {
    const names = TEAM_SYNERGY_SEARCH_NAMES.get(playerId) ?? [];
    names.push(synergy.name, synergy.id);
    TEAM_SYNERGY_SEARCH_NAMES.set(playerId, names);
  }
}
let playerSelling = false;
const selectedSalePlayerIds = new Set<string>();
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
  setControlHintMode(touchMode && !root.classList.contains('keyboard-play') ? 'touch' : 'keyboard', passKey);
}

function syncPassKeyUi(): void {
  passKeySelect.value = passKey;
  passKeyHint.textContent = passKey === 'r'
    ? 'R = 패스/스틸 · X 또는 SPACE = 슛/블록 · 터치 버튼은 그대로 작동합니다.'
    : 'Z = 패스/스틸 · X 또는 SPACE = 슛/블록 · 터치 버튼은 그대로 작동합니다.';
  controlPassKeyLabel.textContent = passKey.toUpperCase();
  controlShootKeyLabel.textContent = getShootKeyLabel();
  updateControlHints();
}

passKeySelect.addEventListener('change', () => {
  passKey = normalizePassKey(passKeySelect.value);
  try {
    window.localStorage.setItem(PASS_KEY_STORAGE_KEY, passKey);
  } catch {
    // Keep the selected mapping for the current session if storage is unavailable.
  }
  syncPassKeyUi();
});
syncPassKeyUi();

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

function normalizeRosterSearchText(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/[\s\-–—·_]/g, '');
}

function matchesRosterSearch(player: PlayerProfile): boolean {
  const query = normalizeRosterSearchText(rosterSearchQuery.trim());
  if (!query) return true;
  const searchable = [
    player.name,
    localizePlayerName(player.name),
    player.position,
    String(player.number),
    '#' + player.number,
    ...(TEAM_SYNERGY_SEARCH_NAMES.get(player.id) ?? [])
  ].join(' ');
  return normalizeRosterSearchText(searchable).includes(query);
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

  const lineupSynergies = getActiveTeamSynergies(selectedPlayers, selectedTeamSynergyId);
  const isInLineup = selectedPlayers.some((entry) => entry.id === player.id);
  const receivesSynergy = isInLineup && lineupSynergies.length > 0;
  const boostedPlayer = receivesSynergy ? applyTeamSynergies([player], lineupSynergies)[0] : player;
  const ratings: Array<[string, number, number, string]> = [
    ['민첩', player.stats.speed, boostedPlayer.stats.speed, 'speed'],
    ['3점슛', player.stats.threePoint, boostedPlayer.stats.threePoint, 'three'],
    ['2점슛', player.stats.twoPoint, boostedPlayer.stats.twoPoint, 'two'],
    ['덩크', player.stats.dunk, boostedPlayer.stats.dunk, 'dunk'],
    ['수비', player.stats.defense, boostedPlayer.stats.defense, 'defense']
  ];
  const synergyStatus = receivesSynergy
    ? lineupSynergies.map((synergy) => escapeText(synergy.name)).join(' · ')
    : lineupSynergies.length > 0
      ? '현재 선발 라인업 선수에게 적용 중'
      : '현재 발동 중인 시너지 없음';
  focusStats.innerHTML =
    '<div class="focus-synergy-readout ' + (receivesSynergy ? 'is-active' : '') + '">' +
      '<strong>' + (receivesSynergy ? '시너지 적용 후' : '기본 능력치') + '</strong>' +
      '<span>' + synergyStatus + '</span></div>' +
    ratings.map(([label, baseValue, value, kind]) => `
      <div class="focus-stat-row">
        <span>${label}</span>
        <div class="focus-stat-track ${kind}"><i style="width:${value * 10}%"></i></div>
        <b class="focus-stat-values">${receivesSynergy ? '<small class="focus-stat-base">' + baseValue.toFixed(1) + ' → </small>' : ''}${value.toFixed(1)}<small>/10</small></b>
      </div>
    `).join('');

  const selected = selectedPlayers.some((entry) => entry.id === player.id);
  const currentlyOwned = isOwned(player.id);
  focusPickButton.textContent = selected ? '선발에서 제외' : '홈팀에 추가';
  focusPickButton.disabled = !currentlyOwned || (!selected && selectedPlayers.length >= 3);
  focusHint.textContent = selected
    ? '현재 홈팀 라인업에 포함된 선수입니다.'
    : !currentlyOwned
      ? '도감에 등록된 선수지만 현재 보유하지 않습니다. 다시 획득하면 선발로 사용할 수 있습니다.'
      : selectedPlayers.length >= 3
        ? '선발 3명이 모두 찼습니다. 라인업에서 한 명을 제외하세요.'
        : '이 선수를 홈팀 선발 라인업에 추가할 수 있습니다.';
}

function toggleFocusedPlayer(): void {
  const existing = selectedPlayers.findIndex((entry) => entry.id === focusedPlayer.id);
  if (existing >= 0) selectedPlayers.splice(existing, 1);
  else if (!isOwned(focusedPlayer.id)) {
    focusHint.textContent = '현재 보유하지 않은 선수입니다. 다시 획득하면 선발로 사용할 수 있습니다.';
    return;
  } else if (selectedPlayers.length < 3) selectedPlayers.push(focusedPlayer);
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
function renderRoster(preserveScroll = false): void {
  const previousScrollTop = rosterGrid.scrollTop;
  const owned = sortPlayersByRarity(getOwnedPlayers());
  const ownedIds = new Set(owned.map((player) => player.id));
  const collectionIds = new Set(getCollectedPlayers().map((player) => player.id));
  const visibleOwned = owned.filter((player) =>
    (activePosition === 'ALL' || player.position === activePosition) && matchesRosterSearch(player)
  );
  const selectedTeamSynergy = TEAM_SYNERGIES.find((synergy) => synergy.id === activeCollectionSynergyId);
  const selectedTeamSynergyPlayerIds = selectedTeamSynergy ? new Set(selectedTeamSynergy.playerIds) : null;
  const visibleCollection = COLLECTION_PLAYERS.filter((player) =>
    (activePosition === 'ALL' || player.position === activePosition) &&
    (activeCollectionRarity === 'ALL' || rarityOf(player) === activeCollectionRarity) &&
    (!selectedTeamSynergyPlayerIds || selectedTeamSynergyPlayerIds.has(player.id)) &&
    matchesRosterSearch(player)
  );
  const visible = activeRosterView === 'collection' ? visibleCollection : visibleOwned;
  const sellableCount = visibleOwned.filter((player) => rarityOf(player) !== 'starter').length;
  const ownedSellableIds = new Set(owned.filter((player) => rarityOf(player) !== 'starter').map((player) => player.id));
  for (const id of selectedSalePlayerIds) if (!ownedSellableIds.has(id)) selectedSalePlayerIds.delete(id);

  rosterCount.textContent = activeRosterView === 'collection'
    ? '도감 ' + collectionCount() + ' / ' + totalPlayerCount()
    : '보유 ' + ownedCount() + ' / ' + totalPlayerCount();
  rosterSearchInput.placeholder = activeRosterView === 'collection'
    ? '선수·팀 시너지 이름·등번호 검색'
    : '보유 선수 이름·등번호·포지션 검색';
  rosterSearchCount.textContent = '검색 결과 ' + visible.length.toLocaleString('ko-KR') + '명';
  collectionSynergyFilterRow.hidden = activeRosterView !== 'collection';
  collectionSynergyFilter.value = activeCollectionSynergyId;
  rosterSelectTab.classList.toggle('active', activeRosterView === 'select');
  rosterSellTab.classList.toggle('active', activeRosterView === 'sell');
  rosterCollectionTab.classList.toggle('active', activeRosterView === 'collection');
  rosterSelectTab.setAttribute('aria-pressed', String(activeRosterView === 'select'));
  rosterSellTab.setAttribute('aria-pressed', String(activeRosterView === 'sell'));
  rosterCollectionTab.setAttribute('aria-pressed', String(activeRosterView === 'collection'));
  rosterEyebrow.textContent = activeRosterView === 'collection' ? 'PLAYER COLLECTION / 전체 선수 도감' : 'MY ROSTER / 보유 선수';
  rosterHeading.textContent = activeRosterView === 'collection' ? '선수 도감' : '선수 명단';
  rosterGrid.classList.toggle('sale-view', activeRosterView === 'sell');
  rosterGrid.classList.toggle('collection-view', activeRosterView === 'collection');
  rarityFilterTabs.hidden = activeRosterView !== 'collection';
  rarityFilterTabs.querySelectorAll<HTMLButtonElement>('[data-rarity-filter]').forEach((button) => {
    button.classList.toggle('active', button.dataset.rarityFilter === activeCollectionRarity);
  });
  bulkSaleToolbar.hidden = activeRosterView !== 'sell';

  if (activeRosterView === 'sell') {
    rosterTip.textContent = sellableCount > 0
      ? '판매 가능 ' + sellableCount + '명 · 일반 40G / 레어 75G / 에픽 140G / 전설 260G · 기본 지급 선수는 판매 보호됩니다.'
      : '현재 필터에 판매 가능한 선수가 없습니다. 기본 지급 선수는 판매 보호됩니다.';
  } else if (activeRosterView === 'collection') {
    rosterTip.textContent = '전체 ' + totalPlayerCount() + '명 · 누적 등록 ' + collectionCount() + '명 · 현재 보유 ' + ownedCount() + '명' +
      (selectedTeamSynergy ? ' · 선택 시너지: ' + selectedTeamSynergy.name + ' (' + selectedTeamSynergy.playerIds.length + '명)' : '') +
      ' · 선수 검색창에 팀 이름이나 시즌을 입력해도 관련 선수를 찾을 수 있습니다. 판매한 선수도 도감에 계속 남습니다.';
  } else {
    rosterTip.textContent = visible.length === 0
      ? (rosterSearchQuery.trim() ? '검색 결과가 없습니다. 다른 이름이나 등번호로 검색해 보세요.' : '이 포지션 선수가 아직 없어요. 경기에서 골드를 모아 선수를 뽑아 보세요.')
      : '경기를 끝낼 때마다 골드를 받아요 · 승리 ' + MATCH_REWARD.win + 'G · 무승부 ' + MATCH_REWARD.draw + 'G · 패배 ' + MATCH_REWARD.loss + 'G';
  }
  rosterTip.classList.toggle('empty', visible.length === 0);
  rosterTip.classList.remove('error');
  releaseCanvases(rosterGrid);

  if (activeRosterView === 'collection') {
    rosterGrid.innerHTML = COLLECTION_RARITY_ORDER.map((rarity) => {
      const players = visibleCollection.filter((player) => rarityOf(player) === rarity);
      if (players.length === 0) return '';
      const unlockedInTier = players.filter((player) => collectionIds.has(player.id)).length;
      const cards = players.map((player) => {
        const unlocked = collectionIds.has(player.id);
        const currentlyOwned = ownedIds.has(player.id);
        const name = escapeText(localizePlayerName(player.name));
        const rarityLabel = RARITY_LABEL[rarity];
        const playerSynergies = getTeamSynergiesForPlayer(player.id);
        const synergyMarkup = playerSynergies.length
          ? '<span class="collection-player-synergies" aria-label="시너지 소속">' + playerSynergies.map((synergy) =>
            '<i class="collection-synergy-chip" title="' + escapeText(synergy.name + ' · ' + synergy.bonusLabel) + '">' +
            escapeText((synergy.kind === 'family' ? '가족 · ' : synergy.kind === 'national' ? '국가 · ' : '') + synergy.name) + '</i>'
          ).join('') + '</span>'
          : '<span class="collection-no-synergy">시너지 미포함</span>';
        const portrait = unlocked
          ? '<canvas width="48" height="60" data-card-player="' + player.id + '"></canvas>'
          : '<span class="collection-unknown-avatar" aria-hidden="true">?</span>';
        const collectionStatus = currentlyOwned ? '보유 중' : unlocked ? '도감 등록' : '미등록';
        return '<button class="collection-player-card ' + (unlocked ? 'is-unlocked' : 'is-locked') +
          '" data-player-id="' + player.id + '" data-unlocked="' + unlocked + '" data-owned="' + currentlyOwned + '" data-rarity="' + rarity +
          '" type="button" ' + (unlocked ? '' : 'disabled') + ' aria-label="' + name + ', ' + rarityLabel +
          ', ' + collectionStatus + '">' +
          '<span class="collection-avatar">' + portrait + '</span>' +
          '<span class="collection-player-info"><strong class="collection-player-name">' + name + '</strong>' +
          '<span class="collection-player-meta">#' + player.number + ' · ' + player.position + '</span>' +
          synergyMarkup +
          '<em class="rarity-badge">' + rarityLabel + '</em></span>' +
          '<span class="collection-unlock-status">' + collectionStatus + '</span></button>';
      }).join('');
      return '<section class="collection-tier-group" data-rarity-group="' + rarity + '">' +
        '<header class="collection-tier-heading"><strong>' + RARITY_LABEL[rarity] + '</strong>' +
        '<span>등록 ' + unlockedInTier + ' / ' + players.length + '명</span></header>' +
        '<div class="collection-tier-grid">' + cards + '</div></section>';
    }).join('') || '<div class="collection-empty">선택한 포지션·등급·팀 시너지·검색 조건에 맞는 선수가 없습니다.</div>';
  } else if (activeRosterView === 'select') {
    rosterGrid.innerHTML = visible.map((player) => {
      const stats = [player.stats.speed, player.stats.threePoint, player.stats.twoPoint, player.stats.dunk, player.stats.defense];
      const rarity = rarityOf(player);
      return '<button class="player-card" data-player-id="' + player.id + '" data-rarity="' + rarity + '" type="button" aria-pressed="false">' +
        '<canvas width="48" height="60" data-card-player="' + player.id + '"></canvas>' +
        '<span class="player-card-info"><span class="player-name">' + escapeText(localizePlayerName(player.name)) + '</span>' +
        '<span class="player-meta">#' + player.number + ' <b>' + player.position + '</b><em class="rarity-badge">' + RARITY_LABEL[rarity] + '</em></span>' +
        '<span class="player-rating-labels"><i>민첩</i><i>3점</i><i>2점</i><i>덩크</i><i>수비</i></span>' +
        '<span class="player-rating">' + stats.map((stat) => '<span class="rating-track"><i style="width:' + stat * 10 + '%"></i></span>').join('') + '</span></span></button>';
    }).join('');
  } else {
    rosterGrid.innerHTML = visible.map((player) => {
      const stats = [player.stats.speed, player.stats.threePoint, player.stats.twoPoint, player.stats.dunk, player.stats.defense];
      const rarity = rarityOf(player);
      const protectedPlayer = rarity === 'starter';
      const price = protectedPlayer ? 0 : SELL_PRICE[rarity];
      return '<article class="player-card sale-player-card" data-player-id="' + player.id + '" data-rarity="' + rarity + '">' +
        '<label class="sale-select-cell"><input type="checkbox" data-sale-select="' + player.id + '" ' +
        (selectedSalePlayerIds.has(player.id) ? 'checked' : '') + (protectedPlayer ? ' disabled' : '') +
        ' aria-label="' + escapeText(localizePlayerName(player.name)) + ' 일괄 판매 선택"></label>' +
        '<canvas width="48" height="60" data-card-player="' + player.id + '"></canvas>' +
        '<span class="player-card-info"><span class="player-name">' + escapeText(localizePlayerName(player.name)) + '</span>' +
        '<span class="player-meta">#' + player.number + ' <b>' + player.position + '</b><em class="rarity-badge">' + RARITY_LABEL[rarity] + '</em></span>' +
        '<span class="player-rating-labels"><i>민첩</i><i>3점</i><i>2점</i><i>덩크</i><i>수비</i></span>' +
        '<span class="player-rating">' + stats.map((stat) => '<span class="rating-track"><i style="width:' + stat * 10 + '%"></i></span>').join('') + '</span></span>' +
        '<span class="sale-player-action"><small>' + (protectedPlayer ? '판매 보호' : '판매 금액') + '</small>' +
        '<strong>' + (protectedPlayer ? '불가' : price.toLocaleString('ko-KR') + 'G') + '</strong>' +
        '<button class="sell-player-btn" type="button" data-sell-player="' + player.id + '"' + (protectedPlayer ? ' disabled' : '') + '>' +
        (protectedPlayer ? '기본 선수' : '판매') + '</button></span></article>';
    }).join('');
  }

  rosterGrid.querySelectorAll<HTMLCanvasElement>('canvas[data-card-player]').forEach((portrait) => {
    const profile = findPlayer(portrait.dataset.cardPlayer ?? '');
    if (profile) drawMiniPlayer(portrait, profile, 0);
  });
  rosterGrid.scrollTop = preserveScroll ? previousScrollTop : 0;
  syncRoster();
  syncBulkSaleControls();
}

function getVisibleSellablePlayers(): PlayerProfile[] {
  return sortPlayersByRarity(getOwnedPlayers().filter((player) =>
    rarityOf(player) !== 'starter' &&
    (activePosition === 'ALL' || player.position === activePosition) &&
    matchesRosterSearch(player)
  ));
}

function getSelectedSellablePlayers(): PlayerProfile[] {
  const byId = new Map<string, PlayerProfile>(getOwnedPlayers().map((player) => [player.id, player] as const));
  return [...selectedSalePlayerIds]
    .map((id) => byId.get(id))
    .filter((player): player is PlayerProfile => !!player && rarityOf(player) !== 'starter');
}

function syncBulkSaleControls(): void {
  const visible = getVisibleSellablePlayers();
  const selectedVisible = visible.filter((player) => selectedSalePlayerIds.has(player.id)).length;
  const selected = getSelectedSellablePlayers();
  const estimate = selected.reduce((sum, player) => sum + SELL_PRICE[rarityOf(player) as Exclude<ReturnType<typeof rarityOf>, 'starter'>], 0);
  bulkSaleSelectAll.checked = visible.length > 0 && selectedVisible === visible.length;
  bulkSaleSelectAll.indeterminate = selectedVisible > 0 && selectedVisible < visible.length;
  bulkSaleSelectAll.disabled = playerSelling || visible.length === 0;
  bulkSaleSummary.textContent = '선택 ' + selected.length + '명 · 예상 +' + estimate.toLocaleString('ko-KR') + 'G';
  bulkSaleButton.disabled = playerSelling || selected.length === 0;
}

function syncRoster(): void {
  if (activeRosterView !== 'select') return;
  rosterGrid.querySelectorAll<HTMLButtonElement>('.player-card').forEach((card) => {
    const id = card.dataset.playerId;
    const selected = selectedPlayers.some((entry) => entry.id === id);
    card.classList.toggle('selected', selected);
    card.classList.toggle('focused', focusedPlayer.id === id);
    card.setAttribute('aria-pressed', String(selected));
  });
}

async function sellPlayerFromRoster(playerId: string): Promise<void> {
  if (!playerId || playerSelling) return;
  const player = findPlayer(playerId);
  if (!player || rarityOf(player) === 'starter') return;
  const price = SELL_PRICE[rarityOf(player) as Exclude<ReturnType<typeof rarityOf>, 'starter'>];
  const accepted = window.confirm(
    localizePlayerName(player.name) + ' 선수를 판매할까요?\n' +
    RARITY_LABEL[rarityOf(player)] + ' 등급 · ' + price.toLocaleString('ko-KR') + 'G를 받습니다.\n' +
    '선발 라인업에 포함되어 있다면 자동으로 제외됩니다.'
  );
  if (!accepted) return;

  playerSelling = true;
  rosterGrid.querySelectorAll<HTMLInputElement>('[data-sale-select]').forEach((input) => { input.disabled = true; });
  rosterGrid.querySelectorAll<HTMLButtonElement>('[data-sell-player]').forEach((button) => { button.disabled = true; });
  bulkSaleSelectAll.disabled = true;
  bulkSaleButton.disabled = true;
  rosterTip.textContent = '선수를 판매하고 있습니다...';
  try {
    const sold = await sellOwnedPlayer(playerId);
    selectedSalePlayerIds.delete(playerId);
    selectedPlayers = selectedPlayers.filter((entry) => entry.id !== playerId);
    if (focusedPlayer.id === playerId) focusedPlayer = getOwnedPlayers()[0] ?? STARTER_PLAYERS[0];
    activeRosterView = 'sell';
    renderRoster();
    renderLobby();
    rosterTip.textContent = localizePlayerName(sold.player.name) + ' 판매 완료! +' + sold.goldEarned.toLocaleString('ko-KR') + 'G';
  } catch (error) {
    renderRoster();
    rosterTip.textContent = error instanceof Error ? error.message : '선수를 판매하지 못했습니다.';
    rosterTip.classList.add('error');
  } finally {
    playerSelling = false;
    syncBulkSaleControls();
  }
}

async function sellSelectedPlayers(): Promise<void> {
  if (playerSelling) return;
  const selected = getSelectedSellablePlayers();
  if (selected.length === 0) {
    rosterTip.textContent = '먼저 판매할 선수를 선택해 주세요.';
    rosterTip.classList.add('error');
    return;
  }

  const expectedGold = selected.reduce((sum, player) =>
    sum + SELL_PRICE[rarityOf(player) as Exclude<ReturnType<typeof rarityOf>, 'starter'>], 0);
  const names = selected.slice(0, 5).map((player) => localizePlayerName(player.name)).join(', ');
  const more = selected.length > 5 ? ' 외 ' + (selected.length - 5) + '명' : '';
  const accepted = window.confirm(
    selected.length + '명의 선수를 한 번에 판매할까요?\n' +
    names + more + '\n' +
    '총 ' + expectedGold.toLocaleString('ko-KR') + 'G를 받습니다.\n' +
    '선발 라인업에 포함된 선수도 자동으로 제외됩니다.'
  );
  if (!accepted) return;

  playerSelling = true;
  rosterGrid.querySelectorAll<HTMLInputElement>('[data-sale-select]').forEach((input) => { input.disabled = true; });
  rosterGrid.querySelectorAll<HTMLButtonElement>('[data-sell-player]').forEach((button) => { button.disabled = true; });
  bulkSaleSelectAll.disabled = true;
  bulkSaleButton.disabled = true;
  rosterTip.textContent = '선택한 선수 ' + selected.length + '명을 일괄 판매하고 있습니다...';
  try {
    const sold = await sellOwnedPlayers(selected.map((player) => player.id));
    const soldIds = new Set(sold.players.map((item) => item.player.id));
    selectedSalePlayerIds.clear();
    selectedPlayers = selectedPlayers.filter((player) => !soldIds.has(player.id));
    if (soldIds.has(focusedPlayer.id)) focusedPlayer = getOwnedPlayers()[0] ?? STARTER_PLAYERS[0];
    activeRosterView = 'sell';
    renderRoster();
    renderLobby();
    rosterTip.textContent = sold.players.length + '명 일괄 판매 완료! 총 +' +
      sold.totalGoldEarned.toLocaleString('ko-KR') + 'G';
  } catch (error) {
    renderRoster();
    rosterTip.textContent = error instanceof Error ? error.message : '선수들을 일괄 판매하지 못했습니다.';
    rosterTip.classList.add('error');
  } finally {
    playerSelling = false;
    syncBulkSaleControls();
  }
}

bulkSaleSelectAll.addEventListener('change', () => {
  if (playerSelling) return;
  for (const player of getVisibleSellablePlayers()) {
    if (bulkSaleSelectAll.checked) selectedSalePlayerIds.add(player.id);
    else selectedSalePlayerIds.delete(player.id);
  }
  rosterGrid.querySelectorAll<HTMLInputElement>('[data-sale-select]').forEach((input) => {
    if (!input.disabled) input.checked = selectedSalePlayerIds.has(input.dataset.saleSelect ?? '');
  });
  syncBulkSaleControls();
});

bulkSaleButton.addEventListener('click', () => { void sellSelectedPlayers(); });

rosterGrid.addEventListener('change', (event) => {
  const input = (event.target as Element).closest<HTMLInputElement>('[data-sale-select]');
  if (!input || playerSelling) return;
  const id = input.dataset.saleSelect;
  if (!id) return;
  if (input.checked) selectedSalePlayerIds.add(id);
  else selectedSalePlayerIds.delete(id);
  syncBulkSaleControls();
});

TEAM_SYNERGIES
  .slice()
  .sort((a, b) => a.name.localeCompare(b.name, 'ko-KR'))
  .forEach((synergy) => {
    collectionSynergyFilter.add(new Option(synergy.name + ' · ' + synergy.bonusLabel, synergy.id));
  });

rosterSearchInput.addEventListener('input', () => {
  rosterSearchQuery = rosterSearchInput.value;
  renderRoster(true);
});

rosterSelectTab.addEventListener('click', () => {
  activeRosterView = 'select';
  renderRoster();
});
rosterSellTab.addEventListener('click', () => {
  activeRosterView = 'sell';
  renderRoster();
});
rosterCollectionTab.addEventListener('click', () => {
  activeRosterView = 'collection';
  renderRoster();
});
collectionSynergyFilter.addEventListener('change', () => {
  activeCollectionSynergyId = TEAM_SYNERGIES.some((synergy) => synergy.id === collectionSynergyFilter.value)
    ? collectionSynergyFilter.value
    : '';
  renderRoster();
});
rarityFilterTabs.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-rarity-filter]');
  const rarity = button?.dataset.rarityFilter;
  if (!rarity || !['ALL', 'legend', 'epic', 'rare', 'common', 'starter'].includes(rarity)) return;
  activeCollectionRarity = rarity as typeof activeCollectionRarity;
  renderRoster();
});

rosterGrid.addEventListener('click', (event) => {
  const target = event.target as Element;
  const sellButton = target.closest<HTMLButtonElement>('[data-sell-player]');
  if (sellButton) {
    void sellPlayerFromRoster(sellButton.dataset.sellPlayer ?? '');
    return;
  }
  if (activeRosterView === 'collection') {
    const collectionCard = target.closest<HTMLButtonElement>('.collection-player-card');
    if (!collectionCard || collectionCard.dataset.unlocked !== 'true') return;
    const collectionPlayer = findPlayer(collectionCard.dataset.playerId ?? '');
    if (!collectionPlayer) return;
    focusedPlayer = collectionPlayer;
    renderLobby();
    if (window.matchMedia('(max-width: 700px)').matches) {
      const top = focusPanel.getBoundingClientRect().top;
      if (top < 0) focusPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    return;
  }
  if (activeRosterView !== 'select') return;
  const card = target.closest<HTMLButtonElement>('.player-card');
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
  const lineupKey = selectedPlayers.map((player) => player.id).sort().join('|');
  if (lineupKey !== lastSynergyLineupKey) {
    lastSynergyLineupKey = lineupKey;
    selectedTeamSynergyId = null;
  }

  const eligibleSynergies = getEligibleTeamSynergies(selectedPlayers);
  if (!eligibleSynergies.some((synergy) => synergy.id === selectedTeamSynergyId)) {
    selectedTeamSynergyId = eligibleSynergies.length === 1 ? eligibleSynergies[0].id : null;
  }
  if (eligibleSynergies.length === 1) selectedTeamSynergyId = eligibleSynergies[0].id;
  const activeSynergies = getActiveTeamSynergies(selectedPlayers, selectedTeamSynergyId);
  const progress = getTeamSynergyProgress(selectedPlayers)
    .filter((entry) => entry.matchedCount >= (entry.kind === 'family' ? 1 : 2) && !entry.eligible)
    .sort((a, b) => b.matchedCount - a.matchedCount)
    .slice(0, 3);
  const synergyCatalog = '<details class="lineup-synergy-catalog"><summary>전체 국가·팀·가족 시너지 보기 · ' + ALL_SYNERGIES.length + '개</summary>' +
    '<div class="lineup-synergy-catalog-grid">' + ALL_SYNERGIES.map((synergy) => {
      const members = synergy.playerIds.map((id) => findPlayer(id)).filter((player): player is PlayerProfile => !!player);
      const names = members.map((player) => escapeText(localizePlayerName(player.name))).join(' · ');
      return '<article class="lineup-synergy-catalog-item"><strong>' + (synergy.kind === 'family' ? 'FAMILY · ' : synergy.kind === 'national' ? 'NATIONAL · ' : 'TEAM · ') + synergy.name + '</strong>' +
        '<span>' + synergy.bonusLabel + '</span><p>' + names + '</p></article>';
    }).join('') + '</div></details>';

  if (eligibleSynergies.length > 0) {
    const hasStackable = eligibleSynergies.some((synergy) => synergy.stackable);
    const selectableCount = eligibleSynergies.filter((synergy) => !synergy.stackable).length;
    const prompt = hasStackable
      ? '<p class="lineup-synergy-note">특별 시너지는 조건을 만족하면 함께 발동해. 겹치는 시즌 시너지는 별도로 선택할 수 있어.</p>'
      : selectableCount > 1 && activeSynergies.length === 0
        ? '<p class="lineup-synergy-note">여러 시즌 조건이 겹쳤어. 적용할 팀 시너지를 골라 줘.</p>'
        : selectableCount > 1
          ? '<p class="lineup-synergy-note">선택한 시즌 시너지만 경기 중 적용돼.</p>'
        : eligibleSynergies[0].kind === 'family'
        ? '<p class="lineup-synergy-note">가족 구성원 조합 완성! 가족 시너지가 경기 중 적용돼.</p>'
        : eligibleSynergies[0].kind === 'national'
          ? '<p class="lineup-synergy-note">국가대표 조합 완성! 국가 시너지가 경기 중 적용돼.</p>'
          : '<p class="lineup-synergy-note">역대 팀 선수 3명 조합 완성! 팀 시너지가 경기 중 적용돼.</p>';
    lineupSynergyPanel.innerHTML =
      '<div class="lineup-synergy-heading"><strong>LINEUP SYNERGY</strong><span>조합 완성 · ' + eligibleSynergies.length + '개 가능</span></div>' +
      prompt +
      '<div class="lineup-synergy-options">' + eligibleSynergies.map((synergy) => {
        const selected = activeSynergies.some((active) => active.id === synergy.id);
        return '<button type="button" class="lineup-synergy-choice ' + (selected ? 'is-selected' : '') +
          '" data-synergy-choice="' + synergy.id + '" aria-pressed="' + selected + '">' +
          '<span class="lineup-synergy-choice-name">' + synergy.name + '</span>' +
          '<span class="lineup-synergy-choice-bonus">' + synergy.bonusLabel + '</span>' +
          '<span class="lineup-synergy-choice-action">' + (selected ? '적용 중' : synergy.stackable ? '조건 달성 시 자동 발동' : '이 시너지 선택') + '</span></button>';
      }).join('') + '</div>' + synergyCatalog;
  } else {
    lineupSynergyPanel.innerHTML =
      '<div class="lineup-synergy-heading"><strong>LINEUP SYNERGY</strong><span>국가·팀·가족 조합</span></div>' +
      '<p class="lineup-synergy-note">국가대표 선수 3명, 같은 역대 팀 선수 3명 또는 가족 시너지에 표시된 구성원 전원을 선발하면 효과가 발동해.</p>' +
      (progress.length
        ? '<div class="lineup-synergy-progress-list">' + progress.map((entry) =>
            '<div class="lineup-synergy-progress-item"><strong>' + entry.name + '</strong>' +
            '<span>' + entry.matchedCount + '/' + entry.requiredCount + '명 · ' + entry.bonusLabel + '</span></div>'
          ).join('') + '</div>'
        : '') + synergyCatalog;
  }

  const boostedLineup = activeSynergies.length > 0
    ? applyTeamSynergies(selectedPlayers, activeSynergies)
    : selectedPlayers;
  const boostedById = new Map<string, PlayerProfile>(boostedLineup.map((player) => [player.id, player] as const));
  releaseCanvases(lineupList);
  lineupList.innerHTML = [0, 1, 2].map((index) => {
    const player = selectedPlayers[index];
    if (!player) return '<div class="lineup-card empty">빈 자리</div>';
    const effective = boostedById.get(player.id) ?? player;
    const statValues: Array<[string, number]> = [
      ['민첩', effective.stats.speed],
      ['3점슛', effective.stats.threePoint],
      ['2점슛', effective.stats.twoPoint],
      ['덩크', effective.stats.dunk],
      ['수비', effective.stats.defense]
    ];
    const statLabel = activeSynergies.length > 0 ? '시너지 적용 후' : '기본 능력치';
    return '<div class="lineup-card">' +
      '<canvas width="40" height="48" data-lineup-player="' + player.id + '"></canvas>' +
      '<div class="lineup-player-details"><div class="lineup-name">' + escapeText(localizePlayerName(player.name)) + '</div>' +
      '<div class="lineup-detail">#' + player.number + ' / ' + player.position + '</div>' +
      '<div class="lineup-card-stat-label">' + statLabel + '</div>' +
      '<div class="lineup-card-stats" aria-label="' + statLabel + '">' +
      statValues.map(([label, value]) => '<span>' + label + ' <b>' + value.toFixed(1) + '</b></span>').join('') +
      '</div></div>' +
      '<button class="remove-pick" type="button" data-remove-player="' + player.id + '" aria-label="' +
      escapeText(localizePlayerName(player.name)) + ' 선수 제외">×</button></div>';
  }).join('');
  lineupList.querySelectorAll<HTMLCanvasElement>('canvas[data-lineup-player]').forEach((portrait) => {
    const profile = selectedPlayers.find((player) => player.id === portrait.dataset.lineupPlayer);
    if (profile) drawMiniPlayer(portrait, profile, 0);
  });
}

lineupSynergyPanel.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-synergy-choice]');
  if (!button) return;
  const chosenId = button.dataset.synergyChoice;
  if (!chosenId || !getEligibleTeamSynergies(selectedPlayers).some((synergy) => synergy.id === chosenId)) return;
  const chosenSynergy = getEligibleTeamSynergies(selectedPlayers).find((synergy) => synergy.id === chosenId);
  if (chosenSynergy?.stackable) return;
  selectedTeamSynergyId = chosenId;
  renderLobby();
});

lineupList.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-remove-player]');
  if (!button) return;
  selectedPlayers = selectedPlayers.filter((player) => player.id !== button.dataset.removePlayer);
  renderLobby();
});

function syncEconomy(): void {
  goldAmount.textContent = getGold().toLocaleString('ko-KR');
  drawButton.disabled = !canDraw(1);
  drawButton.title = canDraw(1)
    ? '선수 1명을 뽑습니다 (' + DRAW_COST + '골드)'
    : '골드가 부족합니다. 경기를 끝내면 골드를 받아요.';
  drawTenButton.disabled = !canDraw(10);
  drawTenButton.title = canDraw(10)
    ? '선수 10명을 한 번에 뽑습니다 (' + DRAW_TEN_COST.toLocaleString('ko-KR') + '골드)'
    : '10회 뽑기에는 ' + DRAW_TEN_COST.toLocaleString('ko-KR') + 'G가 필요합니다.';
  if (drawOverlay.hidden) drawAgainButton.disabled = !canDraw(currentDrawCount);
}

function renderLobby(): void {
  saveLineup(selectedPlayers);
  syncEconomy();
  if (lobbyMode === 'practice') syncPracticeOpponentSelection();
  syncRoster();
  renderLineup();
  // Resolve the active synergy first so the focused player's comparison uses the current lineup.
  renderFocusedPlayer();
  // Stackable school synergies can both activate without blocking match start.
  const synergyChoiceRequired = requiresTeamSynergyChoice(selectedPlayers, selectedTeamSynergyId);
  const lineupReady = selectedPlayers.length === 3 && !synergyChoiceRequired;
  startButton.disabled = !lineupReady;
  startButton.hidden = lobbyMode === 'pvp';
  pvpCreateButton.disabled = !lineupReady || !!pvpSocket;
  pvpJoinForm.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled = !lineupReady || !!pvpSocket;
  hint.textContent = synergyChoiceRequired
    ? '여러 팀 시너지 조건이 겹쳐 있어. 적용할 시너지를 먼저 선택해 줘.'
    : selectedPlayers.length === 3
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

function makeCpuRoster(teamId?: string | null): PlayerProfile[] {
  if (teamId) {
    const franchiseRoster = getTeamRoster(teamId, 'icon');
    if (franchiseRoster.length === 3) return franchiseRoster;
  }
  const exclude = new Set(selectedPlayers.map((player) => player.id));
  return randomSelection(PLAYERS, 3, exclude);
}

function clearInputs(): void {
  keys.clear();
  pressed.clear();
  released.clear();
  releaseTouchInputs();
}

function getPracticeAwayTeamId(homeTeamId: string | null): string | null {
  if (NBA_TEAMS.length < 2) return null;
  const homeIndex = NBA_TEAMS.findIndex((team) => team.id === homeTeamId);
  return NBA_TEAMS[(homeIndex >= 0 ? homeIndex + 1 : 1) % NBA_TEAMS.length].id;
}

function resolvePracticeOpponentTeamId(): string {
  const savedTeam = getTeam(practiceOpponentTeamId);
  if (savedTeam && savedTeam.id !== leagueCareer.favoriteTeamId) return savedTeam.id;
  const fallback = getPracticeAwayTeamId(leagueCareer.favoriteTeamId) ??
    NBA_TEAMS.find((team) => team.id !== leagueCareer.favoriteTeamId)?.id ??
    NBA_TEAMS[0]?.id ?? '';
  practiceOpponentTeamId = fallback;
  return fallback;
}

function syncPracticeOpponentSelection(): void {
  const opponentId = resolvePracticeOpponentTeamId();
  practiceOpponentTeamSelect.value = opponentId;
  Array.from(practiceOpponentTeamSelect.options).forEach((option) => {
    option.disabled = option.value === leagueCareer.favoriteTeamId;
  });
  const opponent = getTeam(opponentId);
  const cpuCard = document.querySelector<HTMLElement>('.cpu-card');
  if (!opponent || !cpuCard) return;
  cpuCard.querySelector<HTMLElement>('.cpu-emblem')!.textContent = opponent.id;
  cpuCard.querySelector('strong')!.textContent = opponent.name + ' AI 팀';
  cpuCard.querySelector('small')!.textContent = '구단 대표 3인 로스터 · 실제 팀 유니폼 · 인공지능 조작';
}

function dressRosterForTeam(players: PlayerProfile[], teamId: string | null, edition: 'association' | 'icon'): PlayerProfile[] {
  if (!teamId) return players;
  const uniform = getTeamUniform(teamId, edition);
  return uniform ? players.map((player) => ({ ...player, uniform })) : players;
}

function scoreboardTeamInfo(teamId: string | null, fallback: string): ScoreboardTeamInfo {
  const team = getTeam(teamId);
  return team
    ? { shortName: team.id, primary: team.colors[0], accent: team.colors[1] }
    : { shortName: fallback, primary: fallback === 'CPU' ? '#385d87' : '#4a5669', accent: '#d9e4f2' };
}

function launchMatch(
  userRoster: PlayerProfile[],
  opponentRoster: PlayerProfile[],
  cpuSkill = 0.62,
  mode: 'practice' | 'league' | 'pvp' = 'practice',
  opponentId: string | null = null,
  pvpSeed?: number,
  homeSynergyId?: string | null,
  awaySynergyId?: string | null
): void {
  if (userRoster.length !== 3 || opponentRoster.length !== 3) return;
  void unlockAudio();
  matchMode = mode;
  if (mode !== 'pvp') setCourtTheme(selectedCourtTheme);
  const venueTeamId = mode === 'league' ? getLeagueVenueTeamId(leagueCareer)
    : mode === 'practice' ? selectedArenaTeamId : null;
  setArenaTeam(venueTeamId);
  const venueArena = getFranchiseArena(venueTeamId);
  pvpQuarterWaiting = false;
  pvpResumeAtFrame = null;
  quarterBreakOverlay.hidden = true;
  trainingExitButton.hidden = true;
  document.querySelector<HTMLButtonElement>('#quit-btn')!.textContent = '선수 다시 선택';
  document.querySelector<HTMLHeadingElement>('.pause-card .result-winner')!.textContent = '잠시 멈췄습니다';
  currentLeagueOpponentId = mode === 'league' ? opponentId : null;

  const homeTeamId = mode === 'league'
    ? leagueCareer.season?.teamId ?? leagueCareer.favoriteTeamId
    : mode === 'pvp' ? pvpHomeTeamId ?? leagueCareer.favoriteTeamId : leagueCareer.favoriteTeamId;
  const awayTeamId = mode === 'league'
    ? opponentId
    : mode === 'pvp' ? pvpAwayTeamId
      : mode === 'practice' ? opponentId ?? resolvePracticeOpponentTeamId()
        : getPracticeAwayTeamId(homeTeamId);
  matchHomeTeamId = homeTeamId;
  matchAwayTeamId = awayTeamId;
  const homeSynergies = mode === 'league' ? [] : getActiveTeamSynergies(
    userRoster,
    mode === 'pvp' ? homeSynergyId : selectedTeamSynergyId
  );
  const awaySynergies = mode === 'league' ? [] : getActiveTeamSynergies(
    opponentRoster,
    mode === 'pvp' ? awaySynergyId : null
  );
  const boostedHomeRoster = applyTeamSynergies(userRoster, homeSynergies);
  const boostedAwayRoster = applyTeamSynergies(opponentRoster, awaySynergies);
  const activeHomeRoster = mode === 'league' ? boostedHomeRoster : dressRosterForTeam(boostedHomeRoster, homeTeamId, 'association');
  const activeAwayRoster = mode === 'league' ? boostedAwayRoster : dressRosterForTeam(boostedAwayRoster, awayTeamId, 'icon');
  setScoreboardTeams(
    scoreboardTeamInfo(homeTeamId, 'HOME'),
    scoreboardTeamInfo(awayTeamId, mode === 'pvp' ? 'VIS' : 'CPU')
  );

  trimPlayerSpriteCache([
    ...activeHomeRoster.map((player) => ({ player, team: 0 as const })),
    ...activeAwayRoster.map((player) => ({ player, team: 1 as const }))
  ]);
  for (const player of activeHomeRoster) prewarmPlayerSprites(player, 0);
  for (const player of activeAwayRoster) prewarmPlayerSprites(player, 1);
  game = new GameEngine();
  if (mode === 'pvp') {
    pvpRandomState = { value: (pvpSeed ?? 1) >>> 0 || 1 };
    withSeededRandom(pvpRandomState, () => game!.start(activeHomeRoster, activeAwayRoster, 0.7));
    game.enableNetworkControls(pvpRole === 'guest' ? 1 : 0);
    pvpStarted = true;
    // The rollback session is created on the first frame, after launch-time announcements.
    resetPvpNetcode();
    resetPvpRenderLoad();
    lastPvpRenderTimestamp = 0;
  } else {
    game.start(activeHomeRoster, activeAwayRoster, cpuSkill);
    pvpStarted = false;
    resetPvpNetcode();
  }
  const localSynergies = mode === 'pvp' && pvpRole === 'guest' ? awaySynergies : homeSynergies;
  const opposingSynergies = mode === 'pvp' && pvpRole === 'guest' ? homeSynergies : awaySynergies;
  if (localSynergies.length || opposingSynergies.length) {
    game.announcement = localSynergies.length
      ? localSynergies.map((synergy) => synergy.name).join(' · ') + ' 시너지 발동!'
      : '상대 팀 ' + opposingSynergies.map((synergy) => synergy.name).join(' · ') + ' 시너지 발동!';
    game.announcementTimer = 2.8;
  }
  if (!new URLSearchParams(location.search).has('demo') && mode !== 'pvp') beginMatch();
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
  lastGameRenderTimestamp = 0;
  accumulator = 0;
  lastLabelMode = '';
  const title = gameTopline.querySelector('h2');
  const subtitle = gameTopline.querySelector('span');
  if (mode === 'league' && opponentId) {
    const home = getTeam(homeTeamId);
    const away = getTeam(opponentId);
    if (title) {
      const venue = getTeam(venueTeamId);
      const visitor = getTeam(venueTeamId === homeTeamId ? awayTeamId : homeTeamId);
      title.textContent = venue && visitor
        ? visitor.name + ' @ ' + venue.name
        : (home?.name ?? '우리 팀') + ' vs ' + (away?.name ?? '상대 팀');
    }
    if (subtitle) subtitle.textContent = getCurrentLeagueRound(leagueCareer) + ' · ' +
      (venueArena?.arenaName ?? getCourtThemeName()) + (venueTeamId === homeTeamId ? ' · 홈 경기장' : ' · 원정 경기장') +
      ' · ' + (AI_LEVELS[leagueCareer.aiLevel - 1]?.name ?? '초급 1') + ' AI';
  } else if (mode === 'pvp') {
    if (title) title.textContent = pvpHomeNickname + ' vs ' + pvpAwayNickname;
    if (subtitle) subtitle.textContent = '온라인 PVP · 실시간 3대3 · ' + getCourtThemeName() + ' · C키로 조작 선수 교체';
  } else {
    const home = getTeam(homeTeamId);
    const away = getTeam(awayTeamId);
    const practiceLevel = AI_LEVELS[practiceAiLevel - 1] ?? AI_LEVELS[3];
    if (title) title.textContent = (home?.name ?? '연습 경기') + ' vs ' + (away?.name ?? 'CPU');
    if (subtitle) subtitle.textContent = '연습 경기 · ' + practiceLevel.name + ' AI · ' + (venueArena?.arenaName ?? getCourtThemeName()) + ' · 쿼터당 2분';
  }
  layoutStage();
}
function startMatch(): void {
  if (selectedPlayers.length !== 3) return;
  const opponentTeamId = resolvePracticeOpponentTeamId();
  cpuPlayers = makeCpuRoster(opponentTeamId);
  const level = AI_LEVELS[practiceAiLevel - 1] ?? AI_LEVELS[3];
  launchMatch(selectedPlayers, cpuPlayers, level.skill, 'practice', opponentTeamId);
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
  const venueTeamId = getLeagueVenueTeamId(leagueCareer);
  const isRoadGame = venueTeamId !== home.id;
  const franchiseRoster = getTeamRoster(home.id, isRoadGame ? 'icon' : 'association');
  const opponentRoster = getTeamRoster(away.id, isRoadGame ? 'association' : 'icon');
  launchMatch(franchiseRoster, opponentRoster, level.skill, 'league', away.id);
}

function showLobby(mode: 'practice' | 'pvp' = 'practice'): void {
  disconnectPvp();
  setCourtTheme(selectedCourtTheme);
  setArenaTeam(mode === 'practice' ? selectedArenaTeamId : null);
  lobbyMode = mode;
  updateCourtThemeSelection();
  setPaused(false);
  resultOverlay.hidden = true;
  gameScreen.classList.remove('active', 'overlay-open');
  leagueScreen.classList.remove('active');
  lobbyScreen.classList.add('active');
  practiceModeButton.classList.toggle('active', mode === 'practice');
  pvpModeButton.classList.toggle('active', mode === 'pvp');
  leagueModeButton.classList.remove('active');
  trainingModeButton.classList.remove('active');
  trainingScreen.classList.remove('active');
  trainingExitButton.hidden = true;
  pvpRoomPanel.hidden = mode !== 'pvp';
  practiceAiDifficulty.hidden = mode !== 'practice';
  practiceOpponentPicker.hidden = mode !== 'practice';
  practiceAiLevelSelect.value = String(practiceAiLevel);
  pvpRoomCodeInput.value = '';
  pvpCopyButton.hidden = true;
  pvpRoomStatus.textContent = mode === 'pvp' ? '선수 3명을 선택한 뒤 방을 만들거나 초대 코드를 입력하세요.' : '';
  const cpuCard = document.querySelector<HTMLElement>('.cpu-card');
  if (cpuCard) {
    cpuCard.querySelector<HTMLElement>('.cpu-emblem')!.textContent = mode === 'pvp' ? 'PVP' : 'CPU';
    cpuCard.querySelector('strong')!.textContent = mode === 'pvp' ? '온라인 상대 팀' : '원정팀 도전자';
    cpuCard.querySelector('small')!.textContent = mode === 'pvp' ? '다른 플레이어가 직접 조작 · 파란 유니폼' : '선수 3명 · 파란 유니폼 · 인공지능 조작';
  }
  if (mode === 'practice') syncPracticeOpponentSelection();
  document.body.classList.remove('in-game');
  showResult = false;
  matchMode = 'practice';
  currentLeagueOpponentId = null;
  cpuPlayers = [];
  game = null;
  stopFrameLoop();
  clearInputs();
  renderLobby();
  layoutStage();
}

function showLeagueScreen(): void {
  disconnectPvp();
  setCourtTheme(selectedCourtTheme);
  setArenaTeam(null);
  setPaused(false);
  resultOverlay.hidden = true;
  gameScreen.classList.remove('active', 'overlay-open');
  lobbyScreen.classList.remove('active');
  leagueScreen.classList.add('active');
  trainingScreen.classList.remove('active');
  practiceModeButton.classList.remove('active');
  leagueModeButton.classList.add('active');
  trainingModeButton.classList.remove('active');
  pvpModeButton.classList.remove('active');
  pvpRoomPanel.hidden = true;
  trainingExitButton.hidden = true;
  document.body.classList.remove('in-game');
  showResult = false;
  game = null;
  stopFrameLoop();
  clearInputs();
  renderLeagueScreen();
  layoutStage();
}

function showTrainingScreen(): void {
  disconnectPvp();
  setCourtTheme(selectedCourtTheme);
  setArenaTeam(selectedArenaTeamId);
  setPaused(false);
  resultOverlay.hidden = true;
  gameScreen.classList.remove('active', 'overlay-open');
  lobbyScreen.classList.remove('active');
  leagueScreen.classList.remove('active');
  trainingScreen.classList.add('active');
  practiceModeButton.classList.remove('active');
  leagueModeButton.classList.remove('active');
  trainingModeButton.classList.add('active');
  pvpModeButton.classList.remove('active');
  pvpRoomPanel.hidden = true;
  trainingExitButton.hidden = true;
  document.body.classList.remove('in-game');
  showResult = false;
  game = null;
  stopFrameLoop();
  clearInputs();
  renderTrainingPlayers();
  layoutStage();
}

function renderTrainingPlayers(): void {
  const owned = getOwnedPlayers();
  const query = trainingPlayerSearch.value.trim().toLocaleLowerCase();
  const visible = query ? owned.filter((player) =>
    player.name.toLocaleLowerCase().includes(query) ||
    localizePlayerName(player.name).toLocaleLowerCase().includes(query) ||
    player.position.toLocaleLowerCase() === query
  ) : owned;
  trainingSelectedLabel.textContent = '선택 선수: ' + localizePlayerName(trainingPlayer.name) + ' · ' + trainingPlayer.position;
  releaseCanvases(trainingPlayerGrid);
  trainingPlayerGrid.innerHTML = visible.map((player) => `
    <button class="training-player-card ${player.id === trainingPlayer.id ? 'selected' : ''}" type="button" data-training-player="${escapeText(player.id)}" aria-pressed="${player.id === trainingPlayer.id}">
      <canvas width="48" height="58" data-training-portrait="${escapeText(player.id)}"></canvas>
      <span><strong>${escapeText(localizePlayerName(player.name))}</strong><small>${player.position} · #${player.number}</small></span>
    </button>
  `).join('') || '<p class="training-empty">검색 결과가 없습니다.</p>';
  trainingPlayerGrid.querySelectorAll<HTMLCanvasElement>('canvas[data-training-portrait]').forEach((canvas) => {
    const player = findPlayer(canvas.dataset.trainingPortrait ?? '');
    if (player) drawMiniPlayer(canvas, player, 0);
  });
}

function startTrainingMatch(mode: 'shoot' | 'block' | 'steal'): void {
  if (!getOwnedPlayers().some((player) => player.id === trainingPlayer.id)) {
    trainingPlayer = getOwnedPlayers()[0] ?? STARTER_PLAYERS[0];
  }
  void unlockAudio();
  setCourtTheme(selectedCourtTheme);
  setArenaTeam(selectedArenaTeamId);
  matchMode = 'training';
  currentTrainingMode = mode;
  currentLeagueOpponentId = null;
  const opponentPool = PLAYERS.filter((player) => player.id !== trainingPlayer.id);
  const opponent = mode === 'shoot' ? undefined : opponentPool[Math.floor(Math.random() * opponentPool.length)];
  const homeTeamId = leagueCareer.favoriteTeamId;
  const awayTeamId = getPracticeAwayTeamId(homeTeamId);
  matchHomeTeamId = homeTeamId;
  matchAwayTeamId = awayTeamId;
  const dressedTrainingPlayer = dressRosterForTeam([trainingPlayer], homeTeamId, 'association')[0];
  const dressedOpponent = opponent
    ? dressRosterForTeam([opponent], awayTeamId, 'icon')[0]
    : undefined;
  setScoreboardTeams(scoreboardTeamInfo(homeTeamId, 'HOME'), scoreboardTeamInfo(awayTeamId, 'DRL'));
  trimPlayerSpriteCache([
    { player: dressedTrainingPlayer, team: 0 as const },
    ...(dressedOpponent ? [{ player: dressedOpponent, team: 1 as const }] : [])
  ]);
  prewarmPlayerSprites(dressedTrainingPlayer, 0);
  if (dressedOpponent) prewarmPlayerSprites(dressedOpponent, 1);
  game = new GameEngine();
  game.startTraining(mode, dressedTrainingPlayer, dressedOpponent);
  (window as unknown as { __nohba?: GameEngine }).__nohba = game;
  lobbyScreen.classList.remove('active');
  leagueScreen.classList.remove('active');
  trainingScreen.classList.remove('active');
  gameScreen.classList.add('active');
  document.body.classList.add('in-game');
  trainingExitButton.hidden = false;
  resultOverlay.hidden = true;
  gameScreen.classList.remove('overlay-open');
  showResult = false;
  setPaused(false);
  clearInputs();
  lastFrame = 0;
  lastGameRenderTimestamp = 0;
  accumulator = 0;
  lastLabelMode = '';
  const titles = {
    shoot: ['슛 연습 / TRAINING COURT', '방향키 이동 · X 누르고 초록칸에서 떼기 · 성공/실패 후 공 자동 반환'],
    block: ['블록 연습 / DEFENSE DRILL', '상대 돌파를 따라가며 X로 점프 블록 · 수비 위치와 타이밍을 연습하세요'],
    steal: ['스틸 연습 / DEFENSE DRILL', '상대에게 접근해 Z로 스틸 · 성공할 때마다 상대가 다시 돌파합니다']
  } as const;
  const title = gameTopline.querySelector('h2');
  const subtitle = gameTopline.querySelector('span');
  if (title) title.textContent = titles[mode][0];
  if (subtitle) subtitle.textContent = titles[mode][1] + ' · ' + getSelectedPracticeVenueName();
  document.querySelector<HTMLButtonElement>('#quit-btn')!.textContent = '연습장 나가기';
  document.querySelector<HTMLHeadingElement>('.pause-card .result-winner')!.textContent = '훈련을 잠시 멈췄습니다';
  layoutStage();
}
function syncTrainingHud(): void {
  if (!game || matchMode !== 'training') return;
  const subtitle = gameTopline.querySelector('span');
  if (!subtitle) return;
  const stats = game.trainingStats;
  const prefix = currentTrainingMode === 'shoot'
    ? '성공 ' + stats.makes + ' / ' + stats.shots + '회'
    : currentTrainingMode === 'block'
      ? '블록 성공 ' + stats.blocks + '회 · 공격 ' + stats.reps + '회 · 허용 ' + stats.opponentMakes
      : '스틸 성공 ' + stats.steals + '회 · 시도 ' + stats.stealAttempts + '회';
  const instructions = currentTrainingMode === 'shoot' ? '슛 연습 중' : currentTrainingMode === 'block' ? 'X 점프 블록' : 'Z 스틸';
  const nextText = prefix + ' · ' + instructions + ' · ' + getSelectedPracticeVenueName();
  if (subtitle.textContent !== nextText) subtitle.textContent = nextText;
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

  const awards = season?.awards;
  leagueAwardsPanel.hidden = !awards;
  if (awards) {
    const champion = getTeam(awards.championTeamId);
    leagueAwardsChampion.textContent = 'CHAMPION · ' + (champion?.id ?? awards.championTeamId);
    const awardCard = (title: string, player: LeagueAwardPlayer | null, id: string) =>
      '<article class="league-award-card ' + id + '">' +
      '<span>' + title + '</span>' +
      (player
        ? '<strong>' + escapeText(player.name) + '</strong><small>' + escapeText(player.teamName) + ' · #' + player.number + ' ' + player.position + '</small>' +
          '<em>평균 ' + player.ppg.toFixed(1) + '점 · ' + player.rpg.toFixed(1) + '리바운드 · ' + player.apg.toFixed(1) + '어시스트</em>'
        : '<strong>수상자 없음</strong><small>비교할 시즌 기록이 충분하지 않습니다.</small>') +
      '</article>';
    const categoryMarkup = awards.categories.map((category) =>
      awardCard(category.title, category.winner, category.id)
    ).join('');
    const finalsMarkup = awardCard('파이널 MVP', awards.finalsMvp, 'finals-mvp');
    const teamMarkup = (team: LeagueAwardTeam, kind: string) =>
      '<article class="league-award-team"><div><b>' + team.title + '</b><small>' + kind + '</small></div>' +
      '<ol>' + team.players.map((player) =>
        '<li><span>' + player.position + '</span><strong>' + escapeText(player.name) + '</strong><small>' +
        escapeText(getTeam(player.teamId)?.id ?? player.teamId) + ' · #' + player.number + '</small></li>'
      ).join('') + '</ol></article>';
    leagueAwardsContent.innerHTML =
      '<div class="league-award-category-grid">' + categoryMarkup + finalsMarkup + '</div>' +
      '<div class="league-award-team-grid">' +
      awards.allNbaTeams.map((team) => teamMarkup(team, 'ALL-NBA')).join('') +
      awards.allDefensiveTeams.map((team) => teamMarkup(team, 'ALL-DEFENSIVE')).join('') +
      (awards.allRookieTeam.length
        ? '<article class="league-award-team"><div><b>올-루키 팀</b><small>ALL-ROOKIE</small></div><ol>' +
          awards.allRookieTeam.map((player) => '<li><span>' + player.position + '</span><strong>' +
            escapeText(player.name) + '</strong><small>' + escapeText(getTeam(player.teamId)?.id ?? player.teamId) +
            ' · #' + player.number + '</small></li>').join('') + '</ol></article>'
        : '') +
      '</div><p class="league-awards-footnote">수상자는 누적 시즌 기록으로 결정됩니다. 식스맨상은 현재 3인 고정 라인업에 교체 선수가 없어 제외됩니다.</p>';
  } else {
    leagueAwardsContent.innerHTML = '';
  }

  if (season?.stage === 'regular') {
    leagueScheduleTitle.textContent = '정규시즌 14경기 일정';
    leagueScheduleCount.textContent = played + ' / 14 완료';
    const nextId = season.fixtures.find((item) => !item.played)?.opponentId;
    leagueScheduleList.innerHTML = season.fixtures.map((fixture, index) => {
      const rival = getTeam(fixture.opponentId);
      const isNext = !fixture.played && fixture.opponentId === nextId;
      const result = fixture.played ? (fixture.won ? '승리' : '패배') : isNext ? 'NEXT' : '예정';
      const score = fixture.score ? fixture.score[0] + ' : ' + fixture.score[1] : '—';
      const venueTeamId = fixture.isHome === false ? fixture.opponentId : season.teamId;
      const venue = getFranchiseArena(venueTeamId);
      const venueLabel = fixture.isHome === false ? '원정' : '홈';
      return '<div class="league-fixture ' + (fixture.played ? (fixture.won ? 'won' : 'lost') : '') +
        ' ' + (isNext ? 'next' : '') + '" title="' + escapeText(venue?.arenaName ?? venueTeamId) + '">' +
        '<span class="fixture-number">' + String(index + 1).padStart(2, '0') + '</span><b>' +
        (rival?.id ?? fixture.opponentId) + '</b><strong>' + escapeText(rival?.name ?? fixture.opponentId) +
        '<small class="fixture-venue">' + venueLabel + ' · ' + escapeText(venue?.arenaName ?? venueTeamId) + '</small></strong><span>' +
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
    leagueScheduleCount.textContent = '전 라운드 3전 2선승';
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
    leagueActionNote.textContent = season?.awards
      ? '시즌 시상식이 완료됐습니다. 아래에서 각 부문 수상자와 올-NBA 팀을 확인하세요.'
      : season?.stage === 'champion'
        ? '우승을 달성했습니다. 더 높은 AI 단계에서 새 시즌을 시작하세요.'
        : season?.stage === 'eliminated'
          ? '새 시즌에서 다시 플레이오프 진출을 노려보세요.'
          : '14경기 정규시즌을 시작합니다.'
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

practiceAiLevelSelect.addEventListener('change', () => {
  const selected = Number(practiceAiLevelSelect.value);
  if (!Number.isInteger(selected) || selected < 1 || selected > AI_LEVELS.length) {
    practiceAiLevelSelect.value = String(practiceAiLevel);
    return;
  }
  practiceAiLevel = selected;
  try { window.localStorage.setItem(PRACTICE_AI_LEVEL_STORAGE_KEY, String(practiceAiLevel)); } catch { /* Keep the current session setting if storage is unavailable. */ }
});

practiceOpponentTeamSelect.addEventListener('change', () => {
  const selectedTeam = getTeam(practiceOpponentTeamSelect.value);
  if (!selectedTeam || selectedTeam.id === leagueCareer.favoriteTeamId) {
    syncPracticeOpponentSelection();
    return;
  }
  practiceOpponentTeamId = selectedTeam.id;
  try {
    window.localStorage.setItem(PRACTICE_OPPONENT_TEAM_STORAGE_KEY, practiceOpponentTeamId);
  } catch { /* Keep the selected opponent for this session if storage is unavailable. */ }
  syncPracticeOpponentSelection();
});

practiceModeButton.addEventListener('click', () => showLobby('practice'));
pvpModeButton.addEventListener('click', () => showLobby('pvp'));
leagueModeButton.addEventListener('click', showLeagueScreen);
trainingModeButton.addEventListener('click', showTrainingScreen);
trainingBackButton.addEventListener('click', () => showLobby());
trainingPlayerSearch.addEventListener('input', renderTrainingPlayers);
trainingPlayerGrid.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-training-player]');
  const player = button?.dataset.trainingPlayer ? findPlayer(button.dataset.trainingPlayer) : undefined;
  if (!player || !getOwnedPlayers().some((owned) => owned.id === player.id)) return;
  trainingPlayer = player;
  renderTrainingPlayers();
});
trainingScreen.querySelectorAll<HTMLButtonElement>('[data-training-mode]').forEach((button) => {
  button.addEventListener('click', () => {
    const mode = button.dataset.trainingMode;
    if (mode === 'shoot' || mode === 'block' || mode === 'steal') startTrainingMatch(mode);
  });
});
trainingExitButton.addEventListener('click', showTrainingScreen);
document.querySelector<HTMLButtonElement>('#league-back-btn')!.addEventListener('click', () => showLobby());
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
  const teamId = team === 0 ? matchHomeTeamId : matchAwayTeamId;
  return getTeam(teamId)?.name ?? (team === 0 ? '우리 팀' : matchMode === 'training' ? '훈련 상대' : '상대 팀');
}

function renderResult(result: MatchResult): void {
  if (showResult) return;
  showResult = true;
  setPaused(false);
  releaseTouchInputs();
  const demo = game?.demoMode ?? false;
  const rewardEligible = !demo && matchMode !== 'pvp';
  let leagueMessage = '';
  let leagueAwardGold = 0;
  let leagueSavePromise: Promise<void> = Promise.resolve();
  if (!demo && matchMode === 'league') {
    const progress = applyLeagueResult(leagueCareer, result.score, result.players);
    leagueCareer = progress.career;
    leagueMessage = progress.message;
    if (progress.recorded) {
      leagueSavePromise = saveLeagueCareer(leagueCareer, result.score[0] > result.score[1]).then((rewardGold) => {
        leagueAwardGold = rewardGold;
      }).catch((error: unknown) => {
        leagueMessage += ' · 저장 실패: ' + (error instanceof Error ? error.message : '서버 오류');
      });
    }
  }
  const pvpWon = result.winner !== 'draw' && result.winner === (pvpRole === 'guest' ? 1 : 0);
  if (matchMode === 'pvp' && !pvpResultSent) {
    pvpResultSent = true;
    pvpSend({ type: 'result', score: result.score });
  }
  const winnerText = matchMode === 'pvp'
    ? result.winner === 'draw' ? '무승부' : pvpWon ? 'PVP 승리!' : 'PVP 패배'
    : result.winner === 'draw' ? '무승부' : result.winner === 0 ? '승리했습니다!' : '원정팀이 승리했습니다!';
  const rewardHtml = !rewardEligible ? '' : `
      <div class="reward-box" id="reward-box">
        <b class="coin" aria-hidden="true"></b>
        <strong>골드 지급 중…</strong>
      </div>`;
  if (rewardEligible) {
    const outcome = result.winner === 'draw' ? 'draw' : result.winner === 0 ? 'win' : 'loss';
    void leagueSavePromise.then(() => awardMatchGold(outcome)).then((reward) => {
      const box = document.querySelector<HTMLDivElement>('#reward-box');
      if (!box) return;
      const totalReward = reward + leagueAwardGold;
      const awardDetail = leagueAwardGold > 0
        ? ' · 시즌 어워드 ' + Math.round(leagueAwardGold / SEASON_AWARD_REWARD_GOLD) + '건 +' + leagueAwardGold.toLocaleString('ko-KR') + 'G'
        : '';
      box.innerHTML = `<b class="coin" aria-hidden="true"></b><strong>+${totalReward.toLocaleString('ko-KR')} 골드</strong>
        <span>경기 보상 +${reward.toLocaleString('ko-KR')}G${awardDetail}</span>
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
      <h2 class="result-winner">${winnerText}</h2>${matchMode === "league" ? '<p class="league-result-note">' + escapeText(leagueMessage) + '</p>' : ''}${matchMode === 'pvp' ? '<p id="pvp-ranking-status" class="pvp-ranking-status">양쪽의 최종 점수를 확인하고 있어...</p>' : ''}${rewardHtml}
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
        <button class="arcade-btn" id="rematch-btn" type="button">${matchMode === 'pvp' ? 'PVP 로비로' : leagueSeasonDone ? "시상식 / 리그 일정" : matchMode === "league" ? "다음 경기" : "다시 경기"}</button>
        <button class="arcade-btn secondary" id="roster-btn" type="button">${matchMode === "league" ? "리그 일정" : "선수 다시 선택"}</button>
      </div>
    </div>`;
  resultOverlay.hidden = false;
  gameScreen.classList.add('overlay-open');
  pauseButton.disabled = true;
  document.querySelector<HTMLButtonElement>('#rematch-btn')?.addEventListener('click', () => {
    if (matchMode === 'pvp') { showLobby('pvp'); return; }
    if (matchMode !== 'league') { startMatch(); return; }
    if (leagueSeasonDone) { showLeagueScreen(); return; }
    startLeagueMatch();
  });
  document.querySelector<HTMLButtonElement>('#roster-btn')?.addEventListener('click', () => matchMode === 'league' ? showLeagueScreen() : matchMode === 'pvp' ? showLobby('pvp') : showLobby());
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
  .join(' · ') + ' — 같은 등급 안에서는 모두 같은 확률 · 중복이면 해당 등급 판매 가격만큼 환급';

let lastDraw: DrawResult | null = null;
let currentDrawCount: 1 | 10 = 1;
let revealTimer = 0;

function revealCard(): void {
  window.clearTimeout(revealTimer);
  drawReveal.classList.remove('is-hidden');
  drawReveal.classList.add('is-revealed');
  drawAgainButton.disabled = !canDraw(currentDrawCount);
  drawCloseButton.disabled = false;
  drawCloseButton.focus({ preventScroll: true });
}

function showDraw(result: DrawResult): void {
  currentDrawCount = 1;
  lastDraw = result;
  drawCard.classList.remove('batch-mode');
  drawTitle.textContent = 'PLAYER DRAW / 선수 뽑기';
  drawBatchResults.hidden = true;
  drawBatchGrid.replaceChildren();
  drawReveal.hidden = false;
  drawAgainButton.textContent = '한 번 더 · ' + DRAW_COST + 'G';
  const { player, rarity, isNew, refund } = result;
  drawReveal.dataset.rarity = rarity;
  drawRarity.textContent = RARITY_LABEL[rarity];
  drawPlayerPortrait(drawCanvas, player, 0, { framing: 'full', withBall: true });
  drawName.textContent = localizePlayerName(player.name);
  drawMeta.textContent = '#' + player.number + ' · ' + player.position;
  drawStats.innerHTML = ([
    ['민첩', player.stats.speed], ['3점', player.stats.threePoint], ['2점', player.stats.twoPoint], ['덩크', player.stats.dunk], ['수비', player.stats.defense]
  ] as Array<[string, number]>).map(([label, value]) => '<span><i>' + label + '</i><b>' + value.toFixed(1) + '</b></span>').join('');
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

function showDrawBatch(results: DrawResult[]): void {
  currentDrawCount = 10;
  lastDraw = [...results].reverse().find((result) => result.isNew) ?? results[results.length - 1] ?? null;
  const newCount = results.filter((result) => result.isNew).length;
  const duplicateCount = results.length - newCount;
  const refundTotal = results.reduce((sum, result) => sum + result.refund, 0);
  drawCard.classList.add('batch-mode');
  drawTitle.textContent = '10-PLAYER PACK / 선수 10회 뽑기';
  drawReveal.hidden = true;
  drawBatchResults.hidden = false;
  drawBatchSummary.textContent = '신규 획득 ' + newCount + '명 · 중복 ' + duplicateCount + '명 · 중복 환급 +' + refundTotal.toLocaleString('ko-KR') + 'G';
  drawBatchGrid.replaceChildren();

  results.forEach((result, index) => {
    const card = document.createElement('article');
    card.className = 'draw-batch-player';
    card.dataset.rarity = result.rarity;
    card.setAttribute('role', 'listitem');

    const number = document.createElement('span');
    number.className = 'draw-batch-index';
    number.textContent = String(index + 1).padStart(2, '0');

    const rarity = document.createElement('span');
    rarity.className = 'draw-rarity';
    rarity.textContent = RARITY_LABEL[result.rarity];

    const portrait = document.createElement('canvas');
    portrait.width = 96;
    portrait.height = 116;
    portrait.setAttribute('aria-hidden', 'true');

    const name = document.createElement('strong');
    name.textContent = localizePlayerName(result.player.name);

    const meta = document.createElement('span');
    meta.className = 'draw-batch-meta';
    meta.textContent = '#' + result.player.number + ' · ' + result.player.position;

    const status = document.createElement('span');
    status.className = 'draw-batch-status ' + (result.isNew ? 'new' : 'duplicate');
    status.textContent = result.isNew ? 'NEW! 획득' : '중복 +' + result.refund + 'G';

    card.append(number, rarity, portrait, name, meta, status);
    drawBatchGrid.append(card);
    drawPlayerPortrait(portrait, result.player, 0, { framing: 'full', withBall: true });
  });

  drawAgainButton.textContent = '10회 다시 뽑기 · ' + DRAW_TEN_COST.toLocaleString('ko-KR') + 'G';
  drawAgainButton.disabled = true;
  drawCloseButton.disabled = true;
  drawOverlay.hidden = false;
  // The ten cards reveal in a short stagger; then the result can be dismissed.
  window.clearTimeout(revealTimer);
  revealTimer = window.setTimeout(() => {
    drawAgainButton.disabled = !canDraw(10);
    drawCloseButton.disabled = false;
    drawCloseButton.focus({ preventScroll: true });
  }, 1450);
}

let drawing = false;
async function doDraw(count: 1 | 10 = 1): Promise<void> {
  if (drawing || !canDraw(count)) return;
  drawing = true;
  drawButton.disabled = true;
  drawTenButton.disabled = true;
  drawAgainButton.disabled = true;
  try {
    const results = await drawPlayers(count);
    syncEconomy();
    if (count === 1 && results[0]) showDraw(results[0]);
    else if (count === 10 && results.length === 10) showDrawBatch(results);
    else if (!results.length) rosterTip.textContent = '골드가 부족합니다.';
  } catch (error) {
    syncEconomy();
    rosterTip.textContent = error instanceof Error ? error.message : '뽑기에 실패했습니다.';
    rosterTip.classList.add('error');
  } finally {
    drawing = false;
    syncEconomy();
  }
}
function closeDraw(): void {
  window.clearTimeout(revealTimer);
  drawOverlay.hidden = true;
  drawCard.classList.remove('batch-mode');
  drawBatchResults.hidden = true;
  drawReveal.hidden = false;
  if (lastDraw?.isNew) {
    focusedPlayer = lastDraw.player;
    activePosition = 'ALL';
    activeCollectionRarity = 'ALL';
    document.querySelectorAll('[data-position]').forEach((tab) => tab.classList.toggle('active', (tab as HTMLElement).dataset.position === 'ALL'));
  }
  lastDraw = null;
  renderRoster();
  renderLobby();
  drawButton.focus({ preventScroll: true });
}

drawButton.addEventListener('click', () => { void doDraw(1); });
drawTenButton.addEventListener('click', () => { void doDraw(10); });
drawAgainButton.addEventListener('click', () => {
  if (lastDraw?.isNew) focusedPlayer = lastDraw.player;
  void doDraw(currentDrawCount);
});
drawCloseButton.addEventListener('click', closeDraw);
drawReveal.addEventListener('click', () => {
  if (drawReveal.classList.contains('is-hidden')) revealCard();
});
drawOverlay.addEventListener('click', (event) => {
  const resultReady = !drawBatchResults.hidden || drawReveal.classList.contains('is-revealed');
  if (event.target === drawOverlay && resultReady && !drawCloseButton.disabled) closeDraw();
});
window.addEventListener('keydown', (event) => {
  if (drawOverlay.hidden) return;
  if (event.key === 'Escape') {
    if (drawBatchResults.hidden && drawReveal.classList.contains('is-hidden')) revealCard();
    else if (!drawCloseButton.disabled) closeDraw();
  }
});

// ---------------------------------------------------------------------------
// Pause

function canPause(): boolean {
  return !!game && isGameActive() && game.state === 'playing' && !game.quarterBreak && !showResult && matchMode !== 'pvp';
}

function setPaused(value: boolean): void {
  const next = value && canPause();
  paused = next;
  pauseOverlay.hidden = !next;
  gameScreen.classList.toggle('overlay-open', next || !!game?.quarterBreak || !resultOverlay.hidden);
  pauseButton.textContent = next ? '계속하기' : '일시정지';
  pauseButton.setAttribute('aria-pressed', String(next));
  pauseButton.disabled = !next && !canPause();
  clearInputs();
  if (!next) {
    lastFrame = 0;
    accumulator = 0;
  }
  if (next) stopFrameLoop();
  else if (game?.state === 'playing' && !showResult && isGameActive()) startFrameLoop();
  else stopFrameLoop();
  syncQuarterBreakOverlay();
}

let lastQuarterBreakUiState = '';
function syncQuarterBreakOverlay(): void {
  const active = !!game?.quarterBreak && !showResult;
  const connected = matchMode === 'pvp' && pvpStarted && pvpSocket?.readyState === WebSocket.OPEN;
  const overlayOpen = paused || active || !resultOverlay.hidden;
  const uiState = [active, overlayOpen, matchMode, connected, pvpQuarterWaiting, pvpResumeAtFrame !== null].join('|');
  if (uiState === lastQuarterBreakUiState) return;
  lastQuarterBreakUiState = uiState;
  quarterBreakOverlay.hidden = !active;
  gameScreen.classList.toggle('overlay-open', overlayOpen);
  if (!active) {
    quarterContinueButton.disabled = false;
    quarterContinueButton.textContent = '계속 진행';
    return;
  }

  if (matchMode === 'pvp') {
    quarterContinueButton.disabled = !connected || pvpQuarterWaiting;
    quarterContinueButton.textContent = pvpQuarterWaiting ? '상대방 대기 중...' : '계속 진행';
    quarterBreakNote.textContent = !connected
      ? '상대 연결이 종료되어 경기를 재개할 수 없습니다. PVP 로비로 돌아가 다시 연결해 주세요.'
      : pvpResumeAtFrame !== null
        ? '양쪽 준비 완료! 같은 경기 프레임에서 2쿼터를 재개합니다.'
        : pvpQuarterWaiting
          ? '준비 완료! 상대 플레이어가 계속 진행을 누르기를 기다리고 있습니다.'
          : '온라인 대전은 두 플레이어가 모두 계속 진행을 눌러야 2쿼터가 시작됩니다.';
  } else {
    quarterContinueButton.disabled = false;
    quarterContinueButton.textContent = '계속 진행';
    quarterBreakNote.textContent = '1쿼터가 종료됐습니다. 선수들이 잠시 휴식한 뒤 계속 진행을 눌러 2쿼터를 시작하세요.';
  }
}

function requestQuarterContinue(): void {
  if (!game?.quarterBreak) return;
  clearInputs();
  if (matchMode === 'pvp') {
    if (pvpQuarterWaiting) return;
    if (!pvpStarted || pvpSocket?.readyState !== WebSocket.OPEN) {
      syncQuarterBreakOverlay();
      return;
    }
    pvpQuarterWaiting = true;
    syncQuarterBreakOverlay();
    pvpSend({ type: 'quarter-ready', quarter: game.quarter });
    return;
  }

  game.continueQuarter();
  lastFrame = 0;
  accumulator = 0;
  syncQuarterBreakOverlay();
  startFrameLoop();
}

quarterContinueButton.addEventListener('click', requestQuarterContinue);
pauseButton.addEventListener('click', () => setPaused(!paused));
document.querySelector<HTMLButtonElement>('#resume-btn')!.addEventListener('click', () => setPaused(false));
document.querySelector<HTMLButtonElement>('#restart-btn')!.addEventListener('click', () =>
  matchMode === 'league' ? startLeagueMatch() : matchMode === 'training' ? startTrainingMatch(currentTrainingMode) : matchMode === 'pvp' ? showLobby('pvp') : startMatch()
);
document.querySelector<HTMLButtonElement>('#quit-btn')!.addEventListener('click', () =>
  matchMode === 'league' ? showLeagueScreen() : matchMode === 'training' ? showTrainingScreen() : matchMode === 'pvp' ? showLobby('pvp') : showLobby()
);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    // Restart the clock from the first foreground frame; never simulate a hidden-tab backlog.
    lastFrame = 0;
    accumulator = 0;
    startFrameLoop();
    void sendPresenceHeartbeat();
  }
  if (document.visibilityState === 'hidden') {
    // Switching apps, opening the iPad app switcher or locking the screen.
    if (canPause()) setPaused(true);
    else clearInputs();
    lastFrame = 0;
    accumulator = 0;
    stopFrameLoop();
  }
});

// ---------------------------------------------------------------------------
// Keyboard

const GAME_KEYS = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd', 'shift', 'z', 'r', 'x', 'c']);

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
let lastTouchLabelCheckAt = 0;
function syncTouchLabels(force = false): void {
  if (!touchMode || !game) {
    lastLabelMode = '';
    lastTouchLabelCheckAt = 0;
    return;
  }
  const now = performance.now();
  // The touch action label only needs possession-level refreshes, not 60 DOM reads per second.
  if (!force && now - lastTouchLabelCheckAt < 100) return;
  lastTouchLabelCheckAt = now;
  const mode = game.controlledActor?.hasBall ? 'offense' : 'defense';
  if (mode === lastLabelMode) return;
  lastLabelMode = mode;
  touchControls.dataset.mode = mode;
  touchPassLabel.textContent = mode === 'offense' ? '패스' : '스틸';
  touchShootLabel.textContent = mode === 'offense' ? '슛' : '블록';
  touchShootSub.textContent = mode === 'offense' ? '짧게: 페이크 · 길게: 슛' : '점프';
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
// Online PvP room + WebSocket input lockstep

async function recordVerifiedPvpWin(matchId: string): Promise<void> {
  const statusNode = document.querySelector<HTMLElement>('#pvp-ranking-status');
  if (!statusNode || matchMode !== 'pvp' || !game?.result) return;
  const localTeam = pvpRole === 'guest' ? 1 : 0;
  if (game.result.winner !== localTeam) {
    statusNode.textContent = game.result.winner === 'draw' ? '무승부 · 승리 횟수에는 포함되지 않아.' : '경기 결과 확인 완료 · 상대 승리';
    return;
  }
  if (!isLoggedIn()) {
    statusNode.textContent = 'PVP 승리 확인 완료! 계정에 로그인하면 순위표에 승리가 저장돼.';
    return;
  }
  try {
    const data = await apiRequest<{ recorded: boolean; wins: number }>('/api/pvp/record', { matchId });
    statusNode.textContent = data.recorded
      ? '승리 기록 저장 완료! 누적 PVP 승리 ' + data.wins + '회'
      : '이미 반영된 경기야. 누적 PVP 승리 ' + data.wins + '회';
  } catch (error) {
    statusNode.textContent = error instanceof Error ? error.message : '승리 기록을 저장하지 못했어.';
  }
}



function setPvpStatus(message: string, error = false): void {
  pvpRoomStatus.textContent = message;
  pvpRoomStatus.classList.toggle('is-error', error);
}
function pvpSend(message: Record<string, unknown>): void {
  if (pvpSocket?.readyState === WebSocket.OPEN) pvpSocket.send(JSON.stringify(message));
}
function requestPvpClockSync(force = false): void {
  const now = performance.now();
  if (!force && now - pvpLastClockPingAt < 2000) return;
  pvpLastClockPingAt = now;
  pvpSend({ type: 'clock-ping', clientSentAt: now });
}
function acceptPvpClockSync(message: Record<string, unknown>): void {
  const sentAt = Number(message.clientSentAt), serverTime = Number(message.serverTime), receivedAt = performance.now();
  const rtt = receivedAt - sentAt;
  if (!Number.isFinite(sentAt) || !Number.isFinite(serverTime) || !Number.isFinite(rtt) || rtt < 0 || rtt > 2000) return;
  const offset = estimateServerClockOffsetMs(sentAt, receivedAt, serverTime);
  if (!Number.isFinite(offset)) return;
  if (rtt < pvpBestClockRttMs) { pvpBestClockRttMs = rtt; pvpServerClockOffsetMs = offset; }
  else if (rtt <= pvpBestClockRttMs + 12) pvpServerClockOffsetMs += (offset - pvpServerClockOffsetMs) * 0.08;
}

/** Sends every pending local frame, up to four per message, without stacking stale packets. */
function flushPvpInputBatch(): void {
  const socket = pvpSocket;
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  while (pvpOutgoingCount > 0 && socket.bufferedAmount <= PVP_SOCKET_BUFFER_LIMIT) {
    const batchSize = Math.min(PVP_INPUT_BATCH_LIMIT, pvpOutgoingCount);
    pvpBatchFrames.length = 0;
    for (let i = 0; i < batchSize; i += 1) {
      pvpBatchFrames.push(pvpOutgoingBatch[(pvpOutgoingHead + i) % PVP_MAX_PENDING_INPUT_FRAMES]);
    }
    try {
      // JSON serialization is synchronous, so the shared scratch array is safe to reuse after send.
      socket.send(JSON.stringify(pvpBatchEnvelope));
    } catch {
      pvpBatchFrames.length = 0;
      break;
    }
    pvpBatchFrames.length = 0;
    pvpOutgoingHead = (pvpOutgoingHead + batchSize) % PVP_MAX_PENDING_INPUT_FRAMES;
    pvpOutgoingCount -= batchSize;
    if (pvpOutgoingCount === 0) pvpOutgoingHead = 0;
  }
}
function disconnectPvp(): void {
  pvpIntentionalClose = true;
  if (pvpSocket?.readyState === WebSocket.OPEN) pvpSend({ type: 'leave' });
  try { pvpSocket?.close(1000, 'left room'); } catch { /* already closed */ }
  pvpSocket = null;
  pvpRole = null;
  pvpRoomCode = '';
  pvpMatchId = '';
  pvpResultSent = false;
  pvpResultVerified = false;
  pvpQuarterWaiting = false;
  pvpResumeAtFrame = null;
  pvpStarted = false;
  pvpRandomState = null;
  pvpHomeTeamId = null;
  pvpAwayTeamId = null;
  pvpMatchStartAt = 0;
  resetPvpNetcode();
  resetPvpRenderLoad();
  lastPvpRenderTimestamp = 0;
  renderLobby();
}
function currentPvpNickname(): string {
  return getProfile()?.nickname ?? (pvpRole === 'host' ? '홈팀 플레이어' : '원정팀 플레이어');
}
function connectPvpRoom(room: string, token: string, role: PvpRole): void {
  let sendRoomReady: (() => void) | null = null;
  let readyFallbackTimer = 0;
  pvpRole = role;
  // A new room must not inherit a previous match's clock estimate.
  pvpServerClockOffsetMs = Date.now() - performance.now();
  pvpBestClockRttMs = Number.POSITIVE_INFINITY;
  pvpLastClockPingAt = 0;
  pvpRoomCode = room;
  pvpIntentionalClose = false;
  pvpRoomCodeInput.value = room;
  pvpCopyButton.hidden = role !== 'host';
  pvpCreateButton.disabled = true;
  pvpJoinForm.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled = true;
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(scheme + '//' + location.host + '/api/pvp/connect?room=' + encodeURIComponent(room) + '&token=' + encodeURIComponent(token));
  pvpSocket = socket;
  setPvpStatus('방 코드 ' + room + ' · 상대방이 접속하기를 기다리는 중...');
  socket.addEventListener('open', () => {
    if (pvpSocket !== socket) return;
    const readyPayload: Record<string, unknown> = {
      type: 'ready',
      protocol: 2,
      courtTheme: selectedCourtTheme,
      favoriteTeamId: leagueCareer.favoriteTeamId,
      playerIds: selectedPlayers.map((player) => player.id),
      synergyId: selectedTeamSynergyId,
      nickname: currentPvpNickname(),
      authToken: getSessionToken()
    };
    let readySent = false;
    sendRoomReady = () => {
      if (readySent || pvpSocket !== socket || socket.readyState !== WebSocket.OPEN) return;
      readySent = true;
      if (readyFallbackTimer) window.clearTimeout(readyFallbackTimer);
      const measuredRtt = Number.isFinite(pvpBestClockRttMs) ? pvpBestClockRttMs : 120;
      pvpSend({ ...readyPayload, clockRttMs: Math.round(Math.max(0, Math.min(2000, measuredRtt))) });
    };
    requestPvpClockSync(true);
    // Prefer a measured round trip; never keep matchmaking blocked if the first ping is lost.
    readyFallbackTimer = window.setTimeout(() => sendRoomReady?.(), 700);
    setPvpStatus('방 코드 ' + room + ' · 네트워크 지연을 측정하고 있어...');
  });
  socket.addEventListener('message', (event) => {
    if (pvpSocket !== socket) return;
    let message: Record<string, unknown>;
    try { message = JSON.parse(String(event.data)) as Record<string, unknown>; }
    catch { return; }
    if (message.type === 'connected') {
      requestPvpClockSync(true);
      setPvpStatus('서버 연결 완료 · 친구가 참가하면 경기가 자동으로 시작돼.');
    } else if (message.type === 'clock-pong') {
      acceptPvpClockSync(message);
      sendRoomReady?.();
    } else if (message.type === 'peer-joined') {
      setPvpStatus('상대가 방에 들어왔어. 양쪽 선수 명단을 확인하고 있어...');
    } else if (message.type === 'match-ready') {
      const ready = message as unknown as PvpMatchReady;
      if (!ready.matchId || !/^[a-f0-9]{32}$/i.test(ready.matchId) ||
          !ready.home?.players || !ready.away?.players || ready.home.players.length !== 3 || ready.away.players.length !== 3 ||
          !getTeam(ready.home.favoriteTeamId) || !getTeam(ready.away.favoriteTeamId)) {
        setPvpStatus('상대 선수 정보를 확인하지 못했어. 방을 다시 만들어 줘.', true);
        return;
      }
      if (ready.courtTheme && COURT_THEMES.some((theme) => theme.id === ready.courtTheme)) {
        setCourtTheme(ready.courtTheme);
      }
      pvpHomeNickname = ready.home.nickname;
      pvpAwayNickname = ready.away.nickname;
      pvpHomeTeamId = ready.home.favoriteTeamId;
      pvpAwayTeamId = ready.away.favoriteTeamId;
      pvpMatchId = ready.matchId.toLowerCase();
      pvpMatchStartAt = Number.isFinite(ready.startAt) ? ready.startAt : Date.now() + 800;
      requestPvpClockSync(true);
      pvpResultSent = false;
      pvpResultVerified = false;
      pvpRoomPanel.hidden = true;
      pvpCreateButton.disabled = false;
      pvpJoinForm.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled = false;
      launchMatch(ready.home.players, ready.away.players, 0.7, 'pvp', null, ready.seed, ready.home.synergyId ?? null, ready.away.synergyId ?? null);
    } else if (message.type === 'quarter-waiting') {
      const quarter = Number(message.quarter);
      if (quarter === 1 && game?.quarterBreak) {
        pvpQuarterWaiting = true;
        syncQuarterBreakOverlay();
      }
    } else if (message.type === 'quarter-resume') {
      const quarter = Number(message.quarter);
      const resumeFrame = Number(message.frame);
      if (quarter === 1 && game?.quarterBreak && Number.isSafeInteger(resumeFrame) &&
          resumeFrame >= (pvpSession?.confirmedFrame ?? 0) && resumeFrame <= (pvpSession?.confirmedFrame ?? 0) + 600) {
        pvpQuarterWaiting = true;
        pvpResumeAtFrame = resumeFrame;
        syncQuarterBreakOverlay();
      }
    } else if (message.type === 'frame') {
      const frame = Number(message.frame);
      const home = message.home as GameInput;
      const away = message.away as GameInput;
      if (home && away) ensurePvpSession()?.addConfirmedFrame(frame, home, away);
    } else if (message.type === 'frames' && Array.isArray(message.frames)) {
      for (const item of message.frames) {
        if (!item || typeof item !== 'object') continue;
        const pair = item as { frame?: unknown; home?: GameInput; away?: GameInput };
        if (pair.home && pair.away) ensurePvpSession()?.addConfirmedFrame(Number(pair.frame), pair.home, pair.away);
      }
    } else if (message.type === 'verified-result') {
      const verifiedId = String(message.matchId ?? '').toLowerCase();
      if (verifiedId === pvpMatchId) {
        pvpResultVerified = true;
        void recordVerifiedPvpWin(verifiedId);
      }
    } else if (message.type === 'result-mismatch') {
      const note = String(message.message ?? '경기 결과가 일치하지 않아 순위 기록을 저장하지 않았습니다.');
      const statusNode = document.querySelector<HTMLElement>('#pvp-ranking-status');
      if (statusNode) statusNode.textContent = note;
      setPvpStatus(note, true);
    } else if (message.type === 'peer-left') {
      pvpStarted = false;
      setPvpStatus('상대의 연결이 끊어졌어. PVP 로비로 돌아가 새 방을 만들 수 있어.', true);
      if (game && game.state === 'playing') { game.announcement = '상대 연결이 끊겼습니다.'; game.announcementTimer = 4; }
    } else if (message.type === 'error') {
      const note = String(message.message ?? 'PVP 요청을 처리하지 못했어.');
      setPvpStatus(note, true);
      const statusNode = document.querySelector<HTMLElement>('#pvp-ranking-status');
      if (statusNode) statusNode.textContent = note;
    }
  });
  socket.addEventListener('close', () => {
    if (pvpSocket !== socket || pvpIntentionalClose) return;
    pvpSocket = null;
    pvpStarted = false;
    pvpQuarterWaiting = false;
    pvpResumeAtFrame = null;
    syncQuarterBreakOverlay();
    renderLobby();
    setPvpStatus('서버 연결이 종료됐어. 새 방을 만들어 다시 참가해 줘.', true);
  });
  socket.addEventListener('error', () => {
    if (pvpSocket === socket) setPvpStatus('PVP 서버에 연결하지 못했어. Cloudflare 게임 주소에서 다시 시도해 줘.', true);
  });
  renderLobby();
}
async function createPvpRoom(): Promise<void> {
  if (selectedPlayers.length !== 3) {
    setPvpStatus('먼저 선수를 정확히 3명 선택해 줘.', true);
    return;
  }
  pvpCreateButton.disabled = true;
  try {
    const result = await apiRequest<{ room: string; token: string }>('/api/pvp/create', {});
    connectPvpRoom(result.room, result.token, 'host');
  } catch (error) {
    pvpCreateButton.disabled = false;
    setPvpStatus(error instanceof Error ? error.message : '방을 만들지 못했어.', true);
  }
}
async function joinPvpRoom(roomRaw: string): Promise<void> {
  const room = roomRaw.trim().toUpperCase();
  if (selectedPlayers.length !== 3) {
    setPvpStatus('먼저 선수를 정확히 3명 선택해 줘.', true);
    return;
  }
  if (!/^[A-F0-9]{6}$/.test(room)) {
    setPvpStatus('방 코드는 영문 A~F와 숫자 0~9로 된 6자리야.', true);
    return;
  }
  const submit = pvpJoinForm.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  submit.disabled = true;
  try {
    const result = await apiRequest<{ room: string; token: string }>('/api/pvp/join', { room });
    connectPvpRoom(result.room, result.token, 'guest');
  } catch (error) {
    submit.disabled = false;
    setPvpStatus(error instanceof Error ? error.message : '방에 참가하지 못했어.', true);
  }
}
pvpCreateButton.addEventListener('click', () => void createPvpRoom());
pvpJoinForm.addEventListener('submit', (event) => {
  event.preventDefault();
  void joinPvpRoom(pvpRoomCodeInput.value);
});
pvpRoomCodeInput.addEventListener('input', () => {
  pvpRoomCodeInput.value = pvpRoomCodeInput.value.toUpperCase().replace(/[^A-F0-9]/g, '').slice(0, 6);
});
type PvpLeaderboardRow = { username: string; nickname: string; wins: number };
type LeagueLeaderboardRow = { username: string; nickname: string; wins: number; championships: number; ai_level: number; seasons: number };
type LeaderboardTab = 'pvp' | 'league';
let leaderboardTab: LeaderboardTab = 'pvp';
const leaderboardOverlay = document.createElement('section');
leaderboardOverlay.id = 'leaderboard-overlay';
leaderboardOverlay.className = 'leaderboard-overlay';
leaderboardOverlay.hidden = true;
leaderboardOverlay.innerHTML = `
  <div class="leaderboard-backdrop" data-leaderboard-close></div>
  <section class="leaderboard-modal" role="dialog" aria-modal="true" aria-labelledby="leaderboard-title">
    <header class="leaderboard-header"><div><span>GLOBAL RANKING</span><h2 id="leaderboard-title">N-OH-BA 순위표</h2><small>계정별 누적 기록 · 서버 저장</small></div>
      <button class="leaderboard-close" id="leaderboard-close" type="button" aria-label="순위표 닫기">×</button></header>
    <div class="leaderboard-tabs">
      <button type="button" id="leaderboard-pvp-tab" class="is-active">실시간 대전 승리</button>
      <button type="button" id="leaderboard-league-tab">리그 성적</button>
    </div>
    <p class="leaderboard-status" id="leaderboard-status" role="status">순위표를 불러오는 중...</p>
    <div class="leaderboard-table-wrap"><table class="leaderboard-table"><thead id="leaderboard-head"></thead><tbody id="leaderboard-body"></tbody></table></div>
    <footer class="leaderboard-footer"><span>순위는 계정에 저장된 누적 성적으로 집계돼.</span><span id="leaderboard-count"></span></footer>
  </section>`;
document.body.appendChild(leaderboardOverlay);
const leaderboardStatus = leaderboardOverlay.querySelector<HTMLElement>('#leaderboard-status')!;
const leaderboardHead = leaderboardOverlay.querySelector<HTMLElement>('#leaderboard-head')!;
const leaderboardBody = leaderboardOverlay.querySelector<HTMLElement>('#leaderboard-body')!;
const leaderboardCount = leaderboardOverlay.querySelector<HTMLElement>('#leaderboard-count')!;
const pvpLeaderboardTab = leaderboardOverlay.querySelector<HTMLButtonElement>('#leaderboard-pvp-tab')!;
const leagueLeaderboardTab = leaderboardOverlay.querySelector<HTMLButtonElement>('#leaderboard-league-tab')!;
function openLeaderboard(): void {
  leaderboardOverlay.hidden = false;
  void loadLeaderboard(leaderboardTab);
}
function closeLeaderboard(): void { leaderboardOverlay.hidden = true; }
async function loadLeaderboard(tab: LeaderboardTab): Promise<void> {
  leaderboardTab = tab;
  pvpLeaderboardTab.classList.toggle('is-active', tab === 'pvp');
  leagueLeaderboardTab.classList.toggle('is-active', tab === 'league');
  leaderboardStatus.textContent = '순위표를 불러오는 중...';
  leaderboardStatus.classList.remove('is-error');
  leaderboardBody.innerHTML = '';
  leaderboardCount.textContent = '';
  try {
    if (tab === 'pvp') {
      const data = await apiRequest<{ entries: PvpLeaderboardRow[] }>('/api/leaderboard/pvp');
      leaderboardHead.innerHTML = '<tr><th>순위</th><th>플레이어</th><th>승리</th></tr>';
      leaderboardBody.innerHTML = data.entries.length ? data.entries.map((entry, index) =>
        '<tr class="' + (getProfile()?.username === entry.username ? 'is-me' : '') + '"><td>' + (index + 1) +
        '</td><td><strong>' + escapeText(entry.nickname) + '</strong><small>@' + escapeText(entry.username) + '</small></td><td><b>' +
        entry.wins.toLocaleString('ko-KR') + '승</b></td></tr>'
      ).join('') : '<tr><td colspan="3" class="leaderboard-empty">아직 등록된 PVP 승리 기록이 없습니다.</td></tr>';
      leaderboardStatus.textContent = '온라인 대전에서 승리한 계정 순위야.';
      leaderboardCount.textContent = data.entries.length + '명';
    } else {
      const data = await apiRequest<{ entries: LeagueLeaderboardRow[] }>('/api/leaderboard/league');
      leaderboardHead.innerHTML = '<tr><th>순위</th><th>플레이어</th><th>승리</th><th>우승</th><th>AI 단계</th></tr>';
      leaderboardBody.innerHTML = data.entries.length ? data.entries.map((entry, index) =>
        '<tr class="' + (getProfile()?.username === entry.username ? 'is-me' : '') + '"><td>' + (index + 1) +
        '</td><td><strong>' + escapeText(entry.nickname) + '</strong><small>@' + escapeText(entry.username) + '</small></td><td>' +
        entry.wins.toLocaleString('ko-KR') + '</td><td>' + entry.championships.toLocaleString('ko-KR') + '</td><td>' +
        escapeText(AI_LEVELS[Math.max(0, Math.min(AI_LEVELS.length - 1, entry.ai_level - 1))]?.name ?? '초급 1') +
        '</td></tr>'
      ).join('') : '<tr><td colspan="5" class="leaderboard-empty">아직 등록된 리그 승리 기록이 없습니다.</td></tr>';
      leaderboardStatus.textContent = '리그 누적 승리를 우선으로, 우승 횟수와 최고 AI 단계로 동률을 가려.';
      leaderboardCount.textContent = data.entries.length + '명';
    }
  } catch (error) {
    leaderboardHead.innerHTML = '';
    leaderboardBody.innerHTML = '<tr><td colspan="5" class="leaderboard-empty">순위표를 불러오지 못했습니다.</td></tr>';
    leaderboardStatus.textContent = error instanceof Error ? error.message : '서버에 연결할 수 없습니다.';
    leaderboardStatus.classList.add('is-error');
  }
}
leaderboardButton.addEventListener('click', openLeaderboard);
leaderboardOverlay.querySelector<HTMLButtonElement>('#leaderboard-close')!.addEventListener('click', closeLeaderboard);
leaderboardOverlay.querySelector<HTMLElement>('[data-leaderboard-close]')!.addEventListener('click', closeLeaderboard);
pvpLeaderboardTab.addEventListener('click', () => void loadLeaderboard('pvp'));
leagueLeaderboardTab.addEventListener('click', () => void loadLeaderboard('league'));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !leaderboardOverlay.hidden) closeLeaderboard();
});

pvpCopyButton.addEventListener('click', () => {
  if (!pvpRoomCode) return;
  if (!navigator.clipboard?.writeText) {
    setPvpStatus('방 코드: ' + pvpRoomCode);
    return;
  }
  void navigator.clipboard.writeText(pvpRoomCode)
    .then(() => setPvpStatus('방 코드 ' + pvpRoomCode + ' 복사 완료!'))
    .catch(() => setPvpStatus('방 코드: ' + pvpRoomCode));
});

// ---------------------------------------------------------------------------
// Main loop

function getInput(output?: GameInput): GameInput {
  const keyX = (isHeld('arrowright') || isHeld('d') ? 1 : 0) - (isHeld('arrowleft') || isHeld('a') ? 1 : 0);
  const keyY = (isHeld('arrowdown') || isHeld('s') ? 1 : 0) - (isHeld('arrowup') || isHeld('w') ? 1 : 0);
  const useStick = stick.pointerId !== null;
  const input = output ?? { ...EMPTY_PVP_INPUT };
  input.moveX = useStick ? stick.x : keyX;
  input.moveY = useStick ? stick.y : keyY;
  input.turbo = isHeld('shift') || (useStick && stick.sprint);
  const actions = mapGameActionKeys(passKey, pressed, isHeld, released);
  input.passPressed = actions.passPressed;
  input.shootPressed = actions.shootPressed;
  input.shootHeld = actions.shootHeld;
  input.shootReleased = actions.shootReleased;
  input.switchPressed = pressed.has('c');
  return input;
}

const frameLoop = createFrameLoop(frame, {
  request: (callback) => window.requestAnimationFrame(callback),
  cancel: (handle) => window.cancelAnimationFrame(handle)
});

function startFrameLoop(): void {
  if (paused || showResult || !game || game.state !== 'playing' ||
      !isGameActive() || document.visibilityState !== 'visible') return;
  frameLoop.start();
}

function stopFrameLoop(): void {
  frameLoop.stop();
}

function isGamePlaying(): boolean {
  return game?.state === 'playing';
}

/** Handles a completed match without narrowing the live engine state in the frame loop. */
function handleCompletedMatch(): boolean {
  const completedGame = game;
  if (!completedGame || completedGame.state !== 'result') return false;
  if (completedGame.result) renderResult(completedGame.result);
  stopFrameLoop();
  return true;
}

function frame(timestamp: number): void {
  if (!lastFrame) lastFrame = timestamp;
  const elapsed = Math.min(0.1, (timestamp - lastFrame) / 1000);
  lastFrame = timestamp;

  if (!game || !isGameActive()) {
    stopFrameLoop();
    return;
  }
  // A match can enter the result state between render intervals. Handle it before
  // the playing-state guard, otherwise the loop exits without showing results or paying rewards.
  if (handleCompletedMatch()) return;
  if (!isGamePlaying()) {
    stopFrameLoop();
    return;
  }
  if (paused) {
    pressed.clear();
    released.clear();
    stopFrameLoop();
    return;
  }
  if (matchMode === 'pvp') {
    const session = pvpStarted && pvpSocket?.readyState === WebSocket.OPEN && game.state === 'playing'
      ? ensurePvpSession() : null;
    if (session) {
      requestPvpClockSync();
      // Both peers follow the room clock, so lost device time is made up instead of drifting behind.
      const serverNow = getPvpServerNowMs(performance.now(), pvpServerClockOffsetMs);
      const clockFrame = Math.max(0, Math.floor((serverNow - pvpMatchStartAt) / (FIXED_DT * 1000)));
      let produced = 0;
      while (session.localFrame < clockFrame + PVP_LOCAL_INPUT_DELAY_FRAMES && session.canAddLocalInput() &&
             produced < PVP_MAX_INPUT_FRAMES_PER_TICK && pvpOutgoingCount < PVP_MAX_PENDING_INPUT_FRAMES) {
        const slot = pvpOutgoingBatch[(pvpOutgoingHead + pvpOutgoingCount) % PVP_MAX_PENDING_INPUT_FRAMES];
        const input = slot.input;
        if (game.quarterBreak) Object.assign(input, EMPTY_PVP_INPUT);
        else getInput(input);
        if (produced > 0) {
          // Button presses belong to one frame only.
          input.passPressed = false; input.shootPressed = false;
          input.shootReleased = false; input.switchPressed = false;
        }
        slot.frame = session.addLocalInput(input);
        pvpOutgoingCount += 1;
        produced += 1;
      }
      if (produced > 0) { pressed.clear(); released.clear(); }
      flushPvpInputBatch();
      session.advance(clockFrame, pvpRollbackHooks, PVP_MAX_SIMULATION_STEPS_PER_FRAME);
      if (pvpResumeAtFrame !== null && session.confirmedFrame > pvpResumeAtFrame && !game.quarterBreak) {
        pvpResumeAtFrame = null;
        pvpQuarterWaiting = false;
      }
    }
    decayPvpRenderOffsets(elapsed);
    let renderCostMs = 0;
    if (timestamp - lastPvpRenderTimestamp >= pvpActiveRenderInterval) {
      lastPvpRenderTimestamp = timestamp;
      const renderStartedAt = performance.now();
      syncTouchLabels(); syncTrainingHud(); syncQuarterBreakOverlay();
      renderPvpGame(context!, game);
      if (game.state === 'result' && game.result) renderResult(game.result);
      renderCostMs = performance.now() - renderStartedAt;
    }
    observePvpRenderLoad(elapsed, renderCostMs);
    return;
  }
  if (game.quarterBreak) {
    pressed.clear();
    released.clear();
    accumulator = 0;
    if (timestamp - lastGameRenderTimestamp >= GAME_RENDER_INTERVAL) {
      lastGameRenderTimestamp = timestamp;
      syncTouchLabels();
      syncTrainingHud();
      syncQuarterBreakOverlay();
      renderGame(context!, game);
    }
    stopFrameLoop();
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
  if (timestamp - lastGameRenderTimestamp < GAME_RENDER_INTERVAL) return;
  lastGameRenderTimestamp = timestamp;
  syncTouchLabels();
  syncTrainingHud();
  syncQuarterBreakOverlay();
  renderGame(context!, game);
  if (game.state === 'result' && game.result) renderResult(game.result);
}


// ---------------------------------------------------------------------------
// Player and gold trading

interface OnlineTrader {
  username: string;
  nickname: string;
  last_seen: number;
  playerIds: string[];
  is_self: boolean;
}
interface TradeRecord {
  id: string;
  from_user_id: number;
  to_user_id: number;
  offered_player_id: string | null;
  offered_gold: number;
  requested_player_id: string | null;
  requested_gold: number;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
  created: number;
  expires: number;
  from_username: string;
  from_nickname: string;
  to_username: string;
  to_nickname: string;
}
let tradeUsers: OnlineTrader[] = [];
let selectedTradeTarget: OnlineTrader | null = null;
let tradePollTimer = 0;
let tradeRefreshing = false;

function setTradeStatus(message: string, isError = false): void {
  tradeStatus.textContent = message;
  tradeStatus.classList.toggle('is-error', isError);
}

function tradePlayerName(id: string | null): string {
  if (!id) return '';
  const player = findPlayer(id);
  return player ? localizePlayerName(player.name) : id;
}

function tradeAssetSummary(playerId: string | null, gold: number): string {
  const parts: string[] = [];
  if (playerId) parts.push(tradePlayerName(playerId));
  if (gold > 0) parts.push(gold.toLocaleString('ko-KR') + 'G');
  return parts.join(' + ') || '없음';
}

function tradeStatusLabel(status: TradeRecord['status']): string {
  return ({
    pending: '응답 대기',
    accepted: '거래 완료',
    declined: '거절됨',
    cancelled: '취소됨',
    expired: '만료됨'
  } as const)[status] ?? '상태 확인';
}

function renderTradeOnlineUsers(): void {
  tradeOnlineCount.textContent = tradeUsers.length + '명';
  if (!tradeUsers.length) {
    tradeOnlineList.innerHTML = '<p class="trade-empty">현재 온라인인 이용자가 없습니다. 잠시 후 다시 확인해 주세요.</p>';
    return;
  }
  tradeOnlineList.innerHTML = tradeUsers.map((user) => {
    const active = selectedTradeTarget?.username === user.username;
    const count = user.playerIds.length;
    const isSelf = user.is_self;
    return '<button class="trade-user-card ' + (active ? 'selected' : '') + (isSelf ? ' is-self' : '') +
      '" type="button" data-trade-user="' + escapeText(user.username) + '" aria-pressed="' + active + '"' +
      (isSelf ? ' disabled aria-label="' + escapeText(user.nickname) + ', 내 계정"' : '') + '>' +
      '<span class="trade-user-dot"></span><span class="trade-user-copy"><strong>' +
      escapeText(user.nickname) + '</strong><small>@' + escapeText(user.username) +
      ' · 거래 가능 선수 ' + count + '명</small></span><b>' + (isSelf ? '나' : active ? '선택됨' : '거래') + '</b></button>';
  }).join('');
}

function renderTradeSelect(select: HTMLSelectElement, playerIds: string[], emptyLabel: string): void {
  const options = playerIds.map((id) => {
    const player = findPlayer(id);
    if (!player) return '';
    return '<option value="' + escapeText(id) + '">' + escapeText(localizePlayerName(player.name)) +
      ' · ' + player.position + ' · #' + player.number + '</option>';
  }).join('');
  select.innerHTML = '<option value="">' + emptyLabel + '</option>' + options;
}

function renderTradeTarget(): void {
  const target = selectedTradeTarget;
  tradeTargetLabel.textContent = target ? target.nickname + ' (@' + target.username + ')' : '상대 미선택';
  const excluded = new Set([...selectedPlayers, ...getSavedLineup()].map((player) => player.id));
  const ownPlayers = getOwnedPlayers()
    .filter((player) => !STARTER_PLAYERS.some((starter) => starter.id === player.id) && !excluded.has(player.id))
    .map((player) => player.id);
  renderTradeSelect(tradeOfferPlayer, ownPlayers, ownPlayers.length ? '선수 선택 안 함' : '거래 가능 선수 없음');
  renderTradeSelect(tradeRequestPlayer, target?.playerIds ?? [], target?.playerIds.length ? '선수 선택 안 함' : '상대가 거래 가능한 선수 없음');
  const enabled = !!target;
  tradeOfferPlayer.disabled = !enabled || ownPlayers.length === 0;
  tradeRequestPlayer.disabled = !enabled || (target?.playerIds.length ?? 0) === 0;
  tradeOfferGold.disabled = !enabled;
  tradeRequestGold.disabled = !enabled;
  tradeSubmitButton.disabled = !enabled;
  if (!target) setTradeStatus('먼저 왼쪽에서 거래 상대를 선택하세요.');
}

function renderTradeCards(container: HTMLDivElement, trades: TradeRecord[], direction: 'incoming' | 'outgoing'): void {
  if (!trades.length) {
    container.innerHTML = '<p class="trade-empty">' + (direction === 'incoming' ? '받은 거래가 없습니다.' : '보낸 거래가 없습니다.') + '</p>';
    return;
  }
  container.innerHTML = trades.map((trade) => {
    const counterparty = direction === 'incoming' ? trade.from_nickname : trade.to_nickname;
    const date = new Date(trade.created).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    let actions = '';
    if (trade.status === 'pending' && direction === 'incoming') {
      actions = '<div class="trade-card-actions">' +
        '<button class="arcade-btn" type="button" data-trade-respond="accept" data-trade-id="' + trade.id + '">수락</button>' +
        '<button class="arcade-btn secondary" type="button" data-trade-respond="decline" data-trade-id="' + trade.id + '">거절</button></div>';
    } else if (trade.status === 'pending') {
      actions = '<div class="trade-card-actions"><button class="hud-btn" type="button" data-trade-cancel="' + trade.id + '">요청 취소</button></div>';
    }
    return '<article class="trade-card"><header><strong>' + escapeText(counterparty) +
      '</strong><span class="trade-state ' + trade.status + '">' + tradeStatusLabel(trade.status) + '</span></header>' +
      '<p><b>' + (direction === 'incoming' ? '상대가 제시' : '내가 제시') + '</b><span>' +
      escapeText(tradeAssetSummary(trade.offered_player_id, trade.offered_gold)) + '</span></p>' +
      '<div class="trade-card-arrow">⇄</div><p><b>' +
      (direction === 'incoming' ? '내가 받을 내용' : '상대에게 요청') + '</b><span>' +
      escapeText(tradeAssetSummary(trade.requested_player_id, trade.requested_gold)) +
      '</span></p><small>' + date + ' · ' + (trade.status === 'pending' ? '24시간 내 응답' : '처리 기록') +
      '</small>' + actions + '</article>';
  }).join('');
}

function renderTradeHistory(incoming: TradeRecord[], outgoing: TradeRecord[]): void {
  renderTradeCards(tradeIncomingList, incoming, 'incoming');
  renderTradeCards(tradeOutgoingList, outgoing, 'outgoing');
}

async function refreshTradeData(): Promise<void> {
  if (!isLoggedIn() || tradeRefreshing) return;
  tradeRefreshing = true;
  try {
    const [online, history, session] = await Promise.all([
      apiRequest<{ users: OnlineTrader[] }>('/api/online/users'),
      apiRequest<{ incoming: TradeRecord[]; outgoing: TradeRecord[] }>('/api/trades/list'),
      apiRequest<{ save: SaveData }>('/api/me')
    ]);
    if (!isGameActive()) {
      const localIds = getOwnedPlayers().map((player) => player.id).sort().join('|');
      const serverIds = [...session.save.owned].sort().join('|');
      if (session.save.gold !== getGold() || localIds !== serverIds) applySave(session.save);
    }
    const previousTarget = selectedTradeTarget?.username ?? '';
    tradeUsers = online.users ?? [];
    selectedTradeTarget = tradeUsers.find((user) => user.username === previousTarget) ?? null;
    renderTradeOnlineUsers();
    if (previousTarget !== (selectedTradeTarget?.username ?? '')) renderTradeTarget();
    renderTradeHistory(history.incoming ?? [], history.outgoing ?? []);
  } catch (error) {
    setTradeStatus(error instanceof Error ? error.message : '거래 정보를 불러오지 못했습니다.', true);
  } finally {
    tradeRefreshing = false;
  }
}

async function openTradeOverlay(): Promise<void> {
  if (!isLoggedIn()) {
    openAccount();
    return;
  }
  tradeOverlay.hidden = false;
  setTradeStatus('온라인 이용자와 거래 내역을 불러오는 중...');
  await refreshTradeData();
  window.clearInterval(tradePollTimer);
  tradePollTimer = window.setInterval(() => { void refreshTradeData(); }, 12_000);
  tradeRefreshButton.focus({ preventScroll: true });
}

function closeTradeOverlay(): void {
  tradeOverlay.hidden = true;
  window.clearInterval(tradePollTimer);
  tradePollTimer = 0;
}

tradeButton.addEventListener('click', () => { void openTradeOverlay(); });
tradeCloseButton.addEventListener('click', closeTradeOverlay);
tradeOverlay.querySelectorAll<HTMLElement>('[data-trade-close]').forEach((element) => element.addEventListener('click', closeTradeOverlay));
tradeRefreshButton.addEventListener('click', () => { void refreshTradeData(); });

tradeOnlineList.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-trade-user]');
  const username = button?.dataset.tradeUser;
  if (!username) return;
  selectedTradeTarget = tradeUsers.find((user) => user.username === username && !user.is_self) ?? null;
  renderTradeOnlineUsers();
  renderTradeTarget();
  if (selectedTradeTarget) setTradeStatus(selectedTradeTarget.nickname + ' 님에게 보낼 거래 조건을 작성하세요.');
});

tradeForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!selectedTradeTarget) {
    setTradeStatus('먼저 거래 상대를 선택하세요.', true);
    return;
  }
  const offeredGold = Number(tradeOfferGold.value || 0);
  const requestedGold = Number(tradeRequestGold.value || 0);
  if (!Number.isSafeInteger(offeredGold) || offeredGold < 0 || offeredGold > getGold()) {
    setTradeStatus('제시할 골드는 현재 보유량 안에서 입력해 주세요.', true);
    return;
  }
  if (!Number.isSafeInteger(requestedGold) || requestedGold < 0) {
    setTradeStatus('요청할 골드는 0 이상의 정수로 입력해 주세요.', true);
    return;
  }
  if (!tradeOfferPlayer.value && offeredGold === 0) {
    setTradeStatus('제시할 선수나 골드를 하나 이상 입력하세요.', true);
    return;
  }
  if (!tradeRequestPlayer.value && requestedGold === 0) {
    setTradeStatus('요청할 선수나 골드를 하나 이상 입력하세요.', true);
    return;
  }
  const targetUsername = selectedTradeTarget.username;
  tradeSubmitButton.disabled = true;
  apiRequest('/api/trades/create', {
    targetUsername,
    offeredPlayerId: tradeOfferPlayer.value || null,
    offeredGold,
    requestedPlayerId: tradeRequestPlayer.value || null,
    requestedGold
  }).then(() => {
    tradeForm.reset();
    setTradeStatus(targetUsername + ' 님에게 거래 요청을 보냈습니다. 수락되기 전까지 선수와 골드는 이동하지 않습니다.');
    renderTradeTarget();
    return refreshTradeData();
  }).catch((error: unknown) => {
    setTradeStatus(error instanceof Error ? error.message : '거래 요청을 보내지 못했습니다.', true);
  }).finally(() => {
    tradeSubmitButton.disabled = !selectedTradeTarget;
  });
});

tradeIncomingList.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-trade-respond]');
  const id = button?.dataset.tradeId;
  const decision = button?.dataset.tradeRespond;
  if (!id || (decision !== 'accept' && decision !== 'decline')) return;
  button.disabled = true;
  apiRequest<{ save?: SaveData }>('/api/trades/respond', { id, decision }).then((data) => {
    if (decision === 'accept' && data.save) applySave(data.save);
    setTradeStatus(decision === 'accept' ? '거래가 성사되었습니다. 선수와 골드가 교환되었습니다.' : '거래 요청을 거절했습니다.');
    return refreshTradeData();
  }).catch((error: unknown) => {
    setTradeStatus(error instanceof Error ? error.message : '거래 요청을 처리하지 못했습니다.', true);
    return refreshTradeData();
  });
});

tradeOutgoingList.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-trade-cancel]');
  const id = button?.dataset.tradeCancel;
  if (!id) return;
  button.disabled = true;
  apiRequest('/api/trades/cancel', { id }).then(() => {
    setTradeStatus('보낸 거래 요청을 취소했습니다.');
    return refreshTradeData();
  }).catch((error: unknown) => {
    setTradeStatus(error instanceof Error ? error.message : '거래 요청을 취소하지 못했습니다.', true);
    return refreshTradeData();
  });
});

window.addEventListener('keydown', (event) => {
  if (tradeOverlay.hidden) return;
  if (event.key === 'Escape') closeTradeOverlay();
});

// ---------------------------------------------------------------------------
// Accounts

const accountBox = document.querySelector<HTMLDivElement>('#account-box')!;
const accountName = document.querySelector<HTMLSpanElement>('#account-name')!;
const accountButton = document.querySelector<HTMLButtonElement>('#account-btn')!;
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
  accountName.textContent = profile ? profile.nickname : '게스트';
  accountName.title = profile ? '아이디: ' + profile.username : '로그인하지 않으면 이 기기에만 저장돼요';
  accountButton.textContent = isLoggedIn() ? '로그아웃' : '로그인';
}

async function sendPresenceHeartbeat(): Promise<void> {
  if (!isLoggedIn() || document.visibilityState !== 'visible') return;
  try {
    await apiRequest('/api/presence/heartbeat', {});
  } catch {
    // The regular account/session UI reports expired sessions when used.
  }
}

/** Re-reads the lobby after switching between the guest save and an account save. */
function applySave(save: SaveData | null): void {
  useAccountSave(save);
  leagueCareer = getLeagueCareer();
  selectedPlayers = getSavedLineup();
  focusedPlayer = selectedPlayers[0] ?? STARTER_PLAYERS[0];
  cpuPlayers = [];
  syncAccountUi();
  syncFavoriteTeamUi();
  renderRoster();
  renderLobby();
  if (getTeam(leagueCareer.favoriteTeamId)) favoriteTeamSetup.hidden = true;
  else openFavoriteTeamSetup();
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
accountCancel.addEventListener('click', () => {
  accountOverlay.hidden = true;
  if (!getTeam(leagueCareer.favoriteTeamId)) openFavoriteTeamSetup();
});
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

// The account features exist only where the N-OH-BA server runs (Cloudflare);
// a static mirror such as GitHub Pages keeps the guest-only game.
window.setInterval(() => { void sendPresenceHeartbeat(); }, 30_000);

void serverAvailable().then(async (online) => {
  if (online) {
    accountBox.hidden = false;
    tradeButton.hidden = false;
    syncAccountUi();
    if (hasStoredToken()) {
      const session = await restoreSession<SaveData>();
      if (session) { applySave(session.save); void sendPresenceHeartbeat(); }
      else syncAccountUi();
    }
    // Not logged in: start with the login screen (guests can skip it).
    if (!isLoggedIn() && !isGameActive()) {
      openAccount(true);
      return;
    }
  }
  syncFavoriteTeamUi();
  if (!getTeam(leagueCareer.favoriteTeamId)) openFavoriteTeamSetup();
}).catch(() => {
  syncFavoriteTeamUi();
  if (!getTeam(leagueCareer.favoriteTeamId)) openFavoriteTeamSetup();
});

setTouchMode(detectTouchDevice());
updateControlHints();
renderRoster();
renderLobby();
startFrameLoop();
