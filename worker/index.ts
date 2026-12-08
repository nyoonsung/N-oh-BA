import { DurableObject } from 'cloudflare:workers';
import { DRAW_COST, DRAW_TEN_COST, MATCH_REWARD, STARTER_IDS, addPlayersToCollection, normalizePlayerCollection, calculatePlayerSale, calculatePlayerSales, getDuplicateRefund, rollDraw, type MatchOutcome } from '../src/economy';
import { getTeam, normalizeLeagueCareer, settleSeasonAwardRewards, type LeagueCareer } from '../src/league';
import { findPlayer } from '../src/players';
import { getActiveTeamSynergy } from '../src/synergy';

/**
 * N-OH-BA server: serves the built game and a small JSON API for accounts.
 * All account data lives in one SQLite-backed Durable Object ("Directory"),
 * so the deployment needs no separately created database.
 */

interface Env {
  ASSETS: Fetcher;
  DIRECTORY: DurableObjectNamespace<Directory>;
  PVP_ROOMS: DurableObjectNamespace<PvpRoom>;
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
  collection: string;
  lineup: string;
  draws: number;
  league: string;
};

interface PublicSave {
  gold: number;
  owned: string[];
  collection: string[];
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
        expires INTEGER NOT NULL,
        last_seen INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS saves (
        user_id INTEGER PRIMARY KEY,
        gold INTEGER NOT NULL DEFAULT 0,
        owned TEXT NOT NULL,
        collection TEXT NOT NULL DEFAULT '[]',
        lineup TEXT NOT NULL,
        draws INTEGER NOT NULL DEFAULT 0,
        league TEXT NOT NULL DEFAULT '{}',
        wins INTEGER NOT NULL DEFAULT 0,
        losses INTEGER NOT NULL DEFAULT 0,
        ties INTEGER NOT NULL DEFAULT 0,
        pvp_wins INTEGER NOT NULL DEFAULT 0,
        league_wins INTEGER NOT NULL DEFAULT 0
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
    // Safe additive migrations: preserve all existing accounts and saves.
    const saveColumns = this.sql.exec<{ name: string }>('PRAGMA table_info(saves)').toArray();
    if (!saveColumns.some((column) => column.name === 'collection')) {
      this.sql.exec("ALTER TABLE saves ADD COLUMN collection TEXT NOT NULL DEFAULT '[]'");
      // Keep every player an existing account currently owns in its new permanent collection.
      this.sql.exec('UPDATE saves SET collection = owned');
    }
    if (!saveColumns.some((column) => column.name === 'league')) {
      this.sql.exec("ALTER TABLE saves ADD COLUMN league TEXT NOT NULL DEFAULT '{}' ");
    }
    if (!saveColumns.some((column) => column.name === 'pvp_wins')) {
      this.sql.exec('ALTER TABLE saves ADD COLUMN pvp_wins INTEGER NOT NULL DEFAULT 0');
    }
    if (!saveColumns.some((column) => column.name === 'league_wins')) {
      this.sql.exec('ALTER TABLE saves ADD COLUMN league_wins INTEGER NOT NULL DEFAULT 0');
    }
    const sessionColumns = this.sql.exec<{ name: string }>('PRAGMA table_info(sessions)').toArray();
    if (!sessionColumns.some((column) => column.name === 'last_seen')) {
      this.sql.exec('ALTER TABLE sessions ADD COLUMN last_seen INTEGER NOT NULL DEFAULT 0');
    }
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS pvp_matches (
        match_id TEXT PRIMARY KEY,
        home_user_id INTEGER,
        away_user_id INTEGER,
        home_score INTEGER,
        away_score INTEGER,
        verified INTEGER NOT NULL DEFAULT 0,
        created INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS pvp_match_records (
        match_id TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        created INTEGER NOT NULL,
        PRIMARY KEY (match_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS trade_offers (
        id TEXT PRIMARY KEY,
        from_user_id INTEGER NOT NULL,
        to_user_id INTEGER NOT NULL,
        offered_player_id TEXT,
        offered_gold INTEGER NOT NULL DEFAULT 0,
        requested_player_id TEXT,
        requested_gold INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        created INTEGER NOT NULL,
        expires INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS trade_offers_from_idx ON trade_offers(from_user_id, status, created);
      CREATE INDEX IF NOT EXISTS trade_offers_to_idx ON trade_offers(to_user_id, status, created);
    `);
  }

  // ---------------------------------------------------------------- helpers

  private profileOf(userId: number): { username: string; nickname: string } {
    const row = this.sql.exec<{ username: string; nickname: string }>('SELECT username, nickname FROM users WHERE id = ?', userId).toArray()[0];
    if (!row) throw new HttpError(401, '계정을 찾을 수 없습니다. 다시 로그인해 주세요.');
    return row;
  }

  private saveOf(userId: number): PublicSave {
    const row = this.sql.exec<SaveRow>('SELECT gold, owned, collection, lineup, draws, league FROM saves WHERE user_id = ?', userId).toArray()[0];
    if (!row) throw new HttpError(500, '저장 데이터를 찾을 수 없습니다.');
    let league: LeagueCareer;
    try { league = normalizeLeagueCareer(JSON.parse(row.league || '{}')); }
    catch { league = normalizeLeagueCareer(null); }
    let owned: string[];
    let lineup: string[];
    let recordedCollection: unknown = [];
    try {
      const parsedOwned: unknown = JSON.parse(row.owned);
      owned = Array.isArray(parsedOwned) ? parsedOwned.filter((id): id is string => typeof id === 'string') : [];
    } catch { owned = []; }
    try { recordedCollection = JSON.parse(row.collection || '[]'); } catch { recordedCollection = []; }
    try {
      const parsedLineup: unknown = JSON.parse(row.lineup);
      lineup = Array.isArray(parsedLineup) ? parsedLineup.filter((id): id is string => typeof id === 'string').slice(0, 3) : [];
    } catch { lineup = []; }
    // Existing accounts receive newly added starter players automatically.
    let startersAdded = false;
    for (const id of STARTER_IDS) {
      if (!owned.includes(id)) { owned.push(id); startersAdded = true; }
    }
    const collection = normalizePlayerCollection(recordedCollection, owned);
    if (startersAdded || JSON.stringify(collection) !== row.collection) {
      this.sql.exec('UPDATE saves SET owned = ?, collection = ? WHERE user_id = ?', JSON.stringify(owned), JSON.stringify(collection), userId);
    }
    return { gold: row.gold, owned, collection, lineup, draws: row.draws, league };
  }

  private newSession(userId: number): string {
    const token = randomHex(32);
    const now = Date.now();
    this.sql.exec('DELETE FROM sessions WHERE expires < ?', now);
    this.sql.exec('INSERT INTO sessions (token, user_id, expires, last_seen) VALUES (?, ?, ?, ?)', token, userId, now + SESSION_DAYS * 86_400_000, now);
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
        case 'presence/heartbeat': data = this.heartbeat(token); break;
        case 'online/users': data = this.onlineUsers(token); break;
        case 'trades/list': data = this.tradeList(token); break;
        case 'trades/create': data = this.createTrade(token, body); break;
        case 'trades/respond': data = this.respondTrade(token, body.id, body.decision); break;
        case 'trades/cancel': data = this.cancelTrade(token, body.id); break;
        case 'leaderboard/pvp': data = this.leaderboardPvp(); break;
        case 'leaderboard/league': data = this.leaderboardLeague(); break;
        case 'pvp/record': data = this.recordPvpWin(token, body.matchId); break;
        case 'lineup': data = await this.setLineup(token, body.lineup); break;
        case 'league': data = await this.setLeague(token, body.league, body.won); break;
        case 'draw': data = await this.draw(token, body.count); break;
        case 'sell': data = this.sellPlayer(token, body.playerId); break;
        case 'sell/bulk': data = this.sellPlayers(token, body.playerIds); break;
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
    this.sql.exec('INSERT INTO saves (user_id, gold, owned, collection, lineup) VALUES (?, 0, ?, ?, ?)', userId, JSON.stringify(STARTER_IDS), JSON.stringify(STARTER_IDS), JSON.stringify(STARTER_IDS.slice(0, 3)));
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
    this.sql.exec('UPDATE sessions SET last_seen = ? WHERE token = ?', Date.now(), token);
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
    const row = this.sql.exec<{ created: number; last_seen: number }>(
      `SELECT u.created, COALESCE(MAX(s.last_seen), 0) AS last_seen
       FROM users u LEFT JOIN sessions s ON s.user_id = u.id AND s.expires > ?
       WHERE u.id = ? GROUP BY u.id`, Date.now(), userId
    ).one();
    return { account: { ...profile, created: row.created, last_seen: row.last_seen,
      is_online: row.last_seen >= Date.now() - 90_000,
      gold: save.gold, owned: save.owned, draws: save.draws, lineup: save.lineup }, save };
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
    const now = Date.now();
    const rows = this.sql.exec<{
      username: string; nickname: string; created: number; gold: number; player_count: number; draws: number; last_seen: number;
    }>(
      `SELECT u.username, u.nickname, u.created, COALESCE(s.gold, 0) AS gold,
        COALESCE(json_array_length(s.owned), 0) AS player_count, COALESCE(s.draws, 0) AS draws,
        COALESCE(MAX(ss.last_seen), 0) AS last_seen
       FROM users u LEFT JOIN saves s ON s.user_id = u.id
       LEFT JOIN sessions ss ON ss.user_id = u.id AND ss.expires > ?
       ${search} GROUP BY u.id ORDER BY u.created DESC LIMIT 250`,
      now, ...searchArgs
    ).toArray().map((row) => ({ ...row, is_online: row.last_seen >= now - 90_000 }));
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
    const collection = grant ? addPlayersToCollection(save.collection, [playerId]) : save.collection;
    this.sql.exec(
      'UPDATE saves SET owned = ?, collection = ?, lineup = ? WHERE user_id = ?',
      JSON.stringify(save.owned), JSON.stringify(collection), JSON.stringify(save.lineup), target.id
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


  /** Online users are accounts with a live session heartbeat in the last 90 seconds. */
  private onlineUsers(token: string | null): Record<string, unknown> {
    const userId = this.auth(token);
    const now = Date.now();
    const rows = this.sql.exec<{
      user_id: number; username: string; nickname: string; owned: string; lineup: string; last_seen: number;
    }>(
      "SELECT u.id AS user_id, u.username, u.nickname, COALESCE(s.owned, '[]') AS owned, " +
      "COALESCE(s.lineup, '[]') AS lineup, MAX(ss.last_seen) AS last_seen " +
      'FROM users u JOIN saves s ON s.user_id = u.id ' +
      'JOIN sessions ss ON ss.user_id = u.id AND ss.expires > ? ' +
      'GROUP BY u.id HAVING MAX(ss.last_seen) >= ? ' +
      'ORDER BY MAX(ss.last_seen) DESC LIMIT 100',
      now, now - 90_000
    ).toArray();
    const users = rows.map((row) => {
      let owned: string[] = [];
      let lineup: string[] = [];
      try { const value: unknown = JSON.parse(row.owned); if (Array.isArray(value)) owned = value.filter((id): id is string => typeof id === 'string'); } catch { /* empty save */ }
      try { const value: unknown = JSON.parse(row.lineup); if (Array.isArray(value)) lineup = value.filter((id): id is string => typeof id === 'string'); } catch { /* empty lineup */ }
      const playerIds = owned.filter((id) =>
        !!findPlayer(id) && !STARTER_IDS.includes(id) && !lineup.includes(id)
      );
      return { username: row.username, nickname: row.nickname, last_seen: row.last_seen, playerIds, is_self: row.user_id === userId };
    });
    return { users };
  }

  private validateTradePlayer(save: PublicSave, raw: unknown, side: string): string | null {
    const playerId = String(raw ?? '').trim();
    if (!playerId) return null;
    if (!findPlayer(playerId)) throw new HttpError(400, side + ' 선수 선택이 올바르지 않습니다.');
    if (STARTER_IDS.includes(playerId)) throw new HttpError(400, '기본 지급 선수는 거래할 수 없습니다.');
    if (!save.owned.includes(playerId)) throw new HttpError(400, side + ' 선수를 보유하고 있지 않습니다.');
    if (save.lineup.includes(playerId)) throw new HttpError(400, side + ' 선수는 현재 선발 라인업에서 먼저 제외해 주세요.');
    return playerId;
  }

  private tradeGold(raw: unknown, side: string): number {
    const amount = Number(raw ?? 0);
    if (!Number.isSafeInteger(amount) || amount < 0) throw new HttpError(400, side + ' 골드는 0 이상의 정수로 입력해 주세요.');
    return amount;
  }

  private createTrade(token: string | null, body: Record<string, unknown>): Record<string, unknown> {
    const fromUserId = this.auth(token);
    const targetUsername = String(body.targetUsername ?? '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,16}$/.test(targetUsername)) throw new HttpError(400, '거래할 온라인 이용자를 선택해 주세요.');
    const target = this.sql.exec<{ id: number; username: string }>(
      'SELECT id, username FROM users WHERE username = ?', targetUsername
    ).toArray()[0];
    if (!target) throw new HttpError(404, '거래 상대 계정을 찾을 수 없습니다.');
    if (target.id === fromUserId) throw new HttpError(400, '자기 자신과는 거래할 수 없습니다.');
    const now = Date.now();
    const lastSeen = this.sql.exec<{ last_seen: number }>(
      'SELECT MAX(last_seen) AS last_seen FROM sessions WHERE user_id = ? AND expires > ?',
      target.id, now
    ).toArray()[0]?.last_seen ?? 0;
    if (lastSeen < now - 90_000) throw new HttpError(409, '거래 상대가 더 이상 온라인이 아닙니다. 온라인 목록을 새로고침해 주세요.');

    const fromSave = this.saveOf(fromUserId);
    const toSave = this.saveOf(target.id);
    const offeredPlayerId = this.validateTradePlayer(fromSave, body.offeredPlayerId, '제시할');
    const requestedPlayerId = this.validateTradePlayer(toSave, body.requestedPlayerId, '요청할');
    const offeredGold = this.tradeGold(body.offeredGold, '제시할');
    const requestedGold = this.tradeGold(body.requestedGold, '요청할');
    if (!offeredPlayerId && offeredGold === 0) throw new HttpError(400, '내가 제시할 선수나 골드를 하나 이상 선택해 주세요.');
    if (!requestedPlayerId && requestedGold === 0) throw new HttpError(400, '상대에게 요청할 선수나 골드를 하나 이상 선택해 주세요.');
    if (offeredGold > fromSave.gold) throw new HttpError(400, '보유 골드보다 많이 제시할 수 없습니다.');
    if (requestedGold > toSave.gold) throw new HttpError(400, '상대가 보유한 골드보다 많이 요청할 수 없습니다.');
    const id = randomHex(12);
    this.sql.exec(
      'INSERT INTO trade_offers (id, from_user_id, to_user_id, offered_player_id, offered_gold, requested_player_id, requested_gold, status, created, expires) ' +
      "VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)",
      id, fromUserId, target.id, offeredPlayerId, offeredGold, requestedPlayerId, requestedGold, now, now + 24 * 60 * 60_000
    );
    return { id, status: 'pending', expires: now + 24 * 60 * 60_000 };
  }

  private tradeList(token: string | null): Record<string, unknown> {
    const userId = this.auth(token);
    const now = Date.now();
    this.sql.exec("UPDATE trade_offers SET status = 'expired' WHERE status = 'pending' AND expires <= ?", now);
    const rows = this.sql.exec<{
      id: string; from_user_id: number; to_user_id: number; offered_player_id: string | null;
      offered_gold: number; requested_player_id: string | null; requested_gold: number;
      status: string; created: number; expires: number;
      from_username: string; from_nickname: string; to_username: string; to_nickname: string;
    }>(
      'SELECT t.id, t.from_user_id, t.to_user_id, t.offered_player_id, t.offered_gold, ' +
      't.requested_player_id, t.requested_gold, t.status, t.created, t.expires, ' +
      'fu.username AS from_username, fu.nickname AS from_nickname, ' +
      'tu.username AS to_username, tu.nickname AS to_nickname ' +
      'FROM trade_offers t JOIN users fu ON fu.id = t.from_user_id ' +
      'JOIN users tu ON tu.id = t.to_user_id ' +
      'WHERE t.from_user_id = ? OR t.to_user_id = ? ORDER BY t.created DESC LIMIT 80',
      userId, userId
    ).toArray();
    return {
      incoming: rows.filter((row) => row.to_user_id === userId).slice(0, 40),
      outgoing: rows.filter((row) => row.from_user_id === userId).slice(0, 40)
    };
  }

  private respondTrade(token: string | null, idRaw: unknown, decisionRaw: unknown): Record<string, unknown> {
    const userId = this.auth(token);
    const id = String(idRaw ?? '').trim().toLowerCase();
    if (!/^[a-f0-9]{24}$/.test(id)) throw new HttpError(400, '거래 요청 ID가 올바르지 않습니다.');
    const trade = this.sql.exec<{
      from_user_id: number; to_user_id: number; offered_player_id: string | null; offered_gold: number;
      requested_player_id: string | null; requested_gold: number; status: string; expires: number;
    }>(
      'SELECT from_user_id, to_user_id, offered_player_id, offered_gold, requested_player_id, requested_gold, status, expires ' +
      'FROM trade_offers WHERE id = ?', id
    ).toArray()[0];
    if (!trade) throw new HttpError(404, '거래 요청을 찾을 수 없습니다.');
    if (trade.to_user_id !== userId) throw new HttpError(403, '이 거래 요청을 처리할 권한이 없습니다.');
    if (trade.status !== 'pending') throw new HttpError(409, '이미 처리된 거래 요청입니다.');
    if (trade.expires <= Date.now()) {
      this.sql.exec("UPDATE trade_offers SET status = 'expired' WHERE id = ? AND status = 'pending'", id);
      throw new HttpError(409, '거래 요청이 만료되었습니다.');
    }
    const decision = String(decisionRaw ?? '');
    if (decision === 'decline') {
      this.sql.exec("UPDATE trade_offers SET status = 'declined' WHERE id = ? AND status = 'pending'", id);
      return { id, status: 'declined' };
    }
    if (decision !== 'accept') throw new HttpError(400, '거래 수락 또는 거절을 선택해 주세요.');

    const fromSave = this.saveOf(trade.from_user_id);
    const toSave = this.saveOf(userId);
    const offeredPlayerId = this.validateTradePlayer(fromSave, trade.offered_player_id, '상대가 제시한');
    const requestedPlayerId = this.validateTradePlayer(toSave, trade.requested_player_id, '요청받은');
    if (offeredPlayerId && toSave.owned.includes(offeredPlayerId)) {
      throw new HttpError(409, '이미 보유한 선수라 거래할 수 없습니다.');
    }
    if (requestedPlayerId && fromSave.owned.includes(requestedPlayerId)) {
      throw new HttpError(409, '상대가 이미 보유한 선수라 거래할 수 없습니다.');
    }
    if (trade.offered_gold > fromSave.gold) throw new HttpError(409, '상대가 제시한 골드가 부족해 거래할 수 없습니다.');
    if (trade.requested_gold > toSave.gold) throw new HttpError(409, '요청받은 골드가 부족해 거래할 수 없습니다.');
    const nextFromGold = fromSave.gold - trade.offered_gold + trade.requested_gold;
    const nextToGold = toSave.gold - trade.requested_gold + trade.offered_gold;
    if (!Number.isSafeInteger(nextFromGold) || !Number.isSafeInteger(nextToGold)) {
      throw new HttpError(409, '거래 후 골드가 안전한 숫자 범위를 넘어 처리할 수 없습니다.');
    }

    const nextFromOwned = fromSave.owned.filter((playerId) => playerId !== offeredPlayerId);
    const nextToOwned = toSave.owned.filter((playerId) => playerId !== requestedPlayerId);
    if (requestedPlayerId) nextFromOwned.push(requestedPlayerId);
    if (offeredPlayerId) nextToOwned.push(offeredPlayerId);
    const nextFromLineup = fromSave.lineup.filter((playerId) => playerId !== offeredPlayerId && playerId !== requestedPlayerId);
    const nextToLineup = toSave.lineup.filter((playerId) => playerId !== offeredPlayerId && playerId !== requestedPlayerId);
    // Players received in a trade are registered; outgoing players stay in the seller's lifetime record.
    const nextFromCollection = addPlayersToCollection(fromSave.collection, requestedPlayerId ? [requestedPlayerId] : []);
    const nextToCollection = addPlayersToCollection(toSave.collection, offeredPlayerId ? [offeredPlayerId] : []);

    // All checks finish before either account is written; no await occurs during the exchange.
    this.sql.exec('UPDATE saves SET gold = ?, owned = ?, collection = ?, lineup = ? WHERE user_id = ?',
      nextFromGold, JSON.stringify(nextFromOwned), JSON.stringify(nextFromCollection), JSON.stringify(nextFromLineup), trade.from_user_id);
    this.sql.exec('UPDATE saves SET gold = ?, owned = ?, collection = ?, lineup = ? WHERE user_id = ?',
      nextToGold, JSON.stringify(nextToOwned), JSON.stringify(nextToCollection), JSON.stringify(nextToLineup), userId);
    this.sql.exec("UPDATE trade_offers SET status = 'accepted' WHERE id = ? AND status = 'pending'", id);
    return { id, status: 'accepted', save: this.saveOf(userId) };
  }

  private cancelTrade(token: string | null, idRaw: unknown): Record<string, unknown> {
    const userId = this.auth(token);
    const id = String(idRaw ?? '').trim().toLowerCase();
    if (!/^[a-f0-9]{24}$/.test(id)) throw new HttpError(400, '거래 요청 ID가 올바르지 않습니다.');
    const trade = this.sql.exec<{ from_user_id: number; status: string }>(
      'SELECT from_user_id, status FROM trade_offers WHERE id = ?', id
    ).toArray()[0];
    if (!trade) throw new HttpError(404, '거래 요청을 찾을 수 없습니다.');
    if (trade.from_user_id !== userId) throw new HttpError(403, '내가 보낸 거래 요청만 취소할 수 있습니다.');
    if (trade.status !== 'pending') throw new HttpError(409, '이미 처리된 거래 요청입니다.');
    this.sql.exec("UPDATE trade_offers SET status = 'cancelled' WHERE id = ? AND status = 'pending'", id);
    return { id, status: 'cancelled' };
  }

  private heartbeat(token: string | null): Record<string, unknown> {
    this.auth(token);
    return { online: true, last_seen: Date.now() };
  }

  private leaderboardPvp(): Record<string, unknown> {
    const entries = this.sql.exec<{
      username: string; nickname: string; wins: number;
    }>(
      `SELECT u.username, u.nickname, COALESCE(s.pvp_wins, 0) AS wins
       FROM users u JOIN saves s ON s.user_id = u.id
       WHERE COALESCE(s.pvp_wins, 0) > 0
       ORDER BY wins DESC, u.created ASC LIMIT 100`
    ).toArray();
    return { entries };
  }

  private leaderboardLeague(): Record<string, unknown> {
    const rows = this.sql.exec<{
      username: string; nickname: string; league: string; league_wins: number;
    }>(
      `SELECT u.username, u.nickname, COALESCE(s.league, '{}') AS league,
        COALESCE(s.league_wins, 0) AS league_wins
       FROM users u JOIN saves s ON s.user_id = u.id
       WHERE COALESCE(s.league_wins, 0) > 0
         OR COALESCE(json_extract(s.league, '$.championships'), 0) > 0
       ORDER BY league_wins DESC, u.created ASC LIMIT 250`
    ).toArray();
    const entries = rows.map((row) => {
      let career: LeagueCareer;
      try { career = normalizeLeagueCareer(JSON.parse(row.league || '{}')); }
      catch { career = normalizeLeagueCareer(null); }
      return {
        username: row.username,
        nickname: row.nickname,
        wins: row.league_wins,
        championships: career.championships,
        ai_level: career.aiLevel,
        seasons: career.seasonsPlayed
      };
    }).sort((a, b) =>
      b.wins - a.wins ||
      b.championships - a.championships ||
      b.ai_level - a.ai_level ||
      b.seasons - a.seasons ||
      a.username.localeCompare(b.username)
    ).slice(0, 100);
    return { entries };
  }

  private recordPvpWin(token: string | null, matchIdRaw: unknown): Record<string, unknown> {
    const userId = this.auth(token);
    const matchId = String(matchIdRaw ?? '').trim().toLowerCase();
    if (!/^[a-f0-9]{32}$/.test(matchId)) throw new HttpError(400, '유효하지 않은 대전 기록입니다.');
    const match = this.sql.exec<{
      home_user_id: number | null; away_user_id: number | null;
      home_score: number | null; away_score: number | null; verified: number;
    }>('SELECT home_user_id, away_user_id, home_score, away_score, verified FROM pvp_matches WHERE match_id = ?', matchId).toArray()[0];
    if (!match || !match.verified || match.home_score === null || match.away_score === null) {
      throw new HttpError(409, '양쪽 플레이어의 경기 결과 확인이 아직 끝나지 않았습니다.');
    }
    if (match.home_score === match.away_score) throw new HttpError(400, '무승부는 승리 횟수에 포함되지 않습니다.');
    const winnerId = match.home_score > match.away_score ? match.home_user_id : match.away_user_id;
    if (winnerId !== userId) throw new HttpError(403, '이 계정의 승리로 확인된 경기가 아닙니다.');
    const already = this.sql.exec('SELECT 1 FROM pvp_match_records WHERE match_id = ? AND user_id = ?', matchId, userId).toArray().length > 0;
    if (!already) {
      this.sql.exec('INSERT INTO pvp_match_records (match_id, user_id, created) VALUES (?, ?, ?)', matchId, userId, Date.now());
      this.sql.exec('UPDATE saves SET pvp_wins = pvp_wins + 1 WHERE user_id = ?', userId);
    }
    const wins = this.sql.exec<{ pvp_wins: number }>('SELECT pvp_wins FROM saves WHERE user_id = ?', userId).one().pvp_wins;
    return { recorded: !already, wins };
  }

  /** Internal-only room relay callbacks, reached through a Durable Object binding. */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== 'POST') return json({ ok: false, error: '허용되지 않은 요청입니다.' }, 405);
    const body = await readBody(request);
    if (url.pathname === '/internal/pvp/register') {
      const matchId = String(body.matchId ?? '').trim().toLowerCase();
      if (!/^[a-f0-9]{32}$/.test(matchId)) return json({ ok: false, error: '잘못된 경기 ID입니다.' }, 400);
      const userIdFor = (value: unknown): number | null => {
        const token = String(value ?? '').trim().toLowerCase();
        if (!/^[a-f0-9]{64}$/.test(token)) return null;
        const session = this.sql.exec<{ user_id: number; expires: number }>(
          'SELECT user_id, expires FROM sessions WHERE token = ?', token
        ).toArray()[0];
        if (!session || session.expires < Date.now()) return null;
        this.sql.exec('UPDATE sessions SET last_seen = ? WHERE token = ?', Date.now(), token);
        return session.user_id;
      };
      const homeId = userIdFor(body.homeToken);
      const awayId = userIdFor(body.awayToken);
      if (homeId !== null && homeId === awayId) {
        return json({ ok: false, error: '같은 계정 두 개로는 순위 기록을 남길 수 없습니다.' }, 409);
      }
      this.sql.exec(
        'INSERT OR IGNORE INTO pvp_matches (match_id, home_user_id, away_user_id, created) VALUES (?, ?, ?, ?)',
        matchId, homeId, awayId, Date.now()
      );
      return json({ ok: true });
    }
    if (url.pathname === '/internal/pvp/verify') {
      const matchId = String(body.matchId ?? '').trim().toLowerCase();
      const score = body.score;
      if (!/^[a-f0-9]{32}$/.test(matchId) || !Array.isArray(score) || score.length !== 2 ||
          !score.every((value) => Number.isInteger(value) && value >= 0 && value <= 300)) {
        return json({ ok: false, error: '잘못된 경기 결과입니다.' }, 400);
      }
      const existing = this.sql.exec<{ home_score: number | null; away_score: number | null; verified: number }>(
        'SELECT home_score, away_score, verified FROM pvp_matches WHERE match_id = ?', matchId
      ).toArray()[0];
      if (!existing) return json({ ok: false, error: '등록되지 않은 경기입니다.' }, 404);
      if (existing.verified) {
        return json({ ok: existing.home_score === score[0] && existing.away_score === score[1] });
      }
      this.sql.exec(
        'UPDATE pvp_matches SET home_score = ?, away_score = ?, verified = 1 WHERE match_id = ? AND verified = 0',
        score[0], score[1], matchId
      );
      return json({ ok: true });
    }
    return json({ ok: false, error: '없는 내부 경로입니다.' }, 404);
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

  private async setLeague(token: string | null, leagueRaw: unknown, wonRaw?: unknown): Promise<Record<string, unknown>> {
    const userId = this.auth(token);
    const currentSave = this.saveOf(userId);
    const settlement = settleSeasonAwardRewards(currentSave.league, leagueRaw);
    const nextGold = currentSave.gold + settlement.rewardGold;
    if (!Number.isSafeInteger(nextGold)) throw new HttpError(400, '시즌 보상 지급 후 보유 골드가 안전한 숫자 범위를 넘습니다.');
    const won = wonRaw === true ? 1 : 0;
    this.sql.exec(
      'UPDATE saves SET gold = ?, league = ?, league_wins = league_wins + ? WHERE user_id = ?',
      nextGold, JSON.stringify(settlement.career), won, userId
    );
    return { save: this.saveOf(userId), seasonAwardReward: settlement.rewardGold };
  }

  private async draw(token: string | null, countRaw?: unknown): Promise<Record<string, unknown>> {
    const userId = this.auth(token);
    const count = countRaw === undefined ? 1 : Number(countRaw);
    if (count !== 1 && count !== 10) throw new HttpError(400, '뽑기 횟수가 올바르지 않습니다.');
    const cost = count === 10 ? DRAW_TEN_COST : DRAW_COST;
    const save = this.saveOf(userId);
    if (save.gold < cost) throw new HttpError(400, '골드가 부족합니다.');

    // One server-side operation deducts the full price and records every result together.
    const results: Array<{ playerId: string; rarity: string; isNew: boolean; refund: number }> = [];
    let refundTotal = 0;
    for (let i = 0; i < count; i += 1) {
      const { player, rarity } = rollDraw();
      const isNew = !save.owned.includes(player.id);
      const refund = isNew ? 0 : getDuplicateRefund(rarity);
      if (isNew) save.owned.push(player.id);
      else refundTotal += refund;
      save.collection = addPlayersToCollection(save.collection, [player.id]);
      results.push({ playerId: player.id, rarity, isNew, refund });
    }
    const nextGold = save.gold - cost + refundTotal;
    if (!Number.isSafeInteger(nextGold)) throw new HttpError(400, '보유 골드가 안전한 숫자 범위를 넘습니다.');
    save.gold = nextGold;
    save.draws += count;
    this.sql.exec('UPDATE saves SET gold = ?, owned = ?, collection = ?, draws = ? WHERE user_id = ?', save.gold, JSON.stringify(save.owned), JSON.stringify(save.collection), save.draws, userId);
    return { results, save };
  }

  private sellPlayer(token: string | null, playerIdRaw: unknown): Record<string, unknown> {
    const userId = this.auth(token);
    const save = this.saveOf(userId);
    const sale = calculatePlayerSale(String(playerIdRaw ?? ''), save);
    if (!sale.ok) throw new HttpError(400, sale.error);
    this.sql.exec(
      'UPDATE saves SET gold = ?, owned = ?, lineup = ? WHERE user_id = ?',
      sale.gold, JSON.stringify(sale.owned), JSON.stringify(sale.lineup), userId
    );
    return {
      playerId: sale.playerId,
      rarity: sale.rarity,
      goldEarned: sale.goldEarned,
      save: this.saveOf(userId)
    };
  }

  private sellPlayers(token: string | null, playerIdsRaw: unknown): Record<string, unknown> {
    const userId = this.auth(token);
    const save = this.saveOf(userId);
    const sale = calculatePlayerSales(playerIdsRaw, save);
    if (!sale.ok) throw new HttpError(400, sale.error);

    // One SQL update means the selected group is either all sold or none are.
    this.sql.exec(
      'UPDATE saves SET gold = ?, owned = ?, lineup = ? WHERE user_id = ?',
      sale.gold, JSON.stringify(sale.owned), JSON.stringify(sale.lineup), userId
    );
    return {
      results: sale.sales.map((item) => ({
        playerId: item.playerId,
        rarity: item.rarity,
        goldEarned: item.goldEarned
      })),
      totalGoldEarned: sale.totalGoldEarned,
      save: this.saveOf(userId)
    };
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


type PvpRole = 'host' | 'guest';
interface PvpRoomState {
  hostToken: string;
  guestToken: string | null;
  seed: number;
  matchId: string;
  createdAt: number;
}
interface PvpRoster {
  ids: string[];
  synergyId: string | null;
  favoriteTeamId: string;
  nickname: string;
  authToken: string | null;
  inputBatch: boolean;
  courtTheme: string;
  clockRttMs: number;
}

const VALID_COURT_THEMES = new Set(['arena', 'beach', 'city', 'worn', 'retro']);
interface PvpFrameInput {
  moveX: number;
  moveY: number;
  turbo: boolean;
  passPressed: boolean;
  shootPressed: boolean;
  shootHeld: boolean;
  shootReleased: boolean;
  switchPressed: boolean;
}
interface PvpInputEnvelope {
  input: PvpFrameInput;
  sentAt: number | null;
}
interface PvpFramePair {
  home?: PvpInputEnvelope;
  away?: PvpInputEnvelope;
}

/** Short-lived, invite-code room that relays paired fixed-step inputs to both players. */
export class PvpRoom extends DurableObject<Env> {
  private storage: DurableObjectStorage;
  private roomEnv: Env;
  private sockets = new Map<WebSocket, PvpRole>();
  private rosters: Partial<Record<PvpRole, PvpRoster>> = {};
  private frames = new Map<number, PvpFramePair>();
  private nextFrame = 0;
  private resultReports: Partial<Record<PvpRole, [number, number]>> = {};
  private resultVerified = false;
  private quarterReady: Partial<Record<PvpRole, number>> = {};
  private resumedQuarters = new Set<number>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.storage = ctx.storage;
    this.roomEnv = env;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/create') {
      const existing = await this.storage.get<PvpRoomState>('room');
      if (existing && Date.now() - existing.createdAt < 15 * 60_000) {
        return json({ ok: false, error: '이미 사용 중인 방 코드입니다.' }, 409);
      }
      const state: PvpRoomState = {
        hostToken: randomHex(24),
        guestToken: null,
        seed: Number.parseInt(randomHex(4), 16) || 1,
        matchId: randomHex(16),
        createdAt: Date.now()
      };
      await this.storage.put('room', state);
      return json({ ok: true, token: state.hostToken, matchId: state.matchId });
    }
    if (request.method === 'POST' && url.pathname === '/join') {
      const state = await this.storage.get<PvpRoomState>('room');
      if (!state || Date.now() - state.createdAt >= 15 * 60_000) {
        return json({ ok: false, error: '방을 찾을 수 없거나 만료되었습니다.' }, 404);
      }
      if (state.guestToken) return json({ ok: false, error: '이미 두 명이 참가한 방입니다.' }, 409);
      state.guestToken = randomHex(24);
      await this.storage.put('room', state);
      return json({ ok: true, token: state.guestToken, matchId: state.matchId });
    }
    if (url.pathname !== '/connect' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return json({ ok: false, error: '잘못된 PVP 요청입니다.' }, 400);
    }
    const state = await this.storage.get<PvpRoomState>('room');
    const token = url.searchParams.get('token') ?? '';
    const role: PvpRole | null = state && token && token === state.hostToken
      ? 'host'
      : state && token && state.guestToken && token === state.guestToken ? 'guest' : null;
    if (!state || !role || Date.now() - state.createdAt >= 15 * 60_000) {
      return json({ ok: false, error: '방 참가 권한이 없거나 방이 만료되었습니다.' }, 403);
    }

    for (const [oldSocket, oldRole] of this.sockets) {
      if (oldRole === role) {
        this.sockets.delete(oldSocket);
        try { oldSocket.close(1012, 'reconnected'); } catch { /* already closed */ }
      }
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();
    this.sockets.set(server, role);
    server.addEventListener('message', (event) => { void this.handleMessage(server, role, state, event.data); });
    server.addEventListener('close', () => this.handleClose(server, role));
    server.addEventListener('error', () => this.handleClose(server, role));
    server.send(JSON.stringify({ type: 'connected', role }));
    if ([...this.sockets.values()].length === 2) this.broadcast({ type: 'peer-joined' });
    return new Response(null, { status: 101, webSocket: client });
  }

  private handleClose(socket: WebSocket, role: PvpRole): void {
    if (!this.sockets.has(socket)) return;
    this.sockets.delete(socket);
    delete this.quarterReady[role];
    this.broadcast({ type: 'peer-left', role });
    this.frames.clear();
  }

  private broadcast(message: Record<string, unknown>): void {
    const encoded = JSON.stringify(message);
    for (const socket of this.sockets.keys()) {
      try { socket.send(encoded); } catch { /* closed socket is removed by its close event */ }
    }
  }

  private cleanInput(raw: unknown): PvpFrameInput | null {
    if (!raw || typeof raw !== 'object') return null;
    const value = raw as Record<string, unknown>;
    const moveX = Number(value.moveX), moveY = Number(value.moveY);
    const turbo = value.turbo, passPressed = value.passPressed, shootPressed = value.shootPressed;
    const shootHeld = value.shootHeld, shootReleased = value.shootReleased, switchPressed = value.switchPressed;
    if (!Number.isFinite(moveX) || !Number.isFinite(moveY) ||
        typeof turbo !== 'boolean' || typeof passPressed !== 'boolean' ||
        typeof shootPressed !== 'boolean' || typeof shootHeld !== 'boolean' ||
        typeof shootReleased !== 'boolean' || typeof switchPressed !== 'boolean') return null;
    return {
      moveX: Math.max(-1, Math.min(1, moveX)),
      moveY: Math.max(-1, Math.min(1, moveY)),
      turbo, passPressed, shootPressed, shootHeld, shootReleased, switchPressed
    };
  }

  private async handleMessage(socket: WebSocket, role: PvpRole, state: PvpRoomState, raw: string | ArrayBuffer | Blob): Promise<void> {
    if (!this.sockets.has(socket)) return;
    let message: Record<string, unknown>;
    try {
      const encoded = typeof raw === 'string' ? raw : raw instanceof ArrayBuffer ? new TextDecoder().decode(raw) : '';
      if (!encoded || encoded.length > 4096) return;
      message = JSON.parse(encoded) as Record<string, unknown>;
    } catch { return; }

    if (message.type === 'clock-ping') {
      const clientSentAt=Number(message.clientSentAt);
      if(Number.isFinite(clientSentAt)&&clientSentAt>=0) socket.send(JSON.stringify({type:'clock-pong',clientSentAt,serverTime:Date.now()}));
      return;
    }
    if (message.type === 'ready') {
      const ids = Array.isArray(message.playerIds) ? message.playerIds.filter((id): id is string => typeof id === 'string') : [];
      const roster = ids.map((id) => findPlayer(id));
      if (ids.length !== 3 || new Set(ids).size !== 3 || roster.some((player) => !player)) {
        socket.send(JSON.stringify({ type: 'error', message: '선발 선수 구성이 올바르지 않습니다.' }));
        return;
      }
      const favoriteTeamId = String(message.favoriteTeamId ?? '').trim().toUpperCase();
      if (!getTeam(favoriteTeamId)) {
        socket.send(JSON.stringify({ type: 'error', message: '응원 구단 정보가 올바르지 않습니다. 구단을 다시 선택해 주세요.' }));
        return;
      }
      const nickname = String(message.nickname ?? (role === 'host' ? '홈팀' : '원정팀')).trim().replace(/\\s+/g, ' ').slice(0, 12);
      const rawToken = String(message.authToken ?? '').trim().toLowerCase();
      const authToken = /^[a-f0-9]{64}$/.test(rawToken) ? rawToken : null;
      const requestedSynergyId = typeof message.synergyId === 'string' ? message.synergyId : null;
      const selectedSynergy = getActiveTeamSynergy(roster.filter((player): player is NonNullable<typeof player> => !!player), requestedSynergyId);
      const requestedTheme = String(message.courtTheme ?? 'arena');
      const courtTheme = VALID_COURT_THEMES.has(requestedTheme) ? requestedTheme : 'arena';
      const rawClockRtt = Number(message.clockRttMs);
      const clockRttMs = Number.isFinite(rawClockRtt) && rawClockRtt >= 0 && rawClockRtt <= 2000
        ? rawClockRtt : 120;
      this.rosters[role] = {
        ids,
        synergyId: selectedSynergy?.id ?? null,
        favoriteTeamId,
        nickname: nickname || (role === 'host' ? '홈팀' : '원정팀'),
        authToken,
        inputBatch: message.protocol === 2,
        courtTheme,
        clockRttMs
      };
      const home = this.rosters.host;
      const away = this.rosters.guest;
      if (home && away) {
        const directory = this.roomEnv.DIRECTORY.get(this.roomEnv.DIRECTORY.idFromName('global'));
        const registration = await directory.fetch('https://directory.internal/internal/pvp/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ matchId: state.matchId, homeToken: home.authToken, awayToken: away.authToken })
        });
        if (!registration.ok) {
          this.broadcast({ type: 'error', message: '대전 기록을 등록하지 못했습니다. 방을 새로 만들어 주세요.' });
          return;
        }
        const homePlayers = home.ids.map((id) => findPlayer(id)!);
        const awayPlayers = away.ids.map((id) => findPlayer(id)!);
        // Both peers use a common delay large enough for the slower measured round trip.
        const playoutDelayMs = Math.min(220, Math.max(45, Math.ceil(Math.max(home.clockRttMs, away.clockRttMs) + 25)));
        const startAt = Date.now() + 800;
        this.broadcast({
          type: 'match-ready',
          matchId: state.matchId,
          home: { nickname: home.nickname, players: homePlayers, favoriteTeamId: home.favoriteTeamId, synergyId: home.synergyId },
          away: { nickname: away.nickname, players: awayPlayers, favoriteTeamId: away.favoriteTeamId, synergyId: away.synergyId },
          seed: state.seed,
          startAt,
          playoutDelayMs,
          courtTheme: home.courtTheme
        });
      }
      return;
    }
    if (message.type === 'quarter-ready') {
      const quarter = Number(message.quarter);
      if (!Number.isSafeInteger(quarter) || quarter !== 1 || this.resumedQuarters.has(quarter)) return;
      this.quarterReady[role] = quarter;
      const homeReady = this.quarterReady.host;
      const awayReady = this.quarterReady.guest;
      if (homeReady === quarter && awayReady === quarter) {
        this.quarterReady = {};
        this.resumedQuarters.add(quarter);
        // Both peers resume immediately before this shared fixed-step frame.
        this.broadcast({ type: 'quarter-resume', quarter, frame: this.nextFrame });
      } else {
        socket.send(JSON.stringify({ type: 'quarter-waiting', quarter }));
      }
      return;
    }
    if (message.type === 'input' || message.type === 'input-batch') {
      const rawFrames: unknown[] = message.type === 'input'
        ? [{ frame: message.frame, input: message.input, sentAt: message.sentAt }]
        : Array.isArray(message.frames) ? message.frames : [];
      if (rawFrames.length < 1 || rawFrames.length > 4) return;
      const parsed: Array<{ frame: number; input: PvpFrameInput; sentAt: number | null }> = [];
      let previousFrame = this.nextFrame - 1;
      for (const rawFrame of rawFrames) {
        if (!rawFrame || typeof rawFrame !== 'object') return;
        const entry = rawFrame as Record<string, unknown>;
        const frame = Number(entry.frame);
        const input = this.cleanInput(entry.input);
        if (!Number.isSafeInteger(frame) || frame < this.nextFrame || frame > this.nextFrame + 180 ||
            frame <= previousFrame || !input) return;
        const sentAtValue = Number(entry.sentAt);
        const sentAt = Number.isFinite(sentAtValue) && sentAtValue >= 0 && sentAtValue <= 1e12 ? sentAtValue : null;
        parsed.push({ frame, input, sentAt });
        previousFrame = frame;
      }
      for (const entry of parsed) {
        let pair = this.frames.get(entry.frame);
        if (!pair) {
          if (this.frames.size > 240) return;
          pair = {};
          this.frames.set(entry.frame, pair);
        }
        const envelope: PvpInputEnvelope = { input: entry.input, sentAt: entry.sentAt };
        if (role === 'host') pair.home = envelope;
        else pair.away = envelope;
      }
      const readyFrames: Array<{ frame: number; home: PvpFrameInput; away: PvpFrameInput; homeSentAt: number | null; awaySentAt: number | null }> = [];
      while (readyFrames.length < 4) {
        const ready = this.frames.get(this.nextFrame);
        if (!ready?.home || !ready.away) break;
        readyFrames.push({
          frame: this.nextFrame,
          home: ready.home.input,
          away: ready.away.input,
          homeSentAt: ready.home.sentAt,
          awaySentAt: ready.away.sentAt
        });
        this.frames.delete(this.nextFrame);
        this.nextFrame += 1;
      }
      if (readyFrames.length) {
        const useBatch = this.rosters.host?.inputBatch === true && this.rosters.guest?.inputBatch === true;
        if (useBatch) this.broadcast({ type: 'frames', frames: readyFrames });
        else for (const ready of readyFrames) this.broadcast({ type: 'frame', ...ready });
      }
      return;
    }
    if (message.type === 'result') {
      if (this.resultVerified || !Array.isArray(message.score) || message.score.length !== 2 ||
          !message.score.every((value) => Number.isInteger(value) && value >= 0 && value <= 300)) return;
      this.resultReports[role] = [message.score[0] as number, message.score[1] as number];
      const home = this.resultReports.host;
      const away = this.resultReports.guest;
      if (!home || !away) return;
      if (home[0] !== away[0] || home[1] !== away[1]) {
        this.broadcast({ type: 'result-mismatch', message: '양쪽 경기 결과가 일치하지 않아 순위 기록을 저장하지 않았습니다.' });
        return;
      }
      const directory = this.roomEnv.DIRECTORY.get(this.roomEnv.DIRECTORY.idFromName('global'));
      const verification = await directory.fetch('https://directory.internal/internal/pvp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId: state.matchId, score: home })
      });
      if (!verification.ok) {
        this.broadcast({ type: 'error', message: '경기 결과 확인에 실패해 순위표에 기록하지 못했습니다.' });
        return;
      }
      this.resultVerified = true;
      this.broadcast({ type: 'verified-result', matchId: state.matchId, score: home });
      return;
    }
    if (message.type === 'leave') {
      this.broadcast({ type: 'peer-left', role });
      try { socket.close(1000, 'left'); } catch { /* already closed */ }
    }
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

const POST_ACTIONS = new Set(['register', 'login', 'logout', 'lineup', 'league', 'draw', 'sell', 'sell/bulk', 'match/start', 'match/finish', 'gm/setup', 'gm/login', 'gm/logout', 'admin/accounts', 'admin/account', 'admin/player/grant', 'admin/player/revoke', 'admin/gold', 'pvp/record', 'presence/heartbeat', 'trades/create', 'trades/respond', 'trades/cancel']);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const action = url.pathname.slice('/api/'.length);
    if (action === 'health') return json({ ok: true, service: 'n-oh-ba' });
    const post = request.method === 'POST';
    if (action === 'pvp/connect') {
      const room = (url.searchParams.get('room') ?? '').toUpperCase();
      if (request.method !== 'GET' || !/^[A-F0-9]{6}$/.test(room)) return json({ ok: false, error: '방 코드가 올바르지 않습니다.' }, 400);
      const stub = env.PVP_ROOMS.get(env.PVP_ROOMS.idFromName(room));
      const internalUrl = new URL('https://pvp.internal/connect');
      internalUrl.search = url.search;
      return stub.fetch(new Request(internalUrl.toString(), request));
    }
    if (action === 'pvp/create' || action === 'pvp/join') {
      if (!post) return json({ ok: false, error: '잘못된 요청입니다.' }, 405);
      const body = await readBody(request);
      const room = action === 'pvp/create' ? randomHex(3).toUpperCase() : String(body.room ?? '').trim().toUpperCase();
      if (!/^[A-F0-9]{6}$/.test(room)) return json({ ok: false, error: '방 코드는 영문 A~F와 숫자 0~9로 된 6자리입니다.' }, 400);
      const stub = env.PVP_ROOMS.get(env.PVP_ROOMS.idFromName(room));
      const internalPath = action === 'pvp/create' ? '/create' : '/join';
      const response = await stub.fetch('https://pvp.internal' + internalPath, { method: 'POST' });
      if (action === 'pvp/create' && response.status === 409) {
        const retryCode = randomHex(3).toUpperCase();
        const retryStub = env.PVP_ROOMS.get(env.PVP_ROOMS.idFromName(retryCode));
        return retryStub.fetch('https://pvp.internal/create', { method: 'POST' }).then(async (result) => {
          const data = await result.json() as Record<string, unknown>;
          return json({ ...data, room: retryCode }, result.status);
        });
      }
      const data = await response.json() as Record<string, unknown>;
      return json({ ...data, ...(response.ok ? { room } : {}) }, response.status);
    }
    const GET_ACTIONS = new Set(['me', 'leaderboard/pvp', 'leaderboard/league', 'online/users', 'trades/list']);
    if (post ? !POST_ACTIONS.has(action) : !GET_ACTIONS.has(action)) return json({ ok: false, error: '없는 API입니다.' }, 404);
    const auth = request.headers.get('Authorization');
    const token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : null;
    const gmToken = request.headers.get('X-GM-Session');
    const body = post ? await readBody(request) : {};
    const directory = env.DIRECTORY.get(env.DIRECTORY.idFromName('global'));
    const { status, data } = await directory.api(action, token, gmToken, body);
    return json(data, status);
  }
} satisfies ExportedHandler<Env>;
