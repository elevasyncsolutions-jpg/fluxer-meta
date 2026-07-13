import React, { useState } from 'react';
import { verifyVCPassword } from '../api';

interface Props {
  channelId: string;
  onVerified: () => void;
}

export function PasswordGate({ channelId, onVerified }: Props) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const ok = await verifyVCPassword(channelId, password);
      if (ok) onVerified();
      else setError('Incorrect password');
    } catch {
      setError('Error verifying password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="password-gate">
      <h3>This voice channel is password protected</h3>
      <input
        type="password"
        value={password}
        onChange={e => setPassword(e.target.value)}
        placeholder="Enter password"
        autoFocus
      />
      {error && <p className="error">{error}</p>}
      <button type="submit" disabled={loading || !password}>
        {loading ? 'Verifying...' : 'Join'}
      </button>
    </form>
  );
}
