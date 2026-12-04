import './gm.css';
import { PLAYERS, STARTER_PLAYERS, findPlayer, type PlayerProfile } from './players';
import { localizePlayerName } from './localization';
import { rarityOf, RARITY_LABEL } from './economy';

type AccountSummary = {
  username: string;
  nickname: string;
  created: number;
  gold: number;
  player_count: number;
  draws: number;
  last_seen: number;
  is_online: boolean;
};
type AccountDetail = {
  username: string;
  nickname: string;
  created: number;
  gold: number;
  owned: string[];
  draws: number;
  lineup: string[];
  last_seen: number;
  is_online: boolean;
};
type AccountListResponse = { accounts: AccountSummary[]; total: number; limit: number };
type AccountResponse = { account: AccountDetail; save: unknown; changed?: boolean };
type StatusResponse = { initialized: boolean };

const app = document.querySelector<HTMLDivElement>('#gm-app');
if (!app) throw new Error('GM 화면을 표시할 수 없습니다.');

const TOKEN_KEY = 'nohba-gm-token';
const catalog = [...STARTER_PLAYERS, ...PLAYERS];
let gmToken: string | null = readToken();
let accounts: AccountSummary[] = [];
let selected: AccountDetail | null = null;
let busy = false;

function readToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
function saveToken(token: string | null): void {
  gmToken = token;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* Session remains available for this visit. */ }
}
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char));
}
function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error('GM 화면 구성 요소를 찾을 수 없습니다: ' + selector);
  return found;
}
async function request<T>(path: string, body?: unknown, authenticated = true): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authenticated && gmToken) headers['X-GM-Session'] = gmToken;
  let response: Response;
  try {
    response = await fetch('/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store'
    });
  } catch {
    throw new Error('서버에 연결할 수 없습니다. 게임의 GM 주소로 접속했는지 확인해 주세요.');
  }
  let data: { ok?: boolean; error?: string } & Record<string, unknown> = {};
  try { data = await response.json(); } catch { /* handled below */ }
  if (!response.ok || !data.ok) {
    if (response.status === 401 && authenticated) saveToken(null);
    throw new Error(data.error ?? '요청을 처리하지 못했습니다. (' + response.status + ')');
  }
  return data as T;
}

