import type { OAuthProvider, OAuthUserProfile, User } from "@/core/domain/user";

export interface IUserRepo {
  findById(id: string): Promise<User | null>;
  findByProviderAccount(provider: OAuthProvider, providerAccountId: string): Promise<User | null>;
  upsertOAuthUser(profile: OAuthUserProfile): Promise<User>;
}
