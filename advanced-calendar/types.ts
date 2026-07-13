export interface VCLink {
  id: string;
  channelId: string;
  code: string;
  expiresAt?: string;
  maxUses?: number;
  createdBy: string;
  createdAt: string;
}

export interface TempAccount {
  id: string;
  expiresAt: string;
  permissions: string[];
  createdBy: string;
  createdAt: string;
}

export interface PasswordProtectedVC {
  channelId: string;
  passwordHash: string;
  createdBy: string;
  createdAt: string;
}