app.innerHTML = [
  '<div class="gm-shell">',
  '  <header class="gm-topbar"><a class="gm-brand" href="/"><span class="gm-mark">NB</span><span><strong>N-OH-BA</strong><small>GM CONTROL CENTER</small></span></a><span class="gm-top-tag">PRIVATE ADMIN CONSOLE</span></header>',
  '  <main class="gm-main">',
  '    <section id="gm-auth" class="gm-auth-card" hidden>',
  '      <div class="gm-kicker">OWNER ACCESS ONLY</div><h1 id="gm-auth-title">GM 로그인</h1><p id="gm-auth-copy">관리자 비밀번호를 입력해 주세요.</p>',
  '      <form id="gm-setup-form" hidden>',
  '        <label>최초 등록 코드<input id="gm-bootstrap-code" type="password" autocomplete="off" required placeholder="전달받은 1회용 등록 코드"></label>',
  '        <label>새 GM 비밀번호<input id="gm-new-password" type="password" minlength="10" maxlength="64" autocomplete="new-password" required placeholder="10자 이상"></label>',
  '        <label>비밀번호 확인<input id="gm-confirm-password" type="password" minlength="10" maxlength="64" autocomplete="new-password" required placeholder="비밀번호 다시 입력"></label>',
  '        <button class="gm-primary" type="submit">GM 계정 최초 등록</button>',
  '      </form>',
  '      <form id="gm-login-form">',
  '        <label>GM 비밀번호<input id="gm-password" type="password" minlength="10" maxlength="64" autocomplete="current-password" required placeholder="설정한 GM 비밀번호"></label>',
  '        <button class="gm-primary" type="submit">GM 로그인</button>',
  '      </form>',
  '      <p id="gm-auth-status" class="gm-status" role="status" aria-live="polite"></p>',
  '      <p class="gm-security-note">이 계정은 일반 게임 계정과 별개입니다. GM 관리 권한은 한 개만 생성되며 일반 회원가입으로 만들 수 없습니다.</p>',
  '    </section>',
  '    <section id="gm-dashboard" hidden>',
  '      <div class="gm-dashboard-head"><div><div class="gm-kicker">ADMINISTRATION</div><h1>플레이어 관리</h1><p>계정의 선수 보유 현황과 재화를 직접 관리합니다.</p></div><button id="gm-logout" class="gm-quiet-btn" type="button">로그아웃</button></div>',
  '      <div class="gm-grid">',
  '        <aside class="gm-panel gm-accounts-panel"><div class="gm-panel-title"><h2>등록 계정</h2><span id="gm-total-count">불러오는 중</span></div><form id="gm-search-form" class="gm-search"><input id="gm-search" type="search" placeholder="아이디 또는 닉네임 검색" autocomplete="off"><button type="submit">검색</button></form><div id="gm-account-list" class="gm-account-list"><p class="gm-empty">계정 목록을 불러오는 중...</p></div></aside>',
  '        <section id="gm-detail" class="gm-panel gm-detail" hidden><div class="gm-empty-state" id="gm-empty-state"><strong>관리할 계정을 선택하세요.</strong><span>왼쪽 목록에서 플레이어를 선택하면 상세 관리가 열립니다.</span></div>',
  '          <div id="gm-account-detail" hidden>',
  '            <div class="gm-account-header"><div><div class="gm-kicker">SELECTED PLAYER</div><h2 id="gm-selected-name">플레이어</h2><p id="gm-selected-meta"></p></div><div class="gm-stat-chips"><span><small>골드</small><b id="gm-selected-gold">0 G</b></span><span><small>보유 선수</small><b id="gm-selected-players">0명</b></span></div></div>',
  '            <section class="gm-section"><div class="gm-section-heading"><h3>재화 관리</h3><span>GOLD CONTROL</span></div><p>원하는 수량을 지급하거나 회수하고, 보유량 자체를 설정할 수 있습니다.</p><label class="gm-field-label" for="gm-gold-amount">골드 수량</label><input id="gm-gold-amount" class="gm-number-input" type="number" min="0" step="1" inputmode="numeric" placeholder="예: 100000"><div class="gm-actions"><button id="gm-gold-add" class="gm-primary" type="button">지급 +</button><button id="gm-gold-subtract" class="gm-secondary" type="button">회수 −</button><button id="gm-gold-set" class="gm-secondary" type="button">보유량 설정</button></div></section>',
  '            <section class="gm-section"><div class="gm-section-heading"><h3>선수 관리</h3><span>PLAYER ROSTER</span></div><p>검색창이 비어 있으면 기본 선수 5명이 먼저 표시됩니다. 이름·포지션·선수 ID로 전체 선수를 검색할 수 있습니다.</p><label class="gm-field-label" for="gm-player-search">선수 이름 또는 포지션</label><input id="gm-player-search" class="gm-text-input" type="search" placeholder="기본 선수 자동 표시 · 이름 / PG / 선수 ID" autocomplete="off"><div id="gm-player-results" class="gm-player-results"><p class="gm-empty">기본 선수 목록을 불러오는 중...</p></div><h4 class="gm-owned-heading">현재 보유 선수</h4><div id="gm-owned-list" class="gm-owned-list"></div></section>',
  '            <p id="gm-action-status" class="gm-status" role="status" aria-live="polite"></p>',
  '          </div>',
  '        </section>',
  '      </div>',
  '      <footer class="gm-footer"><span>서버 저장 데이터에 즉시 반영됩니다.</span><span>GM ID · 단일 관리자 계정</span></footer>',
  '    </section>',
  '  </main>',
  '</div>'
].join('');

const authView = element<HTMLElement>('#gm-auth');
const dashboard = element<HTMLElement>('#gm-dashboard');
const authTitle = element<HTMLElement>('#gm-auth-title');
const authCopy = element<HTMLElement>('#gm-auth-copy');
const setupForm = element<HTMLFormElement>('#gm-setup-form');
const loginForm = element<HTMLFormElement>('#gm-login-form');
const authStatus = element<HTMLElement>('#gm-auth-status');
const actionStatus = element<HTMLElement>('#gm-action-status');
const searchForm = element<HTMLFormElement>('#gm-search-form');
const searchInput = element<HTMLInputElement>('#gm-search');
const accountList = element<HTMLDivElement>('#gm-account-list');
const totalCount = element<HTMLElement>('#gm-total-count');
const detail = element<HTMLElement>('#gm-detail');
const emptyState = element<HTMLElement>('#gm-empty-state');
const accountDetail = element<HTMLElement>('#gm-account-detail');
const playerSearch = element<HTMLInputElement>('#gm-player-search');
const playerResults = element<HTMLDivElement>('#gm-player-results');
const ownedList = element<HTMLDivElement>('#gm-owned-list');
const goldAmount = element<HTMLInputElement>('#gm-gold-amount');

