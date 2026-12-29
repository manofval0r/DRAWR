import {
  DEFAULT_STARTING_VP,
  QUESTION_BY_ID,
  VP_FLOOR,
  damerauLevenshtein,
  canAcceptSoloTier,
  getDailyChalkboardPrompts,
  getSoloWaveSpec,
  getMaxTypoDistance,
  normalizeGuess,
  phoneticPhraseSignature,
  type CircleConfig,
  type ClientMessage,
  type CuratedQuestion,
  type DailyLeaderboardEntry,
  type GlobalOlaEntry,
} from '@deepcut/shared';
import { CircleRoomEngine, cleanConfig, isBotId, type BotMove } from './circle-room';
import {
  LobbyDirectoryStore,
  generateRoomCode,
  type DirectoryEntry,
} from './lobby-directory';
import { ALL_QUESTION_PACKS } from './packs';
import {
  AnswerValidator,
  InMemoryDrawnOnceLedger,
  type DrawnOnceLedger,
  type KnowledgeTierStore,
} from './validator';
import { balanceOf, placeBet, refundStale, settleMatch } from './bets';
import { rateMatch } from './ratings';
import { createWikipediaVerifier } from './wikipedia-verifier';

export interface Env {
  CIRCLE_ROOM: DurableObjectNamespace;
  LOBBY_DIRECTORY: DurableObjectNamespace;
  DEEPCUT_DB?: D1Database;
}

class D1DrawnOnceLedger implements DrawnOnceLedger {
  constructor(private db: D1Database) {}

  async recordDraw(
    questionId: string,
    canonicalKey: string,
    playerName: string,
    canonicalLabel?: string,
  ): Promise<{ previousDrawCount: number; firstDrawnBy: string }> {
    // Atomic upsert avoids concurrent SELECT-then-INSERT unique constraint races
    const row = await this.db
      .prepare(
        `INSERT INTO drawn_once_ledger (question_id, canonical_key, canonical_label, draw_count, first_drawn_by, first_drawn_at)
         VALUES (?, ?, ?, 1, ?, ?)
         ON CONFLICT(question_id, canonical_key) DO UPDATE SET
           draw_count = drawn_once_ledger.draw_count + 1
         RETURNING draw_count, first_drawn_by`,
      )
      .bind(questionId, canonicalKey, canonicalLabel || canonicalKey, playerName, Date.now())
      .first<{ draw_count: number; first_drawn_by: string }>();

    if (!row) {
      return { previousDrawCount: 0, firstDrawnBy: playerName };
    }
    return {
      previousDrawCount: Math.max(0, row.draw_count - 1),
      firstDrawnBy: row.first_drawn_by,
    };
  }
}

/** For callers we can't trust: reports past draws but never records one. Only rooms write the ledger. */
function readOnlyLedger(db: D1Database): DrawnOnceLedger {
  return {
    async recordDraw(questionId, canonicalKey, playerName) {
      const row = await db
        .prepare('SELECT draw_count, first_drawn_by FROM drawn_once_ledger WHERE question_id = ? AND canonical_key = ?')
        .bind(questionId, canonicalKey)
        .first<{ draw_count: number; first_drawn_by: string }>();
      return { previousDrawCount: row?.draw_count ?? 0, firstDrawnBy: row?.first_drawn_by ?? playerName };
    },
  };
}

const fallbackPlayerKeys = new Map<string, string>();

/**
 * True if this writer may change the player's leaderboard rows.
 * shortcut: first keyed write claims the ID, so unclaimed legacy IDs can be squatted; needs accounts to close.
 */
async function mayWriteAs(env: Env, playerId: string, writeKey: unknown): Promise<boolean> {
  let hash = '';
  if (typeof writeKey === 'string' && writeKey.length >= 16 && writeKey.length <= 128) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(writeKey));
    hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  const db = env.DEEPCUT_DB;
  if (!db) {
    if (hash && !fallbackPlayerKeys.has(playerId)) fallbackPlayerKeys.set(playerId, hash);
    const owner = fallbackPlayerKeys.get(playerId);
    return !owner || owner === hash;
  }
  if (hash) {
    await db.prepare('INSERT OR IGNORE INTO player_keys (player_id, key_hash) VALUES (?, ?)').bind(playerId, hash).run();
  }
  const row = await db
    .prepare('SELECT key_hash FROM player_keys WHERE player_id = ?')
    .bind(playerId)
    .first<{ key_hash: string }>();
  return !row || row.key_hash === hash;
}

/** Re-scores a Daily run from the words the player typed; the client's own totals are ignored. */
async function scoreDailyRun(env: Env, dateKey: string, answers: unknown[]) {
  const deck = getDailyChalkboardPrompts(ALL_QUESTION_PACKS, dateKey, 5);
  // Fresh in-memory ledger: matches the client, which scores each run from zero draws.
  // No live lookups: long-tail words count only if /validate already confirmed and cached them.
  const validator = new AnswerValidator(deck, {
    knowledgeTier: env.DEEPCUT_DB ? new D1KnowledgeTierStore(env.DEEPCUT_DB) : undefined,
  });
  const used = new Set<string>();
  const total = { score: 0, drawnOnceCount: 0, phantomCount: 0 };
  const waves = new Map<number, { points: number; answers: number }>();
  // An honest five-wave run stays well under this.
  for (const answer of answers.slice(0, 120)) {
    const { wave, word } = (answer ?? {}) as { wave?: unknown; word?: unknown };
    const index = Math.floor(Number(wave));
    const question = deck[index - 1]; // the daily run is waves 1-5, one prompt each
    if (!question) continue;
    // Same rules as the client: a wave ends once its quota is met, and boss waves refuse common words.
    const spec = getSoloWaveSpec(index, 0, question.poolSize);
    const minAnswers = Math.max(1, Math.min(spec.minAnswers, question.estimatedAnswerCount));
    const tally = waves.get(index) ?? { points: 0, answers: 0 };
    if (tally.points >= spec.quotaPoints && tally.answers >= minAnswers) continue;
    const result = await validator.validate({
      questionId: question.id,
      rawInput: String(word ?? '').slice(0, 100),
      usedCanonicalKeys: used,
      playerName: '',
      remainingMs: 0,
    });
    if (!result.valid || !canAcceptSoloTier(spec, result.tier)) continue;
    waves.set(index, { points: tally.points + result.points, answers: tally.answers + 1 });
    used.add(result.canonicalKey);
    total.score += result.points;
    if (result.tier === 'drawn_once') total.drawnOnceCount += 1;
    if (result.tier === 'phantom') total.phantomCount += 1;
  }
  return total;
}

