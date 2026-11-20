import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import type { CircleConfig, ClientMessage } from '@drawr/shared';
import { CircleRoomEngine } from './circle-room';
import { LobbyDirectoryStore, generateRoomCode } from './lobby-directory';
import { ALL_QUESTION_PACKS } from './packs';
import { createFastLlmFallback } from './llm-fallback';
import { AnswerValidator, InMemoryDrawnOnceLedger } from './validator';

const PORT = Number(process.env.PORT ?? 8787);

const ledger = new InMemoryDrawnOnceLedger();
const fallback = createFastLlmFallback({
  groqApiKey: process.env.GROQ_API_KEY,
  geminiApiKey: process.env.GEMINI_API_KEY,
});
const validator = new AnswerValidator(ALL_QUESTION_PACKS, { ledger, fallback });
const directory = new LobbyDirectoryStore();

interface LiveRoom {
  engine: CircleRoomEngine;
  sockets: Map<string, WebSocket>;
  turnTimer?: ReturnType<typeof setTimeout>;
  turnStartedAt: number;
}

const rooms = new Map<string, LiveRoom>();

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
  const snap = live.engine.getSnapshot();
  if (snap.status !== 'playing' || !snap.activePlayerId) return;

  const activeId = snap.activePlayerId;
  live.turnStartedAt = Date.now();
  live.turnTimer = setTimeout(() => {
    const res = live.engine.handleTimeout(activeId);
    broadcast(live, {
      type: 'turn_timeout',
      playerId: activeId,
      eliminated: res.eliminated,
      remainingLeaves: res.remainingLeaves,
    });
    broadcast(live, { type: 'room_state', snapshot: live.engine.getSnapshot() });
    syncDirectory(live);
    scheduleTurnTimer(live);
  }, snap.turnDurationMs + snap.graceDurationMs);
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
        const result = await live.engine.submitAnswer(currentPlayerId, msg.text, remainingMs);
        broadcast(live, {
          type: 'answer_result',
          playerId: currentPlayerId,
          word: result.valid ? result.canonical : msg.text,
          valid: result.valid,
          retryAllowed: result.retryAllowed,
          reason: result.valid ? undefined : result.reason,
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
  console.log(`Drawr local multiplayer server running on http://0.0.0.0:${PORT}`);
});
