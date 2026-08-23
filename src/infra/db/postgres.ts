import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

export interface DatabaseConnection {
  query<TRow extends QueryResultRow = QueryResultRow>(sql: string, params?: ReadonlyArray<unknown>): Promise<QueryResult<TRow>>;
  transaction<TResult>(callback: (db: DatabaseConnection) => Promise<TResult>): Promise<TResult>;
}

export class PostgresDatabase implements DatabaseConnection {
  private pool: Pool | null = null;

  constructor(private readonly connectionString?: string) {}

  async query<TRow extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: ReadonlyArray<unknown> = []
  ): Promise<QueryResult<TRow>> {
    return this.getPool().query<TRow>(sql, [...params]);
  }

  async transaction<TResult>(callback: (db: DatabaseConnection) => Promise<TResult>): Promise<TResult> {
    const client = await this.getPool().connect();
    try {
      await client.query("BEGIN");
      const result = await callback(new PostgresTransaction(client));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }

  private getPool(): Pool {
    if (!this.pool) {
      const connectionString = this.connectionString ?? process.env.DATABASE_URL?.trim();
      if (!connectionString) {
        throw new Error("DATABASE_URL is required for authentication and domain monitoring persistence");
      }

      this.pool = new Pool({ connectionString });
    }

    return this.pool;
  }
}

class PostgresTransaction implements DatabaseConnection {
  constructor(private readonly client: PoolClient) {}

  async query<TRow extends QueryResultRow = QueryResultRow>(
    sql: string,
    params: ReadonlyArray<unknown> = []
  ): Promise<QueryResult<TRow>> {
    return this.client.query<TRow>(sql, [...params]);
  }

  async transaction<TResult>(callback: (db: DatabaseConnection) => Promise<TResult>): Promise<TResult> {
    return callback(this);
  }
}

let database: DatabaseConnection | null = null;

export function getDatabase(): DatabaseConnection {
  if (!database) database = new PostgresDatabase();
  return database;
}

export function setDatabaseForTests(db: DatabaseConnection | null): void {
  database = db;
}
