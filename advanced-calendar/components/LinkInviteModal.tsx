import React, { useState } from 'react';
import { createVCLink } from '../api';

interface Props {
  channelId: string;
  onClose: () => void;
}

export function LinkInviteModal({ channelId, onClose }: Props) {
  const [expiresIn, setExpiresIn] = useState(3600);
  const [link, setLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setLoading(true);
    setError(null);
    try {
      const vcLink = await createVCLink(channelId, expiresIn);
      setLink(`${window.location.origin}/join/${vcLink.code}`);
    } catch {
      setError('Failed to create link');
    } finally {
      setLoading(false);
    }
  };

  if (link) {
    return (
      <div className="modal">
        <h2>Invite Link Created</h2>
        <input type="text" readOnly value={link} />
        <button onClick={() => navigator.clipboard.writeText(link)}>Copy</button>
        <button onClick={onClose}>Close</button>
      </div>
    );
  }

  return (
    <div className="modal">
      <h2>Create Voice Channel Invite</h2>
      <label>
        Expires in:
        <select value={expiresIn} onChange={e => setExpiresIn(Number(e.target.value))}>
          <option value={3600}>1 hour</option>
          <option value={86400}>24 hours</option>
          <option value={604800}>7 days</option>
          <option value={0}>Never</option>
        </select>
      </label>
      {loading && <p>Creating...</p>}
      {error && <p className="error">{error}</p>}
      <button onClick={handleCreate} disabled={loading}>Create Link</button>
      <button onClick={onClose}>Cancel</button>
    </div>
  );
}