class D1KnowledgeTierStore implements KnowledgeTierStore {
  constructor(private db: D1Database) {}

  async lookup(input: {
    question: CuratedQuestion;
    normalizedInput: string;
    rawInput: string;
  }): Promise<{ canonical: string; baseRarityScore: number } | null> {
    // 1. Check persistent Wikipedia write-through cache for this exact question
    const cached = await this.db
      .prepare(
        'SELECT canonical_label, base_rarity_score FROM cached_fallback_answers WHERE question_id = ? AND normalized_input = ?',
      )
      .bind(input.question.id, input.normalizedInput)
      .first<{ canonical_label: string; base_rarity_score: number }>();
    if (cached) {
      return { canonical: cached.canonical_label, baseRarityScore: cached.base_rarity_score };
    }

    // 2. Check Tier-2 D1 knowledge_entities (exact -> phonetic -> FTS5 trigram) for open pools
    if (input.question.poolSize !== 'open') return null;

    const exactEntity = await this.db
      .prepare(
        'SELECT canonical_label, base_rarity_score FROM knowledge_entities WHERE category = ? AND canonical_key = ?',
      )
      .bind(input.question.category, input.normalizedInput)
      .first<{ canonical_label: string; base_rarity_score: number }>();
    if (exactEntity) {
      return {
        canonical: exactEntity.canonical_label,
        baseRarityScore: exactEntity.base_rarity_score,
      };
    }

    const sig = phoneticPhraseSignature(input.normalizedInput);
    if (sig && this.db.prepare) {
      const phonRows = await this.db
        .prepare(
          'SELECT canonical_key, canonical_label, base_rarity_score FROM knowledge_entities WHERE category = ? AND phonetic = ? LIMIT 12',
        )
        .bind(input.question.category, sig)
        .all?.<{ canonical_key: string; canonical_label: string; base_rarity_score: number }>();
      const maxD = Math.max(1, getMaxTypoDistance(input.normalizedInput.length));
      for (const row of phonRows?.results ?? []) {
        if (damerauLevenshtein(input.normalizedInput, normalizeGuess(row.canonical_key)) <= maxD) {
          return { canonical: row.canonical_label, baseRarityScore: row.base_rarity_score };
        }
      }
    }

    return null;
  }

  async save(input: {
    questionId: string;
    category: string;
    normalizedInput?: string;
    canonicalKey: string;
    canonicalLabel: string;
    baseRarityScore: number;
  }): Promise<void> {
    const now = Date.now();
    await this.db
      .prepare(
        'INSERT OR REPLACE INTO cached_fallback_answers (question_id, normalized_input, canonical_label, base_rarity_score, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .bind(
        input.questionId,
        input.canonicalKey,
        input.canonicalLabel,
        input.baseRarityScore,
        now,
      )
      .run();

    if (input.normalizedInput && input.normalizedInput !== input.canonicalKey) {
      await this.db
        .prepare(
          'INSERT OR REPLACE INTO cached_fallback_answers (question_id, normalized_input, canonical_label, base_rarity_score, created_at) VALUES (?, ?, ?, ?, ?)',
        )
        .bind(
          input.questionId,
          input.normalizedInput,
          input.canonicalLabel,
          input.baseRarityScore,
          now,
        )
        .run();
    }
  }
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const fallbackDailyBoard = new Map<string, Map<string, DailyLeaderboardEntry>>();

function sortDailyEntries(entries: DailyLeaderboardEntry[]): DailyLeaderboardEntry[] {
  return [...entries].sort(
    (a, b) => b.score - a.score || b.leavesLeft - a.leavesLeft || a.submittedAt - b.submittedAt,
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json(
        { ok: true, runtime: 'cloudflare-workers', packs: ALL_QUESTION_PACKS.length },
        { headers: CORS_HEADERS },
      );
    }

    if (request.method === 'POST' && url.pathname === '/validate') {
      const payload = (await request.json().catch(() => null)) as {
        questionId?: string;
        text?: string;
        usedKeys?: string[];
        playerName?: string;
        remainingMs?: number;
      } | null;
      if (!payload?.questionId || !payload?.text) {
        return Response.json(
          { valid: false, reason: 'invalid' },
          { status: 400, headers: CORS_HEADERS },
        );
      }
      const rawText = String(payload.text).trim().slice(0, 100);
      if (!rawText) {
        return Response.json(
          { valid: false, reason: 'invalid' },
          { status: 400, headers: CORS_HEADERS },
        );
      }
      const targetQuestion = QUESTION_BY_ID.get(payload.questionId);
      if (!targetQuestion) {
        return Response.json(
          { valid: false, reason: 'unknown_question' },
          { headers: CORS_HEADERS },
        );
      }
      const ledger: DrawnOnceLedger = env.DEEPCUT_DB
        ? readOnlyLedger(env.DEEPCUT_DB)
        : new InMemoryDrawnOnceLedger();
      const knowledgeTier: KnowledgeTierStore | undefined = env.DEEPCUT_DB
        ? new D1KnowledgeTierStore(env.DEEPCUT_DB)
        : undefined;
      const fallback = createWikipediaVerifier({ timeoutMs: 5500 });
      // Index ONLY the single requested question (WeakMap-cached in shared matcher -> sub-1ms CPU!)
      const validator = new AnswerValidator([targetQuestion], {
        ledger,
        knowledgeTier,
        fallback,
      });
      const usedSet = new Set<string>(
        Array.isArray(payload.usedKeys)
          ? payload.usedKeys.slice(0, 250).map((k) => normalizeGuess(String(k)))
          : [],
      );
      const result = await validator.validate({
        questionId: payload.questionId,
        rawInput: rawText,
        usedCanonicalKeys: usedSet,
        playerName: String(payload.playerName || 'Player').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 20) || 'Player',
        remainingMs: Math.max(0, Math.min(60_000, Number(payload.remainingMs ?? 12_000))),
      });
      return Response.json(result, { headers: CORS_HEADERS });
    }

