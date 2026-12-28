import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

/** D1's surface over real SQLite, so constraints and transactions behave as they will live. */
export function fakeD1(...migrations: string[]) {
  const sql = new DatabaseSync(':memory:');
  for (const file of migrations) sql.exec(readFileSync(new URL(`../../migrations/${file}`, import.meta.url), 'utf8'));
  const prepare = (query: string) => {
    let args: unknown[] = [];
    const run = () => sql.prepare(query).run(...(args as never[]));
    const statement = {
      bind: (...values: unknown[]) => ((args = values), statement),
      first: async () => (sql.prepare(query).get(...(args as never[])) ?? null) as never,
      all: async () => ({ results: sql.prepare(query).all(...(args as never[])) as never[] }),
      run: async () => run(),
      runNow: run,
    };
    return statement;
  };
  const batch = async (statements: Array<{ runNow(): unknown }>) => {
    sql.exec('BEGIN');
    try {
      const out = statements.map((s) => s.runNow());
      sql.exec('COMMIT');
      return out;
    } catch (error) {
      sql.exec('ROLLBACK');
      throw error;
    }
  };
  return { db: { prepare, batch } as unknown as D1Database, sql };
}
