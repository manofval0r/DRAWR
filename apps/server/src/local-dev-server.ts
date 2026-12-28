import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  DEFAULT_STARTING_VP,
  VP_FLOOR,
  type CircleConfig,
  type ClientMessage,
  type DailyLeaderboardEntry,
  type GlobalOlaEntry,
} from '@deepcut/shared';
import { CircleRoomEngine } from './circle-room';
import { LobbyDirectoryStore, generateRoomCode } from './lobby-directory';
import { ALL_QUESTION_PACKS } from './packs';
import { createWikipediaVerifier } from './wikipedia-verifier';
import { AnswerValidator, InMemoryDrawnOnceLedger } from './validator';

const PORT = Number(process.env.PORT ?? 8787);

const ledger = new InMemoryDrawnOnceLedger();
const fallback = createWikipediaVerifier({ timeoutMs: 5500 });
const validator = new AnswerValidator(ALL_QUESTION_PACKS, { ledger, fallback });
const directory = new LobbyDirectoryStore();

interface LiveRoom {
  engine: CircleRoomEngine;
  sockets: Map<string, WebSocket>;
  turnTimer?: ReturnType<typeof setTimeout>;
  turnStartedAt: number;
}

const rooms = new Map<string, LiveRoom>();
const dailyBoard = new Map<string, Map<string, DailyLeaderboardEntry>>();
const olaBoard = new Map<string, GlobalOlaEntry>();

function sortDailyEntries(entries: DailyLeaderboardEntry[]): DailyLeaderboardEntry[] {
  return [...entries].sort(
    (a, b) => b.score - a.score || b.leavesLeft - a.leavesLeft || a.submittedAt - b.submittedAt,
  );
}

function createLiveRoom(config: Partial<CircleConfig>): LiveRoom {
  let code = (config.code ?? generateRoomCode()).toUpperCase();
  while (rooms.has(code)) {
    code = generateRoomCode();
  }
  const fullConfig: CircleConfig = {
    code,
    title: config.title?.trim() || 'Classroom Table',
    isPublic: config.isPublic ?? true,
    minPlayers: config.minPlayers ?? 2,
    maxPlayers: config.maxPlayers ?? 8,
    categories:
      config.categories && config.categories.length > 0
        ? config.categories
        : ['countries', 'sports', 'movies', 'superheroes'],
    mode: config.mode ?? 'sequence',
    baseTurnDurationMs: config.baseTurnDurationMs ?? 12_000,
  };

  const engine = new CircleRoomEngine(fullConfig, validator, ALL_QUESTION_PACKS);
  const live: LiveRoom = { engine, sockets: new Map(), turnStartedAt: Date.now() };
  rooms.set(code, live);
  syncDirectory(live, true);
  return live;
}

function syncDirectory(live: LiveRoom, keepIfWaiting = false) {
  const snap = live.engine.getSnapshot();
  const connected = snap.seats.filter((s) => s.connected).length;
  directory.upsert({
    code: snap.config.code,
    title: snap.config.title,
    isPublic: snap.config.isPublic,
    categories: snap.config.categories,
    mode: snap.config.mode,
    playerCount: keepIfWaiting && snap.status === 'waiting' ? Math.max(1, connected) : connected,
    maxPlayers: snap.config.maxPlayers,
    status: snap.status === 'playing' ? 'playing' : 'waiting',
  });
}