    if (url.pathname === '/daily-leaderboard') {
      const dateKey = (url.searchParams.get('date') || new Date().toISOString().slice(0, 10)).slice(0, 10);

      if (request.method === 'GET') {
        if (env.DEEPCUT_DB) {
          const rows = await env.DEEPCUT_DB.prepare(
            `SELECT date_key, player_id, username, ola, score, leaves_left, drawn_once_count, phantom_count, submitted_at
             FROM daily_scores
             WHERE date_key = ?
             ORDER BY score DESC, leaves_left DESC, submitted_at ASC
             LIMIT 50`,
          )
            .bind(dateKey)
            .all?.<{
              date_key: string;
              player_id: string;
              username: string;
              ola: number;
              score: number;
              leaves_left: number;
              drawn_once_count: number;
              phantom_count: number;
              submitted_at: number;
            }>();
          const entries: DailyLeaderboardEntry[] = (rows?.results ?? []).map((r) => ({
            dateKey: r.date_key,
            playerId: r.player_id,
            username: r.username,
            ola: r.ola,
            score: r.score,
            leavesLeft: r.leaves_left,
            drawnOnceCount: r.drawn_once_count,
            phantomCount: r.phantom_count,
            submittedAt: r.submitted_at,
          }));
          return Response.json({ dateKey, entries }, { headers: CORS_HEADERS });
        }

        const map = fallbackDailyBoard.get(dateKey);
        const entries = map ? sortDailyEntries(Array.from(map.values())).slice(0, 50) : [];
        return Response.json({ dateKey, entries }, { headers: CORS_HEADERS });
      }

      if (request.method === 'POST') {
        const payload = (await request.json().catch(() => null)) as
          | (Partial<DailyLeaderboardEntry> & { answers?: unknown; writeKey?: unknown })
          | null;
        const playerId = String(payload?.playerId ?? '').trim();
        if (playerId.length < 3 || playerId.length > 64) {
          return Response.json({ error: 'valid playerId required' }, { status: 400, headers: CORS_HEADERS });
        }
        const entryDate = String(payload?.dateKey || dateKey).slice(0, 10);
        // One day either side of UTC today covers slow submissions and clock skew.
        const dayOffset = Math.abs(Date.parse(entryDate) - Date.parse(new Date().toISOString().slice(0, 10)));
        if (!Array.isArray(payload?.answers) || !(dayOffset <= 86_400_000)) {
          return Response.json({ error: 'invalid score payload' }, { status: 400, headers: CORS_HEADERS });
        }
        if (!(await mayWriteAs(env, playerId, payload.writeKey))) {
          return Response.json({ error: 'player belongs to another device' }, { status: 403, headers: CORS_HEADERS });
        }
        const stored = await env.DEEPCUT_DB?.prepare('SELECT ola FROM ola_rankings WHERE player_id = ?')
          .bind(playerId)
          .first<{ ola: number }>();
        const rating = stored?.ola ?? DEFAULT_STARTING_VP;
        const entry: DailyLeaderboardEntry = {
          dateKey: entryDate,
          playerId,
          username: String(payload.username || 'DeskPlayer').trim().slice(0, 20),
          vp: rating,
          ola: rating,
          ...(await scoreDailyRun(env, entryDate, payload.answers)),
          leavesLeft: Math.max(0, Math.min(4, Math.floor(Number(payload.leavesLeft ?? 0)))),
          submittedAt: Date.now(),
        };

        if (env.DEEPCUT_DB) {
          await env.DEEPCUT_DB.prepare(
            `INSERT INTO daily_scores (date_key, player_id, username, ola, score, leaves_left, drawn_once_count, phantom_count, submitted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(date_key, player_id) DO UPDATE SET
               username = excluded.username,
               ola = excluded.ola,
               score = MAX(daily_scores.score, excluded.score),
               leaves_left = CASE WHEN excluded.score >= daily_scores.score THEN excluded.leaves_left ELSE daily_scores.leaves_left END,
               drawn_once_count = MAX(daily_scores.drawn_once_count, excluded.drawn_once_count),
               phantom_count = MAX(daily_scores.phantom_count, excluded.phantom_count),
               submitted_at = CASE WHEN excluded.score > daily_scores.score THEN excluded.submitted_at ELSE daily_scores.submitted_at END`,
          )
            .bind(
              entry.dateKey,
              entry.playerId,
              entry.username,
              entry.ola,
              entry.score,
              entry.leavesLeft,
              entry.drawnOnceCount,
              entry.phantomCount,
              entry.submittedAt,
            )
            .run();

          const rows = await env.DEEPCUT_DB.prepare(
            `SELECT date_key, player_id, username, ola, score, leaves_left, drawn_once_count, phantom_count, submitted_at
             FROM daily_scores
             WHERE date_key = ?
             ORDER BY score DESC, leaves_left DESC, submitted_at ASC
             LIMIT 50`,
          )
            .bind(entry.dateKey)
            .all?.<{
              date_key: string;
              player_id: string;
              username: string;
              ola: number;
              score: number;
              leaves_left: number;
              drawn_once_count: number;
              phantom_count: number;
              submitted_at: number;
            }>();
          const entries: DailyLeaderboardEntry[] = (rows?.results ?? []).map((r) => ({
            dateKey: r.date_key,
            playerId: r.player_id,
            username: r.username,
            ola: r.ola,
            score: r.score,
            leavesLeft: r.leaves_left,
            drawnOnceCount: r.drawn_once_count,
            phantomCount: r.phantom_count,
            submittedAt: r.submitted_at,
          }));
          return Response.json({ ok: true, dateKey: entry.dateKey, entries }, { headers: CORS_HEADERS });
        }

        let map = fallbackDailyBoard.get(entry.dateKey);
        if (!map) {
          map = new Map();
          fallbackDailyBoard.set(entry.dateKey, map);
        }
        const prev = map.get(entry.playerId);
        if (!prev || entry.score > prev.score || (entry.score === prev.score && entry.leavesLeft > prev.leavesLeft)) {
          map.set(entry.playerId, entry);
        }
        const entries = sortDailyEntries(Array.from(map.values())).slice(0, 50);
        return Response.json({ ok: true, dateKey: entry.dateKey, entries }, { headers: CORS_HEADERS });
      }
    }

