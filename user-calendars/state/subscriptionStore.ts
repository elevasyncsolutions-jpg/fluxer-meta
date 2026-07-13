import { makeAutoObservable } from 'mobx';
import { createContext, useContext } from 'react';
import {
  CalendarSubscription,
  SubscriptionTargetType,
  SubscriptionStoreState,
} from '../types';
import * as api from '../api';

export class SubscriptionStore {
  state: SubscriptionStoreState = {
    subscriptions: [],
    loading: false,
    error: null,
  };

  constructor() {
    makeAutoObservable(this);
  }

  setLoading(v: boolean) {
    this.state.loading = v;
  }

  setError(e: string | null) {
    this.state.error = e;
  }

  setSubscriptions(subs: CalendarSubscription[]) {
    this.state.subscriptions = subs;
  }

  get subscriptions(): CalendarSubscription[] {
    return this.state.subscriptions;
  }

  get loading(): boolean {
    return this.state.loading;
  }

  get error(): string | null {
    return this.state.error;
  }

  async subscribe(userId: string, targetType: SubscriptionTargetType, targetId: string) {
    this.setLoading(true);
    this.setError(null);
    try {
      const sub = await api.subscribe(userId, targetType, targetId);
      this.setSubscriptions([...this.state.subscriptions, sub]);
    } catch (err: unknown) {
      this.setError(err instanceof Error ? err.message : 'Subscription failed');
    } finally {
      this.setLoading(false);
    }
  }

  async unsubscribe(userId: string, targetType: SubscriptionTargetType, targetId: string) {
    this.setLoading(true);
    this.setError(null);
    try {
      await api.unsubscribe(userId, targetType, targetId);
      this.setSubscriptions(
        this.state.subscriptions.filter(
          (s) => !(s.targetType === targetType && s.targetId === targetId),
        ),
      );
    } catch (err: unknown) {
      this.setError(err instanceof Error ? err.message : 'Unsubscription failed');
    } finally {
      this.setLoading(false);
    }
  }

  async loadSubscriptions(userId: string) {
    this.setLoading(true);
    this.setError(null);
    try {
      const subs = await api.listSubscriptions(userId);
      this.setSubscriptions(subs);
    } catch (err: unknown) {
      this.setError(err instanceof Error ? err.message : 'Failed to load subscriptions');
    } finally {
      this.setLoading(false);
    }
  }
}

const SubscriptionStoreContext = createContext<SubscriptionStore>(new SubscriptionStore());

export const useSubscriptionStore = () => useContext(SubscriptionStoreContext);