function broadcast(live: LiveRoom, payload: unknown) {
  const raw = JSON.stringify(payload);
  for (const ws of live.sockets.values()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

function scheduleTurnTimer(live: LiveRoom) {
  if (live.turnTimer) clearTimeout(live.turnTimer);
  const wake = live.engine.nextWakeAt();
  if (wake !== null) {
    live.turnTimer = setTimeout(async () => {
      await live.engine.tick();
      broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
      scheduleTurnTimer(live);
    }, Math.max(250, wake - Date.now()));
    return;
  }
  const snap = live.engine.getSnapshot();
  if (snap.status !== 'playing' || !snap.activePlayerId) return;

  const activeId = snap.activePlayerId;
  live.turnStartedAt = Date.now();
  const expire = () => {
    const res = live.engine.handleTimeout(activeId);
    if (res.deferred) {
      live.turnTimer = setTimeout(expire, 500);
      return;
    }
    broadcast(live, {
      type: 'turn_timeout',
      playerId: activeId,
      eliminated: res.eliminated,
      remainingLeaves: res.remainingLeaves,
    });
    broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
    syncDirectory(live);
    scheduleTurnTimer(live);
  };
  live.turnTimer = setTimeout(expire, snap.turnDurationMs + snap.graceDurationMs);

  const move = live.engine.planBotMove();
  if (!move) return;
  const words = [move.fumble, move.answer].filter((w): w is string => Boolean(w));
  const play = async () => {
    const word = words.shift();
    if (!word || live.engine.getSnapshot().turnId !== move.turnId) return;
    const result = await live.engine.submitAnswer(move.playerId, word, live.engine.getRemainingTurnMs());
    if (!result.valid) {
      setTimeout(play, 2_000);
      return;
    }
    broadcast(live, {
      type: 'answer_result',
      playerId: move.playerId,
      username: live.engine.getSnapshot().seats.find((s) => s.playerId === move.playerId)?.username,
      word: result.canonical,
      valid: true,
      tier: result.tier,
      points: result.points,
      firstDrawnBy: result.firstDrawnBy,
    });
    broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
    scheduleTurnTimer(live);
  };
  if (words.length > 0) setTimeout(play, move.delayMs);
}

// No fake pre-seeded ghost tables: Open Tables lists only live hosted Circles.

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  if (req.method === 'GET' && req.url === '/circles') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ circles: directory.listPublic() }));
    return;
  }

  if (req.method === 'POST' && req.url === '/circles') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const parsed = body ? (JSON.parse(body) as Partial<CircleConfig>) : {};
        const created = createLiveRoom(parsed);
        const snap = created.engine.getSnapshot();
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: snap.config.code, config: snap.config }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
      }
    });
    return;
  }

  const parsedUrl = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  if (req.method === 'POST' && parsedUrl.pathname === '/validate') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body) as {
          questionId?: string;
          text?: string;
          usedKeys?: string[];
          playerName?: string;
          remainingMs?: number;
        };
        if (!payload.questionId || !payload.text) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ valid: false, reason: 'invalid' }));
          return;
        }
        const result = await validator.validate({
          questionId: payload.questionId,
          rawInput: payload.text,
          usedCanonicalKeys: new Set(Array.isArray(payload.usedKeys) ? payload.usedKeys : []),
          playerName: payload.playerName || 'Player',
          remainingMs: Number(payload.remainingMs ?? 12_000),
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ valid: false, reason: 'invalid' }));
      }
    });
    return;
  }

  if (req.method === 'GET' && parsedUrl.pathname === '/ola-leaderboard') {
    const entries = Array.from(olaBoard.values())
      .sort((a, b) => b.ola - a.ola || b.doubleCrowns - a.doubleCrowns)
      .slice(0, 50);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ entries }));
    return;
  }

  if (req.method === 'POST' && parsedUrl.pathname === '/ola-leaderboard') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const p = JSON.parse(body) as Partial<GlobalOlaEntry>;
        if (!p.playerId) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'playerId required' }));
          return;
        }
        const rating = Math.max(
          VP_FLOOR,
          Math.floor(Number(p.vp ?? p.ola ?? DEFAULT_STARTING_VP)),
        );
        olaBoard.set(p.playerId, {
          playerId: String(p.playerId),
          username: String(p.username || 'DeskPlayer').slice(0, 20),
          vp: rating,
          ola: rating,
          matchesPlayed: Math.max(0, Math.floor(Number(p.matchesPlayed ?? 1))),
          doubleCrowns: Math.max(0, Math.floor(Number(p.doubleCrowns ?? 0))),
          drawnOnceTotal: Math.max(0, Math.floor(Number(p.drawnOnceTotal ?? 0))),
          updatedAt: Date.now(),
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
      }
    });
    return;
  }

  if (req.method === 'GET' && parsedUrl.pathname === '/daily-leaderboard') {
    const dateKey = parsedUrl.searchParams.get('date') || new Date().toISOString().slice(0, 10);
    const map = dailyBoard.get(dateKey);
    const entries = map ? sortDailyEntries(Array.from(map.values())).slice(0, 50) : [];
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ dateKey, entries }));
    return;
  }

  if (req.method === 'POST' && parsedUrl.pathname === '/daily-leaderboard') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body) as Partial<DailyLeaderboardEntry>;
        const dateKey = (payload.dateKey || new Date().toISOString().slice(0, 10)).slice(0, 10);
        const playerId = String(payload.playerId || '').trim();
        const username = String(payload.username || 'DeskPlayer').trim().slice(0, 20);
        const score = Math.max(0, Math.floor(Number(payload.score ?? 0)));
        if (!playerId) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'playerId required' }));
          return;
        }
        const rating = Math.max(
          VP_FLOOR,
          Math.floor(Number(payload.vp ?? payload.ola ?? DEFAULT_STARTING_VP)),
        );
        const entry: DailyLeaderboardEntry = {
          dateKey,
          playerId,
          username,
          vp: rating,
          ola: rating,
          score,
          leavesLeft: Math.max(0, Math.min(4, Math.floor(Number(payload.leavesLeft ?? 0)))),
          drawnOnceCount: Math.max(0, Math.floor(Number(payload.drawnOnceCount ?? 0))),
          phantomCount: Math.max(0, Math.floor(Number(payload.phantomCount ?? 0))),
          submittedAt: Date.now(),
        };
        let map = dailyBoard.get(dateKey);
        if (!map) {
          map = new Map();
          dailyBoard.set(dateKey, map);
        }
        const prev = map.get(playerId);
        if (!prev || entry.score > prev.score || (entry.score === prev.score && entry.leavesLeft > prev.leavesLeft)) {
          map.set(playerId, entry);
        }
        const entries = sortDailyEntries(Array.from(map.values())).slice(0, 50);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, dateKey, entries }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const code = (url.searchParams.get('code') ?? '').toUpperCase();
  let live = rooms.get(code);
  if (!live) {
    live = createLiveRoom({ code: code || undefined });
  }

  let currentPlayerId: string | null = null;

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as ClientMessage;

      if (msg.type === 'join') {
        currentPlayerId = msg.playerId;
        const joined = live.engine.join({
          playerId: msg.playerId,
          username: msg.username,
          mascot: msg.mascot,
          watch: msg.watch === true,
        });
        if (!joined.ok) {
          ws.send(JSON.stringify({ type: 'error', message: joined.reason ?? 'Could not join.' }));
          return;
        }
        live.sockets.set(msg.playerId, ws);
        syncDirectory(live);
        broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
      } else if (msg.type === 'start_game' && currentPlayerId) {
        const started = live.engine.startMatch(currentPlayerId);
        if (!started.ok) {
          ws.send(JSON.stringify({ type: 'error', message: started.reason ?? 'Cannot start.' }));
          return;
        }
        syncDirectory(live);
        broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
        scheduleTurnTimer(live);
      } else if (msg.type === 'add_bot' && currentPlayerId) {
        if (live.engine.addBot(currentPlayerId, msg.level).ok) {
          syncDirectory(live);
          broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
        }
      } else if ((msg.type === 'predict' || msg.type === 'vote_category') && currentPlayerId) {
        const res = msg.type === 'predict' ? live.engine.predict(currentPlayerId, msg.targetId) : live.engine.voteCategory(currentPlayerId, msg.category);
        if (res.ok) broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
      } else if (msg.type === 'place_bet' || msg.type === 'get_chips') {
        ws.send(JSON.stringify({ type: 'bet_rejected', reason: 'Betting needs the database; use wrangler dev.' }));
      } else if (msg.type === 'typing' && currentPlayerId) {
        const evt = live.engine.setLiveTyping(currentPlayerId, msg.text);
        if (evt) broadcast(live, evt);
      } else if (msg.type === 'reaction' && currentPlayerId) {
        if (msg.reactionId === 'clap' || msg.reactionId === 'spark' || msg.reactionId === 'respect') {
          const snap = live.engine.getSnapshot();
          const seat = snap.seats.find((s) => s.playerId === currentPlayerId);
          const spec = snap.spectators.find((s) => s.playerId === currentPlayerId);
          broadcast(live, {
            type: 'reaction_burst',
            playerId: currentPlayerId,
            username: seat?.username ?? spec?.username ?? 'Player',
            reactionId: msg.reactionId,
          });
        }
      } else if (msg.type === 'submit_answer' && currentPlayerId) {
        const snap = live.engine.getSnapshot();
        const elapsed = Date.now() - live.turnStartedAt;
        const remainingMs = Math.max(0, snap.turnDurationMs - elapsed);
        const username = snap.seats.find((s) => s.playerId === currentPlayerId)?.username;
        const result = await live.engine.submitAnswer(currentPlayerId, msg.text, remainingMs);
        if (result.stale) return;
        if (live.engine.getSnapshot().config.mode === 'same_prompt') {
          ws.send(JSON.stringify({ type: 'answer_result', playerId: currentPlayerId, username, ...result, word: result.valid ? result.canonical : msg.text }));
          broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
          scheduleTurnTimer(live);
          return;
        }
        broadcast(live, {
          type: 'answer_result',
          playerId: currentPlayerId,
          username,
          word: result.valid ? result.canonical : msg.text,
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
        broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
        syncDirectory(live);
        if (result.valid) {
          scheduleTurnTimer(live);
        }
      } else if (msg.type === 'kick_player' && currentPlayerId) {
        const res = live.engine.kickPlayer(currentPlayerId, msg.targetPlayerId);
        if (res.ok) {
          const targetSock = live.sockets.get(msg.targetPlayerId);
          targetSock?.send(JSON.stringify({ type: 'error', message: 'Removed from lobby by host.' }));
          targetSock?.close();
          live.sockets.delete(msg.targetPlayerId);
          syncDirectory(live);
          broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
        }
      } else if (msg.type === 'update_config' && currentPlayerId) {
        const res = live.engine.updateConfig(currentPlayerId, msg.config);
        if (res.ok) {
          syncDirectory(live);
          broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
        }
      }
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Malformed message' }));
    }
  });

  ws.on('close', () => {
    if (!currentPlayerId) return;
    live.sockets.delete(currentPlayerId);
    const migration = live.engine.disconnect(currentPlayerId);
    if (migration) broadcast(live, migration);
    syncDirectory(live);
    broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Deepcut local multiplayer server running on http://0.0.0.0:${PORT}`);
});
