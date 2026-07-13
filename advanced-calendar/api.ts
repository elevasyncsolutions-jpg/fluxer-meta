import { VCLink, TempAccount, PasswordProtectedVC } from './types';

export async function createVCLink(channelId: string, expiresIn?: number): Promise<VCLink> {
  const res = await fetch('/api/vc/links', {
    method: 'POST',
    body: JSON.stringify({ channelId, expiresIn }),
    headers: { 'Content-Type': 'application/json' }
  });
  if (!res.ok) throw new Error('Failed to create VC link');
  return res.json();
}

export async function joinViaLink(code: string): Promise<{ channelId: string }> {
  const res = await fetch(`/api/vc/links/${code}/join`, { method: 'POST' });
  if (!res.ok) throw new Error('Invalid or expired link');
  return res.json();
}

export async function createTempAccount(expiresIn: number): Promise<TempAccount> {
  const res = await fetch('/api/auth/temp', {
    method: 'POST',
    body: JSON.stringify({ expiresIn }),
    headers: { 'Content-Type': 'application/json' }
  });
  if (!res.ok) throw new Error('Failed to create temp account');
  return res.json();
}

export async function setVCPassword(channelId: string, password: string): Promise<void> {
  const res = await fetch(`/api/vc/${channelId}/password`, {
    method: 'POST',
    body: JSON.stringify({ password }),
    headers: { 'Content-Type': 'application/json' }
  });
  if (!res.ok) throw new Error('Failed to set password');
}

export async function verifyVCPassword(channelId: string, password: string): Promise<boolean> {
  const res = await fetch(`/api/vc/${channelId}/verify`, {
    method: 'POST',
    body: JSON.stringify({ password }),
    headers: { 'Content-Type': 'application/json' }
  });
  return res.ok;
}
