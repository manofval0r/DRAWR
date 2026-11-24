import { describe, expect, it } from 'vitest';
import { CircleRoomEngine } from '../circle-room';
import { LobbyDirectoryStore, generateRoomCode } from '../lobby-directory';
import { ALL_QUESTION_PACKS } from '../packs';
import { AnswerValidator } from '../validator';

describe('LobbyDirectoryStore', () => {
  it('generates 4-character unambiguous room codes without 0, O, 1, or I', () => {
    for (let i = 0; i < 30; i++) {
      const code = generateRoomCode();
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
    }
  });

  it('lists only public circles and prunes empty rooms', () => {
    const dir = new LobbyDirectoryStore();
    dir.upsert({
      code: 'K7M2',
      title: 'Late Night Geo',
      isPublic: true,
      categories: ['countries'],
      mode: 'sequence',
      playerCount: 3,
      maxPlayers: 8,
      status: 'waiting',
    });
    dir.upsert({
      code: 'P9X4',
      title: 'Private Friends',
      isPublic: false,
      categories: ['movies'],
      mode: 'random',
      playerCount: 2,
      maxPlayers: 4,
      status: 'waiting',
    });

    expect(dir.listPublic()).toHaveLength(1);
    expect(dir.listPublic()[0]?.code).toBe('K7M2');
    expect(dir.getByCode('P9X4')?.title).toBe('Private Friends');

    dir.upsert({
      code: 'K7M2',
      title: 'Late Night Geo',
      isPublic: true,
      categories: ['countries'],
      mode: 'sequence',
      playerCount: 0,
      maxPlayers: 8,
      status: 'waiting',
    });
    expect(dir.listPublic()).toHaveLength(0);
  });
});