    if (url.pathname === '/ola-leaderboard') {
      if (request.method === 'GET') {
        if (env.DEEPCUT_DB) {
          const rows = await env.DEEPCUT_DB.prepare(
            `SELECT player_id, username, ola, matches_played, double_crowns, drawn_once_total, updated_at
             FROM ola_rankings
             ORDER BY ola DESC, double_crowns DESC, updated_at DESC
             LIMIT 50`,
          ).all?.<{
            player_id: string;
            username: string;
            ola: number;
            matches_played: number;
            double_crowns: number;
            drawn_once_total: number;
            updated_at: number;
          }>();
          const entries: GlobalOlaEntry[] = (rows?.results ?? []).map((r) => ({
            playerId: r.player_id,
            username: r.username,
            ola: r.ola,
            matchesPlayed: r.matches_played,
            doubleCrowns: r.double_crowns,
            drawnOnceTotal: r.drawn_once_total,
            updatedAt: r.updated_at,
          }));
          return Response.json({ entries }, { headers: CORS_HEADERS });
        }
        return Response.json({ entries: [] }, { headers: CORS_HEADERS });
      }

      if (request.method === 'POST') {
        const payload = (await request.json().catch(() => null)) as Partial<GlobalOlaEntry> | null;
        const playerId = String(payload?.playerId ?? '').trim();
        if (playerId.length < 3 || playerId.length > 64) {
          return Response.json({ error: 'valid playerId required' }, { status: 400, headers: CORS_HEADERS });
        }
        if (!(await mayWriteAs(env, playerId, (payload as { writeKey?: unknown } | null)?.writeKey))) {
          return Response.json({ error: 'player belongs to another device' }, { status: 403, headers: CORS_HEADERS });
        }
        // Ratings and records come only from matches the server ran; a client may only rename its row.
        const username = String(payload?.username || 'DeskPlayer').trim().slice(0, 20);
        if (env.DEEPCUT_DB) {
          await env.DEEPCUT_DB.prepare('UPDATE ola_rankings SET username = ? WHERE player_id = ?')
            .bind(username, playerId)
            .run();
        }
        return Response.json({ ok: true }, { headers: CORS_HEADERS });
      }
    }

    if (url.pathname === '/circles') {
      const lobbyId = env.LOBBY_DIRECTORY.idFromName('global-lobby');
      const stub = env.LOBBY_DIRECTORY.get(lobbyId);
      const res = await stub.fetch(request);
      if (request.method === 'POST' && res.status === 201) {
        const created = (await res.clone().json().catch(() => null)) as {
          code?: string;
          config?: CircleConfig;
        } | null;
        if (created?.code && created.config) {
          const roomStub = env.CIRCLE_ROOM.get(env.CIRCLE_ROOM.idFromName(created.code));
          await roomStub.fetch(
            new Request('https://internal/init', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(created.config),
            }),
          );
        }
      }
      const headers = new Headers(res.headers);
      for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
      return new Response(res.body, { status: res.status, headers });
    }

    if (url.pathname === '/ws' || url.pathname === '/') {
      const code = (url.searchParams.get('code') ?? generateRoomCode()).toUpperCase();
      const roomId = env.CIRCLE_ROOM.idFromName(code);
      const stub = env.CIRCLE_ROOM.get(roomId);
      return stub.fetch(request);
    }

    return new Response('Not found', { status: 404, headers: CORS_HEADERS });
  },
};

export class LobbyDirectoryDO {
  private store = new LobbyDirectoryStore();
  private hydrated = false;

  constructor(private state?: DurableObjectState) {}

  private async ensureHydrated(): Promise<void> {
    if (this.hydrated) return;
    this.hydrated = true;
    const saved = await this.state?.storage?.get?.<DirectoryEntry[]>('rooms');
    if (saved) {
      this.store.hydrateEntries(saved);
    }
  }

  private async persist(): Promise<void> {
    this.store.pruneStale();
    await this.state?.storage?.put?.('rooms', this.store.exportEntries());
  }

  async fetch(request: Request): Promise<Response> {
    await this.ensureHydrated();
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/circles') {
      return Response.json({ circles: this.store.listPublic() });
    }
    if (request.method === 'POST' && url.pathname === '/sync') {
      const entry = (await request.json().catch(() => null)) as Parameters<
        LobbyDirectoryStore['upsert']
      >[0] | null;
      if (entry?.code) {
        this.store.upsert(entry);
        await this.persist();
      }
      return Response.json({ ok: true });
    }
    if (request.method === 'POST' && url.pathname === '/circles') {
      const raw = (await request.json().catch(() => ({}))) as { code?: unknown };
      const body = cleanConfig(raw).config;
      let code = typeof raw?.code === 'string' && /^[A-Z0-9]{4}$/i.test(raw.code) ? raw.code.toUpperCase() : generateRoomCode();
      // Never take over a table that already exists.
      while (this.store.getByCode(code)) code = generateRoomCode();
      const config: CircleConfig = {
        code,
        title: body.title?.trim() || 'Classroom Table',
        isPublic: body.isPublic ?? true,
        minPlayers: body.minPlayers ?? 2,
        maxPlayers: body.maxPlayers ?? 8,
        categories:
          body.categories && body.categories.length > 0
            ? body.categories
            : ['countries', 'korea', 'movies', 'sports'],
        mode: body.mode ?? 'sequence',
        baseTurnDurationMs: body.baseTurnDurationMs ?? 20_000,
        difficulty: body.difficulty,
        rounds: body.rounds,
      };
      this.store.upsert({
        code,
        title: config.title,
        isPublic: config.isPublic,
        categories: config.categories,
        mode: config.mode,
        playerCount: 1,
        maxPlayers: config.maxPlayers,
        status: 'waiting',
      });
      await this.persist();
      return Response.json({ code, config }, { status: 201 });
    }
    return new Response('Method not allowed', { status: 405 });
  }
}

