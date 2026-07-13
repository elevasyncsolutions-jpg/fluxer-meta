import React, { useState } from 'react';
import { createTempAccount } from '../api';

interface Props {
  onAccountCreated: (token: string) => void;
}

export function TempAccountFlow({ onAccountCreated }: Props) {
  const [duration, setDuration] = useState(3600);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setLoading(true);
    setError(null);
    try {
      const account = await createTempAccount(duration);
      onAccountCreated(account.id);
    } catch {
      setError('Failed to create temporary account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="temp-account-flow">
      <h3>Temporary Account</h3>
      <p>Create an ephemeral account to access this calendar event.</p>
      <label>
        Duration:
        <select value={duration} onChange={e => setDuration(Number(e.target.value))}>
          <option value={3600}>1 hour</option>
          <option value={86400}>24 hours</option>
          <option value={604800}>7 days</option>
        </select>
      </label>
      {loading && <p>Creating account...</p>}
      {error && <p className="error">{error}</p>}
      <button onClick={handleCreate} disabled={loading}>Create Temp Account</button>
    </div>
  );
}
