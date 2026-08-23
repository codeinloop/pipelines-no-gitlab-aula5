export type OAuthProvider = "google";

export interface User {
  readonly id: string;
  readonly email: string;
  readonly name: string | null;
  readonly imageUrl: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface OAuthUserProfile {
  readonly provider: OAuthProvider;
  readonly providerAccountId: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly name: string | null;
  readonly imageUrl: string | null;
}