const TURN_ALARM_LENIENCY_MS = 350;
/** Tells the old tab not to reconnect, or two tabs would take the seat from each other forever. */
const REPLACED_CLOSE_CODE = 4001;

export class CircleRoomDO {
  private engine: CircleRoomEngine | null = null;
  private sockets = new Map<WebSocket, string>();
  private lastReactionAt = new Map<WebSocket, number>();
  private lastTypingAt = new WeakMap<WebSocket, number>();
  private pendingConfig: CircleConfig | null = null;
  private botMove: (BotMove & { at: number }) | null = null;
  private configHydrated = false;

  constructor(
    private state: DurableObjectState,
    private env: Env,
  ) {
    if (
      typeof WebSocketRequestResponsePair !== 'undefined' &&
      typeof this.state?.setWebSocketAutoResponse === 'function'
    ) {
      this.state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    }
  }

  private async ensureStoredConfig(): Promise<void> {
    if (this.configHydrated) return;
    this.configHydrated = true;
    this.storedSeen = (await this.state.storage?.get?.<string[]>('asked')) ?? [];
    if (!this.pendingConfig) {
      const saved = await this.state.storage?.get?.<CircleConfig>('config');
      if (saved) this.pendingConfig = saved;
    }
  }

  private ensureEngine(code: string, config?: CircleConfig): CircleRoomEngine {
    if (!this.engine) {
      const ledger: DrawnOnceLedger = this.env.DEEPCUT_DB
        ? new D1DrawnOnceLedger(this.env.DEEPCUT_DB)
        : new InMemoryDrawnOnceLedger();
      const knowledgeTier: KnowledgeTierStore | undefined = this.env.DEEPCUT_DB
        ? new D1KnowledgeTierStore(this.env.DEEPCUT_DB)
        : undefined;
      const fallback = createWikipediaVerifier({ timeoutMs: 5500 });
      const validator = new AnswerValidator(ALL_QUESTION_PACKS, {
        ledger,
        knowledgeTier,
        fallback,
      });
      const effectiveConfig: CircleConfig = config ??
        this.pendingConfig ?? {
          code,
          title: code === 'S3O1' ? 'Seoul After Hours' : 'Classroom Table',
          isPublic: true,
          minPlayers: 2,
          maxPlayers: 10,
          categories:
            code === 'S3O1'
              ? ['korea', 'movies', 'music']
              : ['countries', 'korea', 'sports', 'movies'],
          mode: 'sequence',
          baseTurnDurationMs: 20_000,
        };
      this.engine = new CircleRoomEngine(effectiveConfig, validator, ALL_QUESTION_PACKS);
      this.engine.remember(this.storedSeen);
    }
    return this.engine;
  }

