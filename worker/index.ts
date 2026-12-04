import { DurableObject } from 'cloudflare:workers';
import { DRAW_COST, DUPLICATE_REFUND, MATCH_REWARD, STARTER_IDS, rollDraw, type MatchOutcome } from '../src/economy';
import { normalizeLeagueCareer, type LeagueCareer } from '../src/league';
import { findPlayer } from '../src/players';

/**
 * N-OH-BA server: serves the built game and a small JSON API for accounts.
 * All account data lives in one SQLite-backed Durable Object ("Directory"),
 * so the deployment needs no separately created database.
 */

interface Env {
  ASSETS: Fetcher;
  DIRECTORY: DurableObjectNamespace<Directory>;
}

const SESSION_DAYS = 30;
const GM_SESSION_DAYS = 14;
const PBKDF2_ITERATIONS = 100_000;
// Only the SHA-256 digest is shipped. The one-time setup code is given privately to the owner.
const GM_BOOTSTRAP_SHA256 = 'fb1eac8875cbbca877181f8791e78442b7d1639774da5a0539c6a4d58fdbd669';
/** A real match (two 2-minute halves plus dead balls) can't finish faster than this. */
const MIN_MATCH_SECONDS = 180;
const MAX_LOGIN_FAILURES = 5;
const LOCKOUT_MS = 60_000;

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const json = (data: Record<string, unknown>, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });

