import React, { useCallback } from 'react';
import { observer } from 'mobx-react-lite';
import { SubscriptionTargetType } from '../types';
import { useSubscriptionStore } from '../state/subscriptionStore';

interface Props {
  userId: string;
  targetType: SubscriptionTargetType;
  targetId: string;
}

export const SubscribeButton: React.FC<Props> = observer(({ userId, targetType, targetId }) => {
  const store = useSubscriptionStore();

  const isSubscribed = store.subscriptions.some(
    (s) => s.targetType === targetType && s.targetId === targetId,
  );

  const handleToggle = useCallback(async () => {
    if (isSubscribed) {
      await store.unsubscribe(userId, targetType, targetId);
    } else {
      await store.subscribe(userId, targetType, targetId);
    }
  }, [isSubscribed, store, userId, targetType, targetId]);

  return (
    <button
      onClick={handleToggle}
      disabled={store.loading}
      className={`subscribe-btn ${isSubscribed ? 'subscribed' : 'not-subscribed'}`}
    >
      {store.loading ? '...' : isSubscribed ? 'Unsubscribe' : 'Subscribe'}
    </button>
  );
});