describe('CircleRoomEngine authoritative multiplayer loop', () => {
  function createRoom() {
    const validator = new AnswerValidator(ALL_QUESTION_PACKS);
    return new CircleRoomEngine(
      {
        code: 'K7M2',
        title: 'Test Desk',
        isPublic: true,
        minPlayers: 2,
        maxPlayers: 6,
        categories: ['countries'],
        mode: 'sequence',
        baseTurnDurationMs: 10_000,
      },
      validator,
      ALL_QUESTION_PACKS,
    );
  }

  it('assigns host to creator and migrates host FIFO when creator leaves', () => {
    const room = createRoom();
    room.join({ playerId: 'p1', username: 'Tomi', mascot: 'plane' }, 100);
    room.join({ playerId: 'p2', username: 'Aisha', mascot: 'owl' }, 200);
    room.join({ playerId: 'p3', username: 'Kofi', mascot: 'eraser' }, 300);

    expect(room.getSnapshot().hostId).toBe('p1');

    const migration = room.disconnect('p1');
    expect(migration?.type).toBe('host_migrated');
    expect(room.getSnapshot().hostId).toBe('p2');
  });

  it('starts a match, streams live keystrokes for active player only, and scores valid answers', async () => {
    const room = createRoom();
    room.join({ playerId: 'p1', username: 'Tomi', mascot: 'plane' }, 100);
    room.join({ playerId: 'p2', username: 'Aisha', mascot: 'owl' }, 200);

    const started = room.startMatch('p1', 42);
    expect(started.ok).toBe(true);

    const snap = room.getSnapshot();
    expect(snap.status).toBe('playing');
    expect(snap.currentQuestion).not.toBeNull();
    const activeId = snap.activePlayerId!;
    const inactiveId = activeId === 'p1' ? 'p2' : 'p1';

    // Only active player can broadcast live typing
    expect(room.setLiveTyping(inactiveId, 'China')).toBeNull();
    const typingEvent = room.setLiveTyping(activeId, 'Ando');
    expect(typingEvent).toEqual({ type: 'typing_update', playerId: activeId, text: 'Ando' });

    // Force known question so test answer is deterministic
    room.forceQuestionForTest('countries-ending-a');
    const res = await room.submitAnswer(activeId, 'Andorra', 1200);
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.tier).toBe('drawn_once');
      expect(res.points).toBe(30);
    }

    const after = room.getSnapshot();
    expect(after.activePlayerId).toBe(inactiveId);
    const activeSeat = after.seats.find((s) => s.playerId === activeId)!;
    expect(activeSeat.points).toBe(30);
    expect(activeSeat.lastWord).toBe('Andorra');
    expect(activeSeat.liveTyping).toBe('');
  });

  it('removes a clover leaf on timeout, eliminates at 0 leaves, and crowns dual winners', async () => {
    const room = createRoom();
    room.join({ playerId: 'p1', username: 'Tomi', mascot: 'plane' }, 100);
    room.join({ playerId: 'p2', username: 'Aisha', mascot: 'owl' }, 200);
    room.startMatch('p1', 10);
    room.forceQuestionForTest('countries-ending-a');

    // Active player scores a Drawn Once (30 pts), then loses all 3 leaves via timeouts
    const firstPlayer = room.getSnapshot().activePlayerId!;
    const secondPlayer = firstPlayer === 'p1' ? 'p2' : 'p1';

    await room.submitAnswer(firstPlayer, 'Andorra', 4000);
    await room.submitAnswer(secondPlayer, 'China', 5000);

    // 3 timeouts for firstPlayer -> eliminated, match ends with dual winners!
    room.handleTimeout(firstPlayer);
    await room.submitAnswer(secondPlayer, 'India', 5000);
    room.handleTimeout(firstPlayer);
    await room.submitAnswer(secondPlayer, 'Canada', 5000);
    const finalEvent = room.handleTimeout(firstPlayer);

    expect(finalEvent.eliminated).toBe(true);
    const endSnap = room.getSnapshot();
    expect(endSnap.status).toBe('finished');
    expect(endSnap.winners?.survivorWinnerId).toBe(secondPlayer);
    expect(endSnap.winners?.rarityWinnerId).toBe(firstPlayer);
  });

  it('requires host with >1 player to start, and routes mid-game newcomers to spectators', () => {
    const room = createRoom();
    room.join({ playerId: 'p1', username: 'Tomi', mascot: 'plane' }, 100);

    // Cannot start solo
    expect(room.startMatch('p1').ok).toBe(false);

    room.join({ playerId: 'p2', username: 'Aisha', mascot: 'owl' }, 200);
    // Non-host cannot start
    expect(room.startMatch('p2').ok).toBe(false);
    // Host starts with 2 players
    expect(room.startMatch('p1').ok).toBe(true);

    // Late joiner becomes a spectator, not an active seat
    const lateJoin = room.join({ playerId: 'p3', username: 'LateSam', mascot: 'mug' }, 300);
    expect(lateJoin.ok).toBe(true);
    expect(lateJoin.role).toBe('spectator');
    expect(room.getSnapshot().seats).toHaveLength(2);
    expect(room.getSnapshot().spectators).toHaveLength(1);
    expect(room.getSnapshot().spectators[0]?.username).toBe('LateSam');
  });

  it('rejects wrong or duplicate answers without ending the turn so the player can retry until timeout', async () => {
    const room = createRoom();
    room.join({ playerId: 'p1', username: 'Tomi', mascot: 'plane' }, 100);
    room.join({ playerId: 'p2', username: 'Aisha', mascot: 'owl' }, 200);
    room.startMatch('p1', 15);
    room.forceQuestionForTest('countries-ending-a');

    const activeId = room.getSnapshot().activePlayerId!;
    const bad = await room.submitAnswer(activeId, 'Atlantis', 9000);
    expect(bad.valid).toBe(false);
    expect(bad.retryAllowed).toBe(true);

    // Same player keeps their turn AND keeps all 3 leaves!
    const snap = room.getSnapshot();
    expect(snap.activePlayerId).toBe(activeId);
    expect(snap.seats.find((s) => s.playerId === activeId)?.leaves).toBe(3);

    // Next attempt succeeds cleanly and advances the turn
    const good = await room.submitAnswer(activeId, 'Ghana', 7000);
    expect(good.valid).toBe(true);
    expect(room.getSnapshot().activePlayerId).not.toBe(activeId);
  });

  it('tracks authoritative turn timestamps (turnId, turnEndsAt, graceEndsAt) without resetting on wrong answers', async () => {
    const room = createRoom();
    room.join({ playerId: 'p1', username: 'Tomi', mascot: 'plane' }, 100);
    room.join({ playerId: 'p2', username: 'Aisha', mascot: 'owl' }, 200);
    room.startMatch('p1', 15, 10_000);
    room.forceQuestionForTest('countries-ending-a', 10_000);

    const startSnap = room.getSnapshot(10_000);
    expect(startSnap.turnId).toBe(1);
    expect(startSnap.turnStartedAt).toBe(10_000);
    expect(startSnap.turnEndsAt).toBe(10_000 + startSnap.turnDurationMs);
    expect(startSnap.graceEndsAt).toBe(startSnap.turnEndsAt! + startSnap.graceDurationMs);
    expect(startSnap.serverNow).toBe(10_000);

    const activeId = startSnap.activePlayerId!;
    const bad = await room.submitAnswer(activeId, 'NotARealPlaceXYZ', 6000, 12_500);
    expect(bad.valid).toBe(false);

    // Invalid attempt or join/disconnect must NOT extend or reset turn timestamps
    const afterBadSnap = room.getSnapshot(12_500);
    expect(afterBadSnap.turnId).toBe(1);
    expect(afterBadSnap.turnStartedAt).toBe(10_000);
    expect(afterBadSnap.turnEndsAt).toBe(startSnap.turnEndsAt);
    expect(afterBadSnap.graceEndsAt).toBe(startSnap.graceEndsAt);
    expect(afterBadSnap.serverNow).toBe(12_500);

    // Valid answer advances turnId cleanly and mints fresh server deadlines
    const good = await room.submitAnswer(activeId, 'Ghana', 6000, 13_000);
    expect(good.valid).toBe(true);
    const nextSnap = room.getSnapshot(13_000);
    expect(nextSnap.turnId).toBe(2);
    expect(nextSnap.turnStartedAt).toBe(13_000);
    expect(nextSnap.turnEndsAt).toBe(13_000 + nextSnap.turnDurationMs);
  });

  it('requires at least 5 answers per question, scales upward for 3 players, and extends large pools until players struggle', async () => {
    const room = createRoom();
    room.join({ playerId: 'p1', username: 'Tomi', mascot: 'plane' }, 100);
    room.join({ playerId: 'p2', username: 'Aisha', mascot: 'owl' }, 200);
    room.join({ playerId: 'p3', username: 'Kofi', mascot: 'eraser' }, 300);
    room.startMatch('p1', 21, 50_000);

    // countries-ending-a has poolSize: 'open' and estimatedAnswerCount: 72
    room.forceQuestionForTest('countries-ending-a', 50_000);
    const initialSnap = room.getSnapshot(50_000);
    const initialMax = initialSnap.currentQuestion!.maxAnswers;
    expect(initialMax).toBeGreaterThanOrEqual(8);

    const countryList = [
      'China', 'India', 'Canada', 'Australia', 'Russia', 'Nigeria', 'Argentina', 'South Africa',
      'South Korea', 'North Korea', 'Indonesia', 'Ghana', 'Kenya', 'Colombia', 'Jamaica',
      'Malaysia', 'Cuba', 'Ethiopia',
    ];
    let now = 51_000;
    let idx = 0;
    // Play cleanly past initialMax without misses/slow answers -> question MUST extend cleanly!
    while (idx < initialMax) {
      const snap = room.getSnapshot(now);
      const pid = snap.activePlayerId!;
      const res = await room.submitAnswer(pid, countryList[idx]!, snap.turnDurationMs, now);
      expect(res.valid).toBe(true);
      idx += 1;
      now += 1_500;
    }

    const extendedSnap = room.getSnapshot(now);
    expect(extendedSnap.currentQuestion!.id).toBe('countries-ending-a');
    expect(extendedSnap.currentQuestion!.maxAnswers).toBeGreaterThan(initialMax);
    expect(extendedSnap.currentQuestion!.extensionsUsed).toBeGreaterThanOrEqual(1);

    // Now simulate participants struggling via repeated invalid submissions + completing up to current maxAnswers
    for (let m = 0; m < 4; m++) {
      const activeId = room.getSnapshot(now).activePlayerId!;
      await room.submitAnswer(activeId, `NonsensePlace${m}`, 10_000, now);
    }

    let finalExpired = false;
    while (!finalExpired && idx < countryList.length) {
      const snap = room.getSnapshot(now);
      if (snap.currentQuestion!.id !== 'countries-ending-a') {
        finalExpired = true;
        break;
      }
      const res = await room.submitAnswer(snap.activePlayerId!, countryList[idx]!, snap.turnDurationMs, now);
      idx += 1;
      now += 1_500;
      if (res.questionExpired) {
        finalExpired = true;
        break;
      }
    }
    expect(finalExpired).toBe(true);
  });
});