const toHex = (bytes: ArrayBuffer | Uint8Array): string =>
  [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

function randomHex(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return toHex(digest);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return toHex(bits);
}

/** Constant-time comparison of two hex strings. */
function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

type SaveRow = {
  gold: number;
  owned: string;
  lineup: string;
  draws: number;
  league: string;
};

interface PublicSave {
  gold: number;
  owned: string[];
  lineup: string[];
  draws: number;
  league: LeagueCareer;
}

export class Directory extends DurableObject<Env> {
  private sql: SqlStorage;
  private failures = new Map<string, { count: number; until: number }>();
  private gmFailures: { count: number; until: number } = { count: 0, until: 0 };

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        nickname TEXT NOT NULL,
        salt TEXT NOT NULL,
        hash TEXT NOT NULL,
        created INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        expires INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS saves (
        user_id INTEGER PRIMARY KEY,
        gold INTEGER NOT NULL DEFAULT 0,
        owned TEXT NOT NULL,
        lineup TEXT NOT NULL,
        draws INTEGER NOT NULL DEFAULT 0,
        league TEXT NOT NULL DEFAULT '{}',
        wins INTEGER NOT NULL DEFAULT 0,
        losses INTEGER NOT NULL DEFAULT 0,
        ties INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS tickets (
        ticket TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        started INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS gm_admin (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        salt TEXT NOT NULL,
        hash TEXT NOT NULL,
        created INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS gm_sessions (
        token TEXT PRIMARY KEY,
        expires INTEGER NOT NULL
      );
    `);
    // Existing accounts were created before league mode. Add the column without resetting saves.
    const saveColumns = this.sql.exec<{ name: string }>('PRAGMA table_info(saves)').toArray();
    if (!saveColumns.some((column) => column.name === 'league')) {
      this.sql.exec("ALTER TABLE saves ADD COLUMN league TEXT NOT NULL DEFAULT '{}' ");
    }
  }

  // ---------------------------------------------------------------- helpers

  private profileOf(userId: number): { username: string; nickname: string } {
    const row = this.sql.exec<{ username: string; nickname: string }>('SELECT username, nickname FROM users WHERE id = ?', userId).toArray()[0];
    if (!row) throw new HttpError(401, '계정을 찾을 수 없습니다. 다시 로그인해 주세요.');
    return row;
  }

  private saveOf(userId: number): PublicSave {
    const row = this.sql.exec<SaveRow>('SELECT gold, owned, lineup, draws, league FROM saves WHERE user_id = ?', userId).toArray()[0];
    if (!row) throw new HttpError(500, '저장 데이터를 찾을 수 없습니다.');
    let league: LeagueCareer;
    try { league = normalizeLeagueCareer(JSON.parse(row.league || '{}')); }
    catch { league = normalizeLeagueCareer(null); }
    return { gold: row.gold, owned: JSON.parse(row.owned), lineup: JSON.parse(row.lineup), draws: row.draws, league };
  }

  private newSession(userId: number): string {
    const token = randomHex(32);
    const now = Date.now();
    this.sql.exec('DELETE FROM sessions WHERE expires < ?', now);
    this.sql.exec('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)', token, userId, now + SESSION_DAYS * 86_400_000);
    return token;
  }

  private session(userId: number, token: string): Record<string, unknown> {
    return { token, profile: this.profileOf(userId), save: this.saveOf(userId) };
  }

  // ---------------------------------------------------------------- API

  /** Single RPC entry point; errors come back as data so their status survives the RPC boundary. */
  async api(action: string, token: string | null, gmToken: string | null, body: Record<string, unknown>): Promise<{ status: number; data: Record<string, unknown> }> {
    try {
      let data: Record<string, unknown>;
      switch (action) {
        case 'register': data = await this.register(body.username, body.password, body.nickname); break;
        case 'login': data = await this.login(body.username, body.password); break;
        case 'logout': data = await this.logout(token); break;
        case 'me': data = await this.me(token); break;
        case 'lineup': data = await this.setLineup(token, body.lineup); break;
        case 'league': data = await this.setLeague(token, body.league); break;
        case 'draw': data = await this.draw(token); break;
        case 'match/start': data = await this.startMatch(token); break;
        case 'match/finish': data = await this.finishMatch(token, body.ticket, body.outcome); break;
        case 'gm/status': data = this.gmStatus(); break;
        case 'gm/setup': data = await this.gmSetup(body.bootstrapCode, body.password); break;
        case 'gm/login': data = await this.gmLogin(body.password); break;
        case 'gm/logout': data = this.gmLogout(gmToken); break;
        case 'admin/accounts': data = this.adminAccounts(gmToken, body.query); break;
        case 'admin/account': data = this.adminAccount(gmToken, body.username); break;
        case 'admin/player/grant': data = this.adminChangePlayer(gmToken, body.username, body.playerId, true); break;
        case 'admin/player/revoke': data = this.adminChangePlayer(gmToken, body.username, body.playerId, false); break;
        case 'admin/gold': data = this.adminChangeGold(gmToken, body.username, body.mode, body.amount); break;
        default: throw new HttpError(404, '없는 API입니다.');
      }
      return { status: 200, data: { ok: true, ...data } };
    } catch (error) {
      if (error instanceof HttpError) return { status: error.status, data: { ok: false, error: error.message } };
      console.error(error);
      return { status: 500, data: { ok: false, error: '서버 오류가 발생했습니다.' } };
    }
  }

  private async register(usernameRaw: unknown, passwordRaw: unknown, nicknameRaw: unknown): Promise<Record<string, unknown>> {
    const username = String(usernameRaw ?? '').trim().toLowerCase();
    const password = String(passwordRaw ?? '');
    const nickname = String(nicknameRaw ?? '').trim().replace(/\s+/g, ' ');
    if (!/^[a-z0-9_]{3,16}$/.test(username)) throw new HttpError(400, '아이디는 영어 소문자·숫자·밑줄(_) 3~16자로 만들어 주세요.');
    if (password.length < 4 || password.length > 64) throw new HttpError(400, '비밀번호는 4~64자로 만들어 주세요.');
    if (nickname.length < 1 || nickname.length > 12) throw new HttpError(400, '닉네임은 1~12자로 정해 주세요.');
    if (this.sql.exec('SELECT 1 FROM users WHERE username = ?', username).toArray().length) {
      throw new HttpError(409, '이미 사용 중인 아이디입니다.');
    }
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    // Re-check after the await: another request may have taken the name meanwhile.
    if (this.sql.exec('SELECT 1 FROM users WHERE username = ?', username).toArray().length) {
      throw new HttpError(409, '이미 사용 중인 아이디입니다.');
    }
    const userId = this.sql.exec<{ id: number }>(
      'INSERT INTO users (username, nickname, salt, hash, created) VALUES (?, ?, ?, ?, ?) RETURNING id',
      username, nickname, salt, hash, Date.now()
    ).one().id;
    this.sql.exec('INSERT INTO saves (user_id, gold, owned, lineup) VALUES (?, 0, ?, ?)', userId, JSON.stringify(STARTER_IDS), JSON.stringify(STARTER_IDS));
    return this.session(userId, this.newSession(userId));
  }

  private async login(usernameRaw: unknown, passwordRaw: unknown): Promise<Record<string, unknown>> {
    const username = String(usernameRaw ?? '').trim().toLowerCase();
    const password = String(passwordRaw ?? '');
    const now = Date.now();
    const failure = this.failures.get(username);
    if (failure && failure.until > now) {
      throw new HttpError(429, '로그인 시도가 너무 많습니다. 1분 뒤에 다시 시도해 주세요.');
    }
    const user = this.sql.exec<{ id: number; salt: string; hash: string }>('SELECT id, salt, hash FROM users WHERE username = ?', username).toArray()[0];
    const hash = await hashPassword(password, user?.salt ?? 'no-such-user');
    if (!user || !sameHash(hash, user.hash)) {
      const count = (failure && failure.until > now - LOCKOUT_MS ? failure.count : 0) + 1;
      this.failures.set(username, { count, until: count >= MAX_LOGIN_FAILURES ? now + LOCKOUT_MS : 0 });
      throw new HttpError(401, '아이디 또는 비밀번호가 맞지 않습니다.');
    }
    this.failures.delete(username);
    return this.session(user.id, this.newSession(user.id));
  }

  /** Resolves a bearer token to a user id, or throws 401. */
  private auth(token: string | null): number {
    if (!token) throw new HttpError(401, '로그인이 필요합니다.');
    const row = this.sql.exec<{ user_id: number; expires: number }>('SELECT user_id, expires FROM sessions WHERE token = ?', token).toArray()[0];
    if (!row || row.expires < Date.now()) throw new HttpError(401, '로그인이 만료되었습니다. 다시 로그인해 주세요.');
    return row.user_id;
  }

  /** GM actions are authorized by the server; account id 1 is the original owner account. */
  private gmStatus(): Record<string, unknown> {
    const row = this.sql.exec<{ id: number }>('SELECT id FROM gm_admin WHERE id = 1').toArray()[0];
    return { initialized: !!row };
  }

  private newGmSession(): string {
    const token = randomHex(32);
    const now = Date.now();
    this.sql.exec('DELETE FROM gm_sessions WHERE expires < ?', now);
    this.sql.exec('INSERT INTO gm_sessions (token, expires) VALUES (?, ?)', token, now + GM_SESSION_DAYS * 86_400_000);
    return token;
  }

  private async gmSetup(bootstrapCodeRaw: unknown, passwordRaw: unknown): Promise<Record<string, unknown>> {
    const bootstrapCode = String(bootstrapCodeRaw ?? '').trim().toLowerCase();
    const password = String(passwordRaw ?? '');
    if (!/^[a-f0-9]{64}$/.test(bootstrapCode) || !sameHash(await sha256Hex(bootstrapCode), GM_BOOTSTRAP_SHA256)) {
      throw new HttpError(403, '최초 GM 등록 코드가 올바르지 않습니다.');
    }
    if (password.length < 10 || password.length > 64) {
      throw new HttpError(400, 'GM 비밀번호는 10~64자로 설정해 주세요.');
    }
    if (this.sql.exec('SELECT id FROM gm_admin WHERE id = 1').toArray().length) {
      throw new HttpError(409, 'GM 계정은 이미 등록되어 있습니다. 로그인해 주세요.');
    }
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    // Re-check after hashing to make the first-time claim single-use even under concurrent requests.
    if (this.sql.exec('SELECT id FROM gm_admin WHERE id = 1').toArray().length) {
      throw new HttpError(409, 'GM 계정이 이미 등록되었습니다.');
    }
    this.sql.exec('INSERT INTO gm_admin (id, salt, hash, created) VALUES (1, ?, ?, ?)', salt, hash, Date.now());
    return { token: this.newGmSession() };
  }

  private async gmLogin(passwordRaw: unknown): Promise<Record<string, unknown>> {
    const now = Date.now();
    if (this.gmFailures.until > now) throw new HttpError(429, '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.');
    const password = String(passwordRaw ?? '');
    const row = this.sql.exec<{ salt: string; hash: string }>('SELECT salt, hash FROM gm_admin WHERE id = 1').toArray()[0];
    const candidate = await hashPassword(password, row?.salt ?? 'unconfigured-gm');
    if (!row || !sameHash(candidate, row.hash)) {
      this.gmFailures.count = this.gmFailures.until > now - LOCKOUT_MS ? this.gmFailures.count + 1 : 1;
      this.gmFailures.until = this.gmFailures.count >= MAX_LOGIN_FAILURES ? now + LOCKOUT_MS : 0;
      throw new HttpError(401, 'GM 비밀번호가 맞지 않습니다.');
    }
    this.gmFailures = { count: 0, until: 0 };
    return { token: this.newGmSession() };
  }

  private gmLogout(token: string | null): Record<string, unknown> {
    if (token) this.sql.exec('DELETE FROM gm_sessions WHERE token = ?', token);
    return {};
  }

  private adminAuth(gmToken: string | null): void {
    if (!gmToken) throw new HttpError(401, 'GM 로그인이 필요합니다.');
    const row = this.sql.exec<{ expires: number }>('SELECT expires FROM gm_sessions WHERE token = ?', gmToken).toArray()[0];
    if (!row || row.expires < Date.now()) throw new HttpError(401, 'GM 로그인이 만료되었습니다. 다시 로그인해 주세요.');
  }

  private adminTarget(usernameRaw: unknown): { id: number; username: string; nickname: string; created: number } {
    const username = String(usernameRaw ?? '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,16}$/.test(username)) throw new HttpError(400, '대상 계정을 선택해 주세요.');
    const row = this.sql.exec<{ id: number; username: string; nickname: string; created: number }>(
      'SELECT id, username, nickname, created FROM users WHERE username = ?', username
    ).toArray()[0];
    if (!row) throw new HttpError(404, '해당 계정을 찾을 수 없습니다.');
    return row;
  }

  private adminView(userId: number): Record<string, unknown> {
    const profile = this.profileOf(userId);
    const save = this.saveOf(userId);
    const created = this.sql.exec<{ created: number }>('SELECT created FROM users WHERE id = ?', userId).one().created;
    return { account: { ...profile, created, gold: save.gold, owned: save.owned, draws: save.draws, lineup: save.lineup }, save };
  }

  private adminAccounts(gmToken: string | null, queryRaw: unknown): Record<string, unknown> {
    this.adminAuth(gmToken);
    const query = String(queryRaw ?? '').trim().toLowerCase().slice(0, 40);
    const pattern = '%' + query + '%';
    const where = query ? 'WHERE instr(lower(u.username), ?) > 0 OR instr(lower(u.nickname), ?) > 0' : '';
    const args = query ? [pattern.replaceAll('%', '\\%'), pattern.replaceAll('%', '\\%')] : [];
    // instr() treats the search string literally, so wildcards are not needed.
    const search = query ? 'WHERE instr(lower(u.username), ?) > 0 OR instr(lower(u.nickname), ?) > 0' : '';
    const searchArgs = query ? [query, query] : [];
    const rows = this.sql.exec<{
      username: string; nickname: string; created: number; gold: number; player_count: number; draws: number;
    }>(
      `SELECT u.username, u.nickname, u.created, COALESCE(s.gold, 0) AS gold,
        COALESCE(json_array_length(s.owned), 0) AS player_count, COALESCE(s.draws, 0) AS draws
       FROM users u LEFT JOIN saves s ON s.user_id = u.id
       ${search} ORDER BY u.created DESC LIMIT 250`,
      ...searchArgs
    ).toArray();
    const total = this.sql.exec<{ count: number }>(
      `SELECT COUNT(*) AS count FROM users u ${search}`, ...searchArgs
    ).one().count;
    return { accounts: rows, total, limit: 250 };
  }

  private adminAccount(gmToken: string | null, usernameRaw: unknown): Record<string, unknown> {
    this.adminAuth(gmToken);
    const target = this.adminTarget(usernameRaw);
    return this.adminView(target.id);
  }

  private adminChangePlayer(gmToken: string | null, usernameRaw: unknown, playerIdRaw: unknown, grant: boolean): Record<string, unknown> {
    this.adminAuth(gmToken);
    const target = this.adminTarget(usernameRaw);
    const playerId = String(playerIdRaw ?? '');
    if (!findPlayer(playerId)) throw new HttpError(400, '선수 목록에서 유효한 선수를 선택해 주세요.');
    const save = this.saveOf(target.id);
    const alreadyOwned = save.owned.includes(playerId);
    if (grant && !alreadyOwned) {
      save.owned.push(playerId);
    } else if (!grant && alreadyOwned) {
      if (STARTER_IDS.includes(playerId)) throw new HttpError(400, '기본 선수는 회수할 수 없습니다.');
      save.owned = save.owned.filter((id) => id !== playerId);
      save.lineup = save.lineup.filter((id) => id !== playerId);
    } else {
      return { ...this.adminView(target.id), changed: false };
    }
    this.sql.exec(
      'UPDATE saves SET owned = ?, lineup = ? WHERE user_id = ?',
      JSON.stringify(save.owned), JSON.stringify(save.lineup), target.id
    );
    return { ...this.adminView(target.id), changed: true };
  }

  private adminChangeGold(gmToken: string | null, usernameRaw: unknown, modeRaw: unknown, amountRaw: unknown): Record<string, unknown> {
    this.adminAuth(gmToken);
    const target = this.adminTarget(usernameRaw);
    const amount = Number(amountRaw);
    const mode = String(modeRaw ?? '');
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new HttpError(400, '골드는 0 이상의 안전한 정수로 입력해 주세요.');
    }
    const save = this.saveOf(target.id);
    let nextGold: number;
    if (mode === 'add') {
      nextGold = save.gold + amount;
      if (!Number.isSafeInteger(nextGold)) throw new HttpError(400, '골드가 안전한 숫자 범위를 넘습니다.');
    } else if (mode === 'subtract') {
      if (amount > save.gold) throw new HttpError(400, '보유 골드보다 많이 회수할 수 없습니다.');
      nextGold = save.gold - amount;
    } else if (mode === 'set') {
      nextGold = amount;
    } else {
      throw new HttpError(400, '잘못된 골드 관리 방식입니다.');
    }
    this.sql.exec('UPDATE saves SET gold = ? WHERE user_id = ?', nextGold, target.id);
    return this.adminView(target.id);
  }

  private async logout(token: string | null): Promise<Record<string, unknown>> {
    if (token) this.sql.exec('DELETE FROM sessions WHERE token = ?', token);
    return {};
  }

  private async me(token: string | null): Promise<Record<string, unknown>> {
    const userId = this.auth(token);
    return { profile: this.profileOf(userId), save: this.saveOf(userId) };
  }

  private async setLineup(token: string | null, lineupRaw: unknown): Promise<Record<string, unknown>> {
    const userId = this.auth(token);
    const save = this.saveOf(userId);
    const lineup = Array.isArray(lineupRaw)
      ? [...new Set(lineupRaw.filter((id): id is string => typeof id === 'string' && save.owned.includes(id)))].slice(0, 3)
      : [];
    this.sql.exec('UPDATE saves SET lineup = ? WHERE user_id = ?', JSON.stringify(lineup), userId);
    return { save: { ...save, lineup } };
  }

  private async setLeague(token: string | null, leagueRaw: unknown): Promise<Record<string, unknown>> {
    const userId = this.auth(token);
    const league = normalizeLeagueCareer(leagueRaw);
    this.sql.exec('UPDATE saves SET league = ? WHERE user_id = ?', JSON.stringify(league), userId);
    return { save: this.saveOf(userId) };
  }

  private async draw(token: string | null): Promise<Record<string, unknown>> {
    const userId = this.auth(token);
    const save = this.saveOf(userId);
    if (save.gold < DRAW_COST) throw new HttpError(400, '골드가 부족합니다.');
    const { player, rarity } = rollDraw();
    const isNew = !save.owned.includes(player.id);
    const refund = isNew ? 0 : DUPLICATE_REFUND;
    if (isNew) save.owned.push(player.id);
    save.gold = save.gold - DRAW_COST + refund;
    save.draws += 1;
    this.sql.exec('UPDATE saves SET gold = ?, owned = ?, draws = ? WHERE user_id = ?', save.gold, JSON.stringify(save.owned), save.draws, userId);
    return { playerId: player.id, rarity, isNew, refund, save };
  }

  private async startMatch(token: string | null): Promise<Record<string, unknown>> {
    const userId = this.auth(token);
    const now = Date.now();
    this.sql.exec('DELETE FROM tickets WHERE started < ?', now - 3 * 3_600_000);
    // One open match per player: starting a new one cancels the previous ticket.
    this.sql.exec('DELETE FROM tickets WHERE user_id = ?', userId);
    const ticket = randomHex(16);
    this.sql.exec('INSERT INTO tickets (ticket, user_id, started) VALUES (?, ?, ?)', ticket, userId, now);
    return { ticket };
  }

  private async finishMatch(token: string | null, ticketRaw: unknown, outcomeRaw: unknown): Promise<Record<string, unknown>> {
    const userId = this.auth(token);
    const outcome = String(outcomeRaw) as MatchOutcome;
    if (!(outcome in MATCH_REWARD)) throw new HttpError(400, '잘못된 경기 결과입니다.');
    const row = this.sql.exec<{ started: number }>('SELECT started FROM tickets WHERE ticket = ? AND user_id = ?', String(ticketRaw ?? ''), userId).toArray()[0];
    if (!row) throw new HttpError(400, '이미 보상을 받았거나 유효하지 않은 경기입니다.');
    this.sql.exec('DELETE FROM tickets WHERE ticket = ?', String(ticketRaw));
    if (Date.now() - row.started < MIN_MATCH_SECONDS * 1000) throw new HttpError(400, '경기가 너무 빨리 끝나 보상을 줄 수 없습니다.');
    const reward = MATCH_REWARD[outcome];
    const column = outcome === 'win' ? 'wins' : outcome === 'loss' ? 'losses' : 'ties';
    this.sql.exec(`UPDATE saves SET gold = gold + ?, ${column} = ${column} + 1 WHERE user_id = ?`, reward, userId);
    return { reward, save: this.saveOf(userId) };
  }
}

// -------------------------------------------------------------------- router

async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

const POST_ACTIONS = new Set(['register', 'login', 'logout', 'lineup', 'league', 'draw', 'match/start', 'match/finish', 'gm/setup', 'gm/login', 'gm/logout', 'admin/accounts', 'admin/account', 'admin/player/grant', 'admin/player/revoke', 'admin/gold']);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const action = url.pathname.slice('/api/'.length);
    if (action === 'health') return json({ ok: true, service: 'n-oh-ba' });
    const post = request.method === 'POST';
    if (POST_ACTIONS.has(action) !== post && action !== 'me') return json({ ok: false, error: '없는 API입니다.' }, 404);
    const auth = request.headers.get('Authorization');
    const token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : null;
    const gmToken = request.headers.get('X-GM-Session');
    const body = post ? await readBody(request) : {};
    const directory = env.DIRECTORY.get(env.DIRECTORY.idFromName('global'));
    const { status, data } = await directory.api(action, token, gmToken, body);
    return json(data, status);
  }
} satisfies ExportedHandler<Env>;