  private async syncLobby(): Promise<void> {
    if (!this.engine) return;
    const seen = this.engine.seenQuestionIds();
    if (seen.at(-1) !== this.savedSeen) {
      this.savedSeen = seen.at(-1);
      await this.state.storage?.put?.('asked', seen);
    }
    const snap = this.engine.getSnapshot();
    const lobbyStub = this.env.LOBBY_DIRECTORY.get(
      this.env.LOBBY_DIRECTORY.idFromName('global-lobby'),
    );
    await lobbyStub
      .fetch(
        new Request('https://internal/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: snap.config.code,
            title: snap.config.title,
            isPublic: snap.config.isPublic,
            categories: snap.config.categories,
            mode: snap.config.mode,
            playerCount: snap.seats.filter((s) => s.connected && !isBotId(s.playerId)).length,
            maxPlayers: snap.config.maxPlayers,
            status: snap.status === 'playing' ? 'playing' : 'waiting',
          }),
        }),
      )
      .catch(() => undefined);
  }

  private async scheduleTurnAlarm(): Promise<void> {
    if (!this.engine) return;
    const wake = this.engine.nextWakeAt();
    if (wake !== null) {
      // Never in the past, or a pending check would spin the alarm.
      await this.state.storage?.setAlarm?.(Math.max(wake, Date.now() + 250));
      return;
    }
    const snap = this.engine.getSnapshot();
    if (snap.status !== 'playing' || !snap.activePlayerId || snap.graceEndsAt === null) {
      this.botMove = null;
      await this.state.storage?.deleteAlarm?.();
      return;
    }
    if (this.botMove?.turnId !== snap.turnId) {
      const move = this.engine.planBotMove();
      this.botMove = move && { ...move, at: Date.now() + move.delayMs };
    }
    // One alarm per object: wake for the bot's answer if it has one, else for the deadline.
    const bot = this.botMove;
    await this.state.storage?.setAlarm?.(
      bot && (bot.fumble || bot.answer) ? bot.at : snap.graceEndsAt + TURN_ALARM_LENIENCY_MS,
    );
  }

  async alarm(): Promise<void> {
    if (!this.engine) return;
    const now = Date.now();
    if (this.engine.nextWakeAt() !== null) {
      await this.engine.tick(now);
      await this.rateIfFinished();
      this.broadcast({ type: 'room_state', snapshot: this.engine.getSnapshot() });
      await this.scheduleTurnAlarm();
      return;
    }
    const snap = this.engine.getSnapshot(now);
    if (snap.status !== 'playing' || !snap.activePlayerId || snap.graceEndsAt === null) return;
    const bot = this.botMove;
    const word = bot && (bot.fumble ?? bot.answer);
    if (bot && word && bot.turnId === snap.turnId && now >= bot.at - 50) {
      // Each word is tried once. After a slip the real answer follows; after that, the deadline.
      if (bot.fumble) {
        bot.fumble = null;
        bot.at = now + 2_000;
      } else {
        bot.answer = null;
      }
      await this.submitAndBroadcast(bot.playerId, word);
      await this.scheduleTurnAlarm();
      return;
    }
    // Guard against stale DO alarms firing before the current turn's authoritative grace deadline
    if (now < snap.graceEndsAt - 50) {
      await this.scheduleTurnAlarm();
      return;
    }
    const activeId = snap.activePlayerId;
    const res = this.engine.handleTimeout(activeId, now);
    if (res.deferred) {
      await this.state.storage?.setAlarm?.(now + 500);
      return;
    }
    await this.scheduleTurnAlarm();
    this.broadcast({
      type: 'turn_timeout',
      playerId: activeId,
      eliminated: res.eliminated,
      remainingLeaves: res.remainingLeaves,
    });
    await this.rateIfFinished();
    this.broadcast({ type: 'room_state', snapshot: this.engine.getSnapshot() });
    void this.syncLobby();
  }

  private async submitAndBroadcast(playerId: string, answer: string): Promise<void> {
    const engine = this.engine;
    if (!engine) return;
    const username = engine.getSnapshot().seats.find((s) => s.playerId === playerId)?.username;
    const result = await engine.submitAnswer(playerId, answer, engine.getRemainingTurnMs(Date.now()));
    if (result.stale) return;
    if (engine.getSnapshot().config.mode === 'same_prompt') {
      // The word stays private until the reveal: only its author hears the verdict.
      const own = JSON.stringify({
        type: 'answer_result',
        playerId,
        username,
        word: result.valid ? result.canonical : answer,
        valid: result.valid,
        retryAllowed: result.retryAllowed,
        reason: result.valid ? undefined : result.reason,
        suggestion: result.valid ? undefined : result.suggestion,
        tier: result.valid ? result.tier : undefined,
        points: result.valid ? result.points : undefined,
      });
      for (const [sock, pid] of this.sockets) if (pid === playerId) sock.send(own);
      await this.rateIfFinished();
      this.broadcast({ type: 'room_state', snapshot: engine.getSnapshot() });
      await this.scheduleTurnAlarm();
      void this.syncLobby();
      return;
    }
    if (result.valid) {
      await this.scheduleTurnAlarm();
    }
    this.broadcast({
      type: 'answer_result',
      playerId,
      username,
      word: result.valid ? result.canonical : answer,
      valid: result.valid,
      retryAllowed: result.retryAllowed,
      reason: result.valid ? undefined : result.reason,
      suggestion: result.valid ? undefined : result.suggestion,
      tier: result.valid ? result.tier : undefined,
      points: result.valid ? result.points : undefined,
      isBuzzerBeater: result.valid ? result.isBuzzerBeater : undefined,
      leavesInkMark: result.valid ? result.leavesInkMark : undefined,
      firstDrawnBy: result.valid ? result.firstDrawnBy : undefined,
    });
    await this.rateIfFinished();
    this.broadcast({ type: 'room_state', snapshot: engine.getSnapshot() });
    void this.syncLobby();
  }

  private ratedMatch = 0;
  /** Sockets that proved they own their playerId with a key; only they may touch chips. */
  private keyed = new WeakSet<WebSocket>();
  /** Bets on the current match, for the public pool. The database is the record. */
  private bets = new Map<string, { targetId: string; stake: number }>();
  private betsMatchId = '';
  private sentBettingOpen = false;
  /** Placing and settling run one at a time, so a bet can't slip in behind its own settlement. */
  private chipQueue: Promise<unknown> = Promise.resolve();

  private inChipOrder<T>(job: () => Promise<T>): Promise<T> {
    const run = this.chipQueue.then(job);
    this.chipQueue = run.catch(() => undefined);
    return run;
  }

  private sendTo(playerId: string, payload: unknown): void {
    for (const [sock, pid] of this.sockets) {
      if (pid === playerId && this.keyed.has(sock)) sock.send(JSON.stringify(payload));
    }
  }

  private betPool(): unknown {
    const byTarget: Record<string, number> = {};
    let pool = 0;
    if (this.engine?.matchId === this.betsMatchId) {
      for (const { targetId, stake } of this.bets.values()) {
        byTarget[targetId] = (byTarget[targetId] ?? 0) + stake;
        pool += stake;
      }
    }
    const bettors = this.engine?.matchId === this.betsMatchId ? this.bets.size : 0;
    return { type: 'bet_pool', open: this.engine?.bettingOpen() ?? false, pool, byTarget, bettors };
  }

  private async handleChips(server: WebSocket, msg: Extract<ClientMessage, { type: 'place_bet' | 'get_chips' }>) {
    const engine = this.engine;
    const playerId = this.sockets.get(server);
    const db = this.env.DEEPCUT_DB;
    if (!engine || !playerId) return;
    const reject = (reason: string) => server.send(JSON.stringify({ type: 'bet_rejected', reason }));
    if (!db || !this.keyed.has(server)) return reject('Betting isn’t available on this device.');

    await this.inChipOrder(async () => {
      const matchId = engine.matchId;
      await refundStale(db, { roomCode: engine.getSnapshot().config.code, keepMatchId: matchId });
      if (this.betsMatchId !== matchId) {
        this.betsMatchId = matchId;
        this.bets.clear();
      }
      if (msg.type === 'place_bet') {
        const targetId = String(msg.targetId);
        const refusal = engine.betRefusal(playerId, targetId);
        if (refusal) return reject(refusal);
        const placed = await placeBet(db, {
          matchId,
          roomCode: engine.getSnapshot().config.code,
          playerId,
          targetId,
          stake: msg.stake,
        });
        if (!placed.ok) return reject(placed.reason);
        this.bets.set(playerId, { targetId, stake: msg.stake });
      }
      const balance = await balanceOf(db, playerId);
      server.send(JSON.stringify({ type: 'chips', balance, bet: this.bets.get(playerId) ?? null }));
      if (msg.type === 'place_bet') this.broadcast(this.betPool());
    });
  }

  private async settleBets(winnerId: string | null, matchId: string): Promise<void> {
    const db = this.env.DEEPCUT_DB;
    if (!db) return;
    await this.inChipOrder(async () => {
      // Settling only touches open bets, so trying again can't pay twice.
      const results = await settleMatch(db, matchId, winnerId)
        .catch(() => settleMatch(db, matchId, winnerId))
        .catch(() => settleMatch(db, matchId, winnerId));
      for (const { playerId, ...result } of results) this.sendTo(playerId, { type: 'bet_settled', ...result });
    }).catch((error) => console.error('bets left open, stakes will be refunded', matchId, error));
  }
  private savedSeen: string | undefined;
  private storedSeen: string[] = [];

  private async rateIfFinished(): Promise<void> {
    const engine = this.engine;
    if (!engine || engine.matchNumber === this.ratedMatch) return;
    const snap = engine.getSnapshot();
    if (snap.status !== 'finished') return;
    this.ratedMatch = engine.matchNumber;
    // Nobody left to have played it out: the match was abandoned, so stakes go back.
    const abandoned = !snap.seats.some((s) => s.connected && !isBotId(s.playerId));
    await this.settleBets(abandoned ? null : (snap.winners?.survivorWinnerId ?? null), engine.matchId);
    const deltas = await rateMatch(this.env.DEEPCUT_DB, snap).catch(() => []);
    if (deltas.length > 0) this.broadcast({ type: 'rating_update', deltas });
  }

  private broadcast(payload: unknown): void {
    const raw = JSON.stringify(payload);
    for (const ws of this.sockets.keys()) {
      try {
        ws.send(raw);
      } catch {
        this.sockets.delete(ws);
      }
    }
    // Tell the room whenever betting opens or closes, wherever the change came from.
    const open = this.engine?.bettingOpen() ?? false;
    if (open !== this.sentBettingOpen) {
      this.sentBettingOpen = open;
      this.broadcast(this.betPool());
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/init') {
      const cfg = (await request.json().catch(() => null)) as CircleConfig | null;
      if (cfg && !this.engine) {
        this.pendingConfig = cfg;
        this.configHydrated = true;
        await this.state.storage?.put?.('config', cfg);
        this.ensureEngine(cfg.code, cfg);
      }
      return Response.json({ ok: true });
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }
    await this.ensureStoredConfig();
    const code = (url.searchParams.get('code') ?? 'K7M2').toUpperCase();
    const engine = this.ensureEngine(code);

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.accept();

    server.addEventListener('message', async (evt) => {
      if (evt.data === 'ping') {
        try {
          server.send('pong');
        } catch {
          // ignore
        }
        return;
      }
      try {
        const rawFrame = String(evt.data ?? '');
        if (rawFrame.length > 4096) {
          server.send(JSON.stringify({ type: 'error', message: 'Payload too large' }));
          return;
        }
        const msg = JSON.parse(rawFrame) as ClientMessage;
        if (msg.type === 'join') {
          const cleanId = String(msg.playerId ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 64);
          const cleanName = String(msg.username ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 20) || 'Player';
          if (cleanId.length < 3 || isBotId(cleanId)) {
            server.send(JSON.stringify({ type: 'error', message: 'Invalid player ID.' }));
            return;
          }
          if ((this.sockets.get(server) ?? cleanId) !== cleanId) {
            server.send(JSON.stringify({ type: 'error', message: 'One player per connection.' }));
            return;
          }
          // Ratings follow the playerId, which is public: only its owning device may sit as it.
          if (!(await mayWriteAs(this.env, cleanId, msg.writeKey))) {
            server.send(JSON.stringify({ type: 'error', message: 'This player belongs to another device.' }));
            return;
          }
          // A second socket for this player: with the device key it's a reconnect and takes over
          // (the old one may be dead); without a key it's refused.
          const hasKey = typeof msg.writeKey === 'string' && msg.writeKey.length >= 16;
          for (const [sock, pid] of this.sockets.entries()) {
            if (sock === server || pid !== cleanId) continue;
            if (!hasKey) {
              server.send(JSON.stringify({ type: 'error', message: 'Player is already connected in this Circle.' }));
              return;
            }
            this.sockets.delete(sock);
            sock.close(REPLACED_CLOSE_CODE, 'Opened somewhere else');
          }
          // A code nobody has opened is a typo until someone asks to create it.
          if (!this.pendingConfig && (msg.create !== true || msg.watch === true)) {
            server.send(JSON.stringify({ type: 'error', message: 'No room with that code.' }));
            return;
          }
          if (Array.isArray(msg.recent)) engine.remember(msg.recent.slice(-100).map(String));
          const joined = engine.join({
            playerId: cleanId,
            username: cleanName,
            mascot: msg.mascot,
            watch: msg.watch === true,
          });
          if (!joined.ok) {
            server.send(JSON.stringify({ type: 'error', message: joined.reason ?? 'Could not join.' }));
            return;
          }
          this.sockets.set(server, cleanId);
          if (!this.pendingConfig) {
            this.pendingConfig = engine.getSnapshot().config;
            await this.state.storage?.put?.('config', this.pendingConfig);
          }
          if (typeof msg.writeKey === 'string' && msg.writeKey.length >= 16) this.keyed.add(server);
          this.broadcast({ type: 'room_state', snapshot: engine.getSnapshot() });
          server.send(JSON.stringify(this.betPool()));
          await this.syncLobby();
        } else if (msg.type === 'start_game') {
          const playerId = this.sockets.get(server);
          if (playerId) {
            const res = engine.startMatch(playerId);
            if (!res.ok) {
              server.send(JSON.stringify({ type: 'error', message: res.reason }));
              return;
            }
            await this.scheduleTurnAlarm();
            this.broadcast({ type: 'room_state', snapshot: engine.getSnapshot() });
            void this.syncLobby();
          }
        } else if (msg.type === 'add_bot') {
          const playerId = this.sockets.get(server);
          if (playerId) {
            const res = engine.addBot(playerId, msg.level);
            if (!res.ok) {
              server.send(JSON.stringify({ type: 'error', message: res.reason }));
              return;
            }
            this.broadcast({ type: 'room_state', snapshot: engine.getSnapshot() });
            await this.syncLobby();
          }
        } else if (msg.type === 'predict' || msg.type === 'vote_category') {
          const playerId = this.sockets.get(server);
          if (playerId) {
            const res = msg.type === 'predict' ? engine.predict(playerId, msg.targetId) : engine.voteCategory(playerId, msg.category);
            if (res.ok) this.broadcast({ type: 'room_state', snapshot: engine.getSnapshot() });
          }
        } else if (msg.type === 'place_bet' || msg.type === 'get_chips') {
          await this.handleChips(server, msg);
        } else if (msg.type === 'sync_clock') {
          server.send(JSON.stringify({ type: 'room_state', snapshot: engine.getSnapshot() }));
        } else if (msg.type === 'typing') {
          const playerId = this.sockets.get(server);
          const now = Date.now();
          // Honest clients send at most one frame per 60 ms; clearing the box is never dropped.
          if (playerId && (!msg.text || now - (this.lastTypingAt.get(server) ?? 0) >= 50)) {
            this.lastTypingAt.set(server, now);
            const cleanText = String(msg.text ?? '').replace(/[\u0000-\u001f]/g, '').slice(0, 80);
            const out = engine.setLiveTyping(playerId, cleanText);
            if (out) this.broadcast(out);
          }
        } else if (msg.type === 'reaction') {
          const playerId = this.sockets.get(server);
          const now = Date.now();
          const lastAt = this.lastReactionAt.get(server) ?? 0;
          if (
            playerId &&
            now - lastAt >= 600 &&
            (msg.reactionId === 'clap' || msg.reactionId === 'spark' || msg.reactionId === 'respect')
          ) {
            this.lastReactionAt.set(server, now);
            const snap = engine.getSnapshot();
            const seat = snap.seats.find((s) => s.playerId === playerId);
            const spec = snap.spectators.find((s) => s.playerId === playerId);
            this.broadcast({
              type: 'reaction_burst',
              playerId,
              username: seat?.username ?? spec?.username ?? 'Player',
              reactionId: msg.reactionId,
            });
          }
        } else if (msg.type === 'submit_answer') {
          const playerId = this.sockets.get(server);
          if (playerId) {
            const cleanAnswer = String(msg.text ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80);
            if (!cleanAnswer) return;
            await this.submitAndBroadcast(playerId, cleanAnswer);
          }
        } else if (msg.type === 'kick_player') {
          const playerId = this.sockets.get(server);
          if (playerId) {
            const res = engine.kickPlayer(playerId, msg.targetPlayerId);
            if (res.ok) {
              for (const [sock, pid] of this.sockets.entries()) {
                if (pid === msg.targetPlayerId) {
                  try {
                    sock.send(JSON.stringify({ type: 'error', message: 'Removed from lobby by host.' }));
                    sock.close();
                  } catch {
                    // ignore
                  }
                  this.sockets.delete(sock);
                  this.lastReactionAt.delete(sock);
                }
              }
              this.broadcast({ type: 'room_state', snapshot: engine.getSnapshot() });
              await this.syncLobby();
            }
          }
        } else if (msg.type === 'update_config') {
          const playerId = this.sockets.get(server);
          if (playerId) {
            const res = engine.updateConfig(playerId, msg.config);
            if (res.ok) {
              const snap = engine.getSnapshot();
              await this.state.storage?.put?.('config', snap.config);
              this.broadcast({ type: 'room_state', snapshot: snap });
              await this.syncLobby();
            }
          }
        }
      } catch {
        server.send(JSON.stringify({ type: 'error', message: 'Malformed message' }));
      }
    });

    server.addEventListener('close', () => {
      const playerId = this.sockets.get(server);
      this.sockets.delete(server);
      this.lastReactionAt.delete(server);
      if (playerId) {
        const migration = engine.disconnect(playerId);
        if (migration) this.broadcast(migration);
        this.broadcast({ type: 'room_state', snapshot: engine.getSnapshot() });
        if (engine.nextWakeAt() !== null) void this.scheduleTurnAlarm();
        void this.rateIfFinished();
        void this.syncLobby();
      }
    });

    return new Response(null, { status: 101, webSocket: client });
  }
}

