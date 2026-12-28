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

Assumption to confirm with the owner: "the person that wins gets the pool" means the backers who picked the winner, not the winning player.

## Not in this version

Real money. It would make this gambling: licences, age checks, payment and app-store rules, and children could be playing. That needs the owner's decision and legal advice before any code.
