# Call the winner

Players who are out, and spectators, can say who they think will win. It is a friendly guess: nothing is staked, won or lost, and there are no chips or balances. (This replaced chip betting on 2026-12-29 at the owner's request.)

- Open in turn modes while three or more players have leaves. You may change your call until then. Same Prompt has no calls.
- Message: `{type:'call_winner', targetId}`. Room state carries `calls: {callerId: targetId}`.
- "Winner" is the one the results screen names (most points), so there is only one winner.
- The D1 tables from `0008_chips.sql` are left in place, unused.
