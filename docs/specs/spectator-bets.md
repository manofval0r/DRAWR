# Spectator bets (points only)

Owner's idea: a player who is out and spectating bets points on who will win. The pool is paid out, and the house takes a commission.

## First version

- Bets use a separate **chips** balance. Never rating (Ola) or match score.
- Chips are free: a starting grant and a small daily top-up. They cannot be bought, sold, transferred or cashed out.
- Who can bet: players who are out, and spectators. Never anyone still playing.
- One bet per person per match, on one living player, placed while at least two players are alive. It closes when two remain and a turn has started. It cannot be changed.
- Parimutuel: the winners' backers split the whole pool in proportion to their stakes, after the house takes 5%. Rounding goes to the house.
- "Winner" is the Survivor. Nobody backed them, or the match is abandoned: every stake is refunded.
- The server holds balances and settles. The client never reports an amount it won. Settlement runs once per match.
- Chip identity reuses `player_keys`.

Owner confirmed: the pool is split among the people who backed the winner.

## Not in this version

Real money. It would make this gambling: licences, age checks, payment and app-store rules, and children could be playing. That needs the owner's decision and legal advice before any code.

## Protocol (room WebSocket)

Join with `writeKey` (the app already does); without a key a device cannot bet.

| Direction | Message | Notes |
|---|---|---|
| to server | `{type:'get_chips'}` | Answered with `chips`. The first request grants 1000; each new UTC day adds 100 |
| to server | `{type:'place_bet', targetId, stake}` | Whole number from 1 to the balance. Answered with `chips` or `bet_rejected` |
| to you | `{type:'chips', balance, bet:{targetId,stake}|null}` | |
| to you | `{type:'bet_rejected', reason}` | Show `reason` as is |
| to room | `{type:'bet_pool', open, pool, byTarget, bettors}` | After joining, each turn change and each bet. Show the bet button only when `open` and you are out or spectating |
| to you | `{type:'bet_settled', outcome, payout, balance}` | `won`, `lost` or `refunded`, sent before the final `room_state` |

`open` is true in turn modes while three or more players are alive. Same Prompt has no betting, because nobody is knocked out.
Refunds: nobody backed the winner, no human is still connected at the end, or the room restarted mid-match (refunded the next time the room or your chips are touched, at the latest after 6 hours).
Local testing needs `wrangler dev` with the local D1 database; `pnpm dev` (the plain Node server) rejects bets.

Joining with `watch: true` makes you a spectator from the lobby on; you are never given a seat until you join again without it. Older servers ignore it and seat you, so deploy the server before the app.