function status(target: HTMLElement, message: string, error = false): void {
  target.textContent = message;
  target.classList.toggle('is-error', error);
}
function showAuth(setup: boolean): void {
  authView.hidden = false;
  dashboard.hidden = true;
  setupForm.hidden = !setup;
  loginForm.hidden = setup;
  authTitle.textContent = setup ? 'GM 최초 설정' : 'GM 로그인';
  authCopy.textContent = setup
    ? '일회용 등록 코드로 관리자 계정을 한 번만 만들고, 사용할 비밀번호를 직접 설정하세요.'
    : '설정한 GM 전용 비밀번호로 로그인하세요.';
}
function showDashboard(): void {
  authView.hidden = true;
  dashboard.hidden = false;
}
function renderAccounts(): void {
  if (!accounts.length) {
    accountList.innerHTML = '<p class="gm-empty">일치하는 계정이 없습니다.</p>';
    return;
  }
  accountList.innerHTML = accounts.map((row) =>
    '<button class="gm-account-row' + (selected?.username === row.username ? ' is-active' : '') + '" type="button" data-account="' + escapeHtml(row.username) + '">' +
      '<span class="gm-account-identity"><strong>' + escapeHtml(row.nickname) + '</strong><small>@' + escapeHtml(row.username) + '</small><em class="gm-presence ' + (row.is_online ? 'is-online' : 'is-offline') + '">' +
        (row.is_online ? '● 접속 중' : '● 오프라인') + '</em></span>' +
      '<span class="gm-account-row-meta"><b>' + row.gold.toLocaleString('ko-KR') + ' G</b><small>선수 ' + row.player_count + '명</small></span></button>'
  ).join('');
}
function rarityBadge(player: PlayerProfile): string {
  const rarity = rarityOf(player);
  return '<em class="gm-rarity gm-rarity-' + rarity + '">' + RARITY_LABEL[rarity] + '</em>';
}
function renderOwned(): void {
  if (!selected) { ownedList.innerHTML = ''; return; }
  const ownedPlayers = selected.owned.map((id) => findPlayer(id)).filter((p): p is PlayerProfile => !!p);
  ownedList.innerHTML = ownedPlayers.length ? ownedPlayers.map((player) =>
    '<div class="gm-owned-row"><span><strong>' + escapeHtml(localizePlayerName(player.name)) + rarityBadge(player) + '</strong><small>' + player.position + ' · #' + player.number + '</small></span>' +
    (STARTER_PLAYERS.some((starter) => starter.id === player.id)
      ? ''
      : '<button class="gm-revoke" type="button" data-revoke="' + escapeHtml(player.id) + '">회수</button>') + '</div>'
  ).join('') : '<p class="gm-empty">보유 선수가 없습니다.</p>';
}
function renderPlayerResults(): void {
  const query = playerSearch.value.trim().toLocaleLowerCase();
  const starterOnly = !query || query === '기본' || query === '기본 선수' || query === 'starter' || query === 'starters';
  const matches = starterOnly ? STARTER_PLAYERS : catalog.filter((player) =>
    player.name.toLocaleLowerCase().includes(query) ||
    localizePlayerName(player.name).toLocaleLowerCase().includes(query) ||
    player.position.toLocaleLowerCase() === query ||
    player.id.toLocaleLowerCase().includes(query)
  ).slice(0, 24);
  playerResults.innerHTML = matches.length ? matches.map((player) => {
    const owned = !!selected?.owned.includes(player.id);
    return '<div class="gm-player-row"><span><strong>' + escapeHtml(localizePlayerName(player.name)) + rarityBadge(player) + '</strong><small>' +
      player.position + ' · #' + player.number + ' · 민첩 ' + player.stats.speed.toFixed(1) + ' / 3점 ' + player.stats.threePoint.toFixed(1) +
      '</small></span><button type="button" data-grant="' + escapeHtml(player.id) + '" ' + (owned ? 'disabled' : '') + '>' +
      (owned ? '보유 중' : '선수 지급 +') + '</button></div>';
  }).join('') : '<p class="gm-empty">검색 결과가 없습니다.</p>';
}
function renderSelected(): void {
  detail.hidden = !selected;
  emptyState.hidden = !!selected;
  accountDetail.hidden = !selected;
  if (!selected) return;
  element<HTMLElement>('#gm-selected-name').textContent = selected.nickname + ' (@' + selected.username + ')';
  const lastSeenText = selected.last_seen > 0
    ? new Date(selected.last_seen).toLocaleString('ko-KR')
    : '기록 없음';
  element<HTMLElement>('#gm-selected-meta').textContent =
    (selected.is_online ? '● 현재 접속 중' : '○ 오프라인') +
    ' · 마지막 활동 ' + lastSeenText +
    ' · 가입일 ' + new Date(selected.created).toLocaleDateString('ko-KR') +
    ' · 선수 뽑기 ' + selected.draws.toLocaleString('ko-KR') + '회';
  element<HTMLElement>('#gm-selected-gold').textContent = selected.gold.toLocaleString('ko-KR') + ' G';
  element<HTMLElement>('#gm-selected-players').textContent = selected.owned.length + '명';
  renderOwned();
  renderPlayerResults();
  renderAccounts();
}
async function loadAccounts(query = ''): Promise<void> {
  accountList.innerHTML = '<p class="gm-empty">계정을 불러오는 중...</p>';
  try {
    const result = await request<AccountListResponse>('admin/accounts', { query });
    accounts = result.accounts;
    if (selected) {
      const live = accounts.find((row) => row.username === selected!.username);
      if (live) {
        selected.last_seen = live.last_seen;
        selected.is_online = live.is_online;
      }
    }
    totalCount.textContent = '총 ' + result.total.toLocaleString('ko-KR') + '명' + (result.total > result.accounts.length ? ' · 최근 250명 표시' : '');
    renderAccounts();
    if (selected) {
      const meta = element<HTMLElement>('#gm-selected-meta');
      const lastSeenText = selected.last_seen > 0 ? new Date(selected.last_seen).toLocaleString('ko-KR') : '기록 없음';
      meta.textContent = (selected.is_online ? '● 현재 접속 중' : '○ 오프라인') +
        ' · 마지막 활동 ' + lastSeenText +
        ' · 가입일 ' + new Date(selected.created).toLocaleDateString('ko-KR') +
        ' · 선수 뽑기 ' + selected.draws.toLocaleString('ko-KR') + '회';
    }
  } catch (error) {
    if (!gmToken) { await initialize(); return; }
    accountList.innerHTML = '<p class="gm-empty is-error">' + escapeHtml(error instanceof Error ? error.message : '계정 목록을 불러오지 못했습니다.') + '</p>';
  }
}
async function selectAccount(username: string): Promise<void> {
  try {
    const result = await request<AccountResponse>('admin/account', { username });
    selected = result.account;
    status(actionStatus, '');
    renderSelected();
  } catch (error) {
    status(actionStatus, error instanceof Error ? error.message : '계정 정보를 불러오지 못했습니다.', true);
  }
}
async function afterChange(result: AccountResponse, message: string): Promise<void> {
  selected = result.account;
  renderSelected();
  status(actionStatus, message);
  await loadAccounts(searchInput.value.trim());
}
async function changeGold(mode: 'add' | 'subtract' | 'set'): Promise<void> {
  if (!selected) { status(actionStatus, '먼저 계정을 선택하세요.', true); return; }
  const amount = Number(goldAmount.value);
  if (!Number.isSafeInteger(amount) || amount < 0 || (mode !== 'set' && amount === 0)) {
    status(actionStatus, '0 이상의 정수를 입력하세요. 지급·회수는 1 이상이어야 합니다.', true);
    return;
  }
  try {
    const result = await request<AccountResponse>('admin/gold', { username: selected.username, mode, amount });
    status(actionStatus, '골드 ' + (mode === 'add' ? '지급' : mode === 'subtract' ? '회수' : '설정') + ' 완료!');
    await afterChange(result, '골드 ' + (mode === 'add' ? '지급' : mode === 'subtract' ? '회수' : '설정') + ' 완료!');
  } catch (error) { status(actionStatus, error instanceof Error ? error.message : '골드 변경에 실패했습니다.', true); }
}
async function changePlayer(playerId: string, grant: boolean): Promise<void> {
  if (!selected) return;
  try {
    const result = await request<AccountResponse>(grant ? 'admin/player/grant' : 'admin/player/revoke', {
      username: selected.username, playerId
    });
    const player = findPlayer(playerId);
    await afterChange(result, result.changed === false ? '이미 보유 중인 선수입니다.' :
      (player ? localizePlayerName(player.name) : '선수') + (grant ? ' 지급 완료!' : ' 회수 완료!'));
  } catch (error) { status(actionStatus, error instanceof Error ? error.message : '선수 변경에 실패했습니다.', true); }
}
async function initialize(): Promise<void> {
  try {
    const result = await request<StatusResponse>('gm/status', undefined, false);
    if (!result.initialized) {
      saveToken(null);
      showAuth(true);
      return;
    }
    if (gmToken) {
      try {
        await request<AccountListResponse>('admin/accounts', { query: '' });
        showDashboard();
        await loadAccounts();
        return;
      } catch { saveToken(null); }
    }
    showAuth(false);
  } catch (error) {
    showAuth(false);
    status(authStatus, error instanceof Error ? error.message : '서버에 연결할 수 없습니다.', true);
  }
}

setupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const code = element<HTMLInputElement>('#gm-bootstrap-code').value.trim();
  const password = element<HTMLInputElement>('#gm-new-password').value;
  const confirm = element<HTMLInputElement>('#gm-confirm-password').value;
  if (password !== confirm) { status(authStatus, '비밀번호 확인이 일치하지 않습니다.', true); return; }
  if (busy) return;
  busy = true;
  const button = setupForm.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  button.disabled = true;
  try {
    const result = await request<{ token: string }>('gm/setup', { bootstrapCode: code, password }, false);
    saveToken(result.token);
    status(authStatus, 'GM 계정이 등록되었습니다.');
    showDashboard();
    await loadAccounts();
  } catch (error) {
    status(authStatus, error instanceof Error ? error.message : 'GM 등록에 실패했습니다.', true);
  } finally { busy = false; button.disabled = false; }
});
loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const password = element<HTMLInputElement>('#gm-password').value;
  if (busy) return;
  busy = true;
  const button = loginForm.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  button.disabled = true;
  try {
    const result = await request<{ token: string }>('gm/login', { password }, false);
    saveToken(result.token);
    element<HTMLInputElement>('#gm-password').value = '';
    status(authStatus, '');
    showDashboard();
    await loadAccounts();
  } catch (error) {
    status(authStatus, error instanceof Error ? error.message : 'GM 로그인에 실패했습니다.', true);
  } finally { busy = false; button.disabled = false; }
});
element<HTMLButtonElement>('#gm-logout').addEventListener('click', async () => {
  try { await request('gm/logout', {}); } catch { /* Clear the local session either way. */ }
  saveToken(null);
  selected = null;
  accounts = [];
  await initialize();
});
searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  selected = null;
  renderSelected();
  void loadAccounts(searchInput.value.trim());
});
accountList.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-account]');
  if (button?.dataset.account) void selectAccount(button.dataset.account);
});
playerSearch.addEventListener('input', renderPlayerResults);
playerResults.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-grant]');
  if (button?.dataset.grant && !button.disabled) void changePlayer(button.dataset.grant, true);
});
ownedList.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-revoke]');
  if (!button?.dataset.revoke) return;
  const player = findPlayer(button.dataset.revoke);
  if (player && window.confirm(localizePlayerName(player.name) + ' 선수를 회수할까요?')) void changePlayer(player.id, false);
});
element<HTMLButtonElement>('#gm-gold-add').addEventListener('click', () => void changeGold('add'));
element<HTMLButtonElement>('#gm-gold-subtract').addEventListener('click', () => void changeGold('subtract'));
element<HTMLButtonElement>('#gm-gold-set').addEventListener('click', () => void changeGold('set'));

window.setInterval(() => {
  if (!dashboard.hidden) void loadAccounts(searchInput.value.trim());
}, 12_000);

void initialize();
