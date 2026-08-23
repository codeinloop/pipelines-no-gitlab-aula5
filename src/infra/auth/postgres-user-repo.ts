import { randomUUID } from "node:crypto";

import type { IUserRepo } from "@/core/application/ports/i-user-repo";
import type { OAuthProvider, OAuthUserProfile, User } from "@/core/domain/user";
import { getDatabase, type DatabaseConnection } from "@/infra/db/postgres";

type UserRow = {
  id: string;
  email: string;
  name: string | null;
  image_url: string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

class PostgresUserRepo implements IUserRepo {
  constructor(private readonly db: DatabaseConnection) {}

  async findById(id: string): Promise<User | null> {
    const result = await this.db.query<UserRow>("SELECT * FROM users WHERE id = $1", [id]);
    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async findByProviderAccount(provider: OAuthProvider, providerAccountId: string): Promise<User | null> {
    const result = await this.db.query<UserRow>(
      `
        SELECT u.*
        FROM users u
        INNER JOIN user_oauth_accounts a ON a.user_id = u.id
        WHERE a.provider = $1 AND a.provider_account_id = $2
      `,
      [provider, providerAccountId]
    );

    return result.rows[0] ? mapUser(result.rows[0]) : null;
  }

  async upsertOAuthUser(profile: OAuthUserProfile): Promise<User> {
    return this.db.transaction(async (tx) => {
      const now = new Date().toISOString();
      const existing = await tx.query<UserRow>(
        `
          SELECT u.*
          FROM users u
          INNER JOIN user_oauth_accounts a ON a.user_id = u.id
          WHERE a.provider = $1 AND a.provider_account_id = $2
          FOR UPDATE
        `,
        [profile.provider, profile.providerAccountId]
      );

      if (existing.rows[0]) {
        const updated = await tx.query<UserRow>(
          `
            UPDATE users
            SET email = $1, name = $2, image_url = $3, updated_at = $4
            WHERE id = $5
            RETURNING *
          `,
          [profile.email, profile.name, profile.imageUrl, now, existing.rows[0].id]
        );
        await tx.query(
          `
            UPDATE user_oauth_accounts
            SET updated_at = $1
            WHERE provider = $2 AND provider_account_id = $3
          `,
          [now, profile.provider, profile.providerAccountId]
        );
        return mapUser(updated.rows[0]);
      }

      const emailMatch = await tx.query<UserRow>("SELECT * FROM users WHERE LOWER(email) = LOWER($1) FOR UPDATE", [
        profile.email,
      ]);
      const user = emailMatch.rows[0]
        ? mapUser(
            (
              await tx.query<UserRow>(
                `
                  UPDATE users
                  SET email = $1, name = $2, image_url = $3, updated_at = $4
                  WHERE id = $5
                  RETURNING *
                `,
                [profile.email, profile.name, profile.imageUrl, now, emailMatch.rows[0].id]
              )
            ).rows[0]
          )
        : mapUser(
            (
              await tx.query<UserRow>(
                `
                  INSERT INTO users (id, email, name, image_url, created_at, updated_at)
                  VALUES ($1, $2, $3, $4, $5, $5)
                  RETURNING *
                `,
                [randomUUID(), profile.email, profile.name, profile.imageUrl, now]
              )
            ).rows[0]
          );

      await tx.query(
        `
          INSERT INTO user_oauth_accounts (provider, provider_account_id, user_id, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $4)
          ON CONFLICT (provider, provider_account_id) DO UPDATE
          SET user_id = EXCLUDED.user_id, updated_at = EXCLUDED.updated_at
        `,
        [profile.provider, profile.providerAccountId, user.id, now]
      );

      return user;
    });
  }
}

let cached: IUserRepo | null = null;

export function getUserRepo(): IUserRepo {
  if (!cached) cached = new PostgresUserRepo(getDatabase());
  return cached;
}

export function setUserRepoForTests(repo: IUserRepo | null): void {
  cached = repo;
}

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    imageUrl: row.image_url,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}