// Minimal Cloudflare Worker ambient type declarations for standalone tsc checks
declare global {
  interface DurableObjectNamespace {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(req: Request): Promise<Response> };
  }
  interface DurableObjectStorage {
    get?<T = unknown>(key: string): Promise<T | undefined>;
    put?<T = unknown>(key: string, value: T): Promise<void>;
    setAlarm(scheduledTime: number | Date): Promise<void>;
    deleteAlarm(): Promise<void>;
  }
  class WebSocketRequestResponsePair {
    constructor(request: string, response: string);
  }
  interface DurableObjectState {
    id: unknown;
    storage?: DurableObjectStorage;
    setWebSocketAutoResponse?(pair: WebSocketRequestResponsePair): void;
  }
  interface D1PreparedStatement {
    bind(...values: unknown[]): D1PreparedStatement;
    first<T = unknown>(): Promise<T | null>;
    all?<T = unknown>(): Promise<{ results?: T[] }>;
    run(): Promise<unknown>;
  }
  interface D1Database {
    batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
    prepare(query: string): D1PreparedStatement;
  }
  class WebSocketPair {
    0: WebSocket;
    1: WebSocket;
  }
  interface ResponseInit {
    webSocket?: WebSocket;
  }
  interface WebSocket {
    accept(): void;
  }
}
