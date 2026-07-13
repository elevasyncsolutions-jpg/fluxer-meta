// ============================================================================
// Polls — MobX State Store
// ============================================================================

import { makeAutoObservable, runInAction } from 'mobx';
import type {
  Poll,
  PollOption,
  PollVote,
  PollResultsResponse,
  PollSelection,
  CreatePollRequest,
  VoteRequest,
  AdminPollResponse,
} from '../types';
import {
  PollType,
  PollState,
  LoadingState,
} from '../types';
import * as api from '../api';

// ── Store Class ────────────────────────────────────────────────────────────

export class PollStore {
  // ── Observables ─────────────────────────────────────────────────────────

  polls: Map<string, Poll> = new Map();
  results: Map<string, PollResultsResponse> = new Map();
  selections: Map<string, PollSelection> = new Map();
  adminData: Map<string, AdminPollResponse> = new Map();

  loadingStates: Map<string, LoadingState> = new Map();
  errors: Map<string, string | undefined> = new Map();

  // ── Constructor ─────────────────────────────────────────────────────────

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  // ── Derived / Computed ─────────────────────────────────────────────────

  getPoll(pollId: string): Poll | undefined {
    return this.polls.get(pollId);
  }

  getResults(pollId: string): PollResultsResponse | undefined {
    return this.results.get(pollId);
  }

  getSelection(pollId: string): PollSelection | undefined {
    return this.selections.get(pollId);
  }

  getLoadingState(pollId: string): LoadingState {
    return this.loadingStates.get(pollId) ?? LoadingState.Idle;
  }

  getError(pollId: string): string | undefined {
    return this.errors.get(pollId);
  }

  // ── Mutations ──────────────────────────────────────────────────────────

  setPoll(poll: Poll): void {
    this.polls.set(poll.id, poll);
  }

  setResults(pollId: string, results: PollResultsResponse): void {
    this.results.set(pollId, results);
  }

  setSelection(pollId: string, selection: PollSelection): void {
    this.selections.set(pollId, selection);
  }

  setAdminData(pollId: string, data: AdminPollResponse): void {
    this.adminData.set(pollId, data);
  }

  setPollState(pollId: string, state: PollState): void {
    const poll = this.polls.get(pollId);
    if (poll) {
      poll.state = state;
    }
  }

  // ── Actions ─────────────────────────────────────────────────────────────

  async createPoll(data: CreatePollRequest): Promise<Poll> {
    this.loadingStates.set('create', LoadingState.Loading);
    this.errors.set('create', undefined);

    try {
      const response = await api.createPoll(data);
      runInAction(() => {
        this.setPoll(response.poll);
        this.loadingStates.set('create', LoadingState.Success);
      });
      return response.poll;
    } catch (err: unknown) {
      runInAction(() => {
        this.loadingStates.set('create', LoadingState.Error);
        this.errors.set('create', err instanceof Error ? err.message : 'Failed to create poll');
      });
      throw err;
    }
  }

  async vote(pollId: string, data: VoteRequest): Promise<void> {
    this.loadingStates.set(`vote:${pollId}`, LoadingState.Loading);
    this.errors.set(`vote:${pollId}`, undefined);

    try {
      await api.vote(pollId, data);
      runInAction(() => {
        this.loadingStates.set(`vote:${pollId}`, LoadingState.Success);
        this.selections.delete(pollId);
      });
      // Refresh results after voting
      await this.fetchResults(pollId);
    } catch (err: unknown) {
      runInAction(() => {
        this.loadingStates.set(`vote:${pollId}`, LoadingState.Error);
        this.errors.set(
          `vote:${pollId}`,
          err instanceof Error ? err.message : 'Failed to cast vote',
        );
      });
      throw err;
    }
  }

  async fetchResults(pollId: string): Promise<PollResultsResponse | undefined> {
    this.loadingStates.set(`results:${pollId}`, LoadingState.Loading);
    this.errors.set(`results:${pollId}`, undefined);

    try {
      const results = await api.fetchResults(pollId);
      runInAction(() => {
        this.setResults(pollId, results);
        this.loadingStates.set(`results:${pollId}`, LoadingState.Success);
      });
      return results;
    } catch (err: unknown) {
      runInAction(() => {
        this.loadingStates.set(`results:${pollId}`, LoadingState.Error);
        this.errors.set(
          `results:${pollId}`,
          err instanceof Error ? err.message : 'Failed to fetch results',
        );
      });
      return undefined;
    }
  }

  async closePoll(pollId: string): Promise<void> {
    this.loadingStates.set(`close:${pollId}`, LoadingState.Loading);
    this.errors.set(`close:${pollId}`, undefined);

    try {
      await api.closePoll(pollId);
      runInAction(() => {
        this.setPollState(pollId, PollState.Closed);
        this.loadingStates.set(`close:${pollId}`, LoadingState.Success);
      });
      await this.fetchResults(pollId);
    } catch (err: unknown) {
      runInAction(() => {
        this.loadingStates.set(`close:${pollId}`, LoadingState.Error);
        this.errors.set(
          `close:${pollId}`,
          err instanceof Error ? err.message : 'Failed to close poll',
        );
      });
      throw err;
    }
  }

  async adminView(pollId: string): Promise<AdminPollResponse | undefined> {
    this.loadingStates.set(`admin:${pollId}`, LoadingState.Loading);
    this.errors.set(`admin:${pollId}`, undefined);

    try {
      const data = await api.adminGetPoll(pollId);
      runInAction(() => {
        this.setAdminData(pollId, data);
        this.loadingStates.set(`admin:${pollId}`, LoadingState.Success);
      });
      return data;
    } catch (err: unknown) {
      runInAction(() => {
        this.loadingStates.set(`admin:${pollId}`, LoadingState.Error);
        this.errors.set(
          `admin:${pollId}`,
          err instanceof Error ? err.message : 'Failed to fetch admin data',
        );
      });
      return undefined;
    }
  }

  async deletePoll(pollId: string): Promise<void> {
    try {
      await api.deletePoll(pollId);
      runInAction(() => {
        this.polls.delete(pollId);
        this.results.delete(pollId);
        this.adminData.delete(pollId);
        this.selections.delete(pollId);
      });
    } catch (err: unknown) {
      runInAction(() => {
        this.errors.set(
          `delete:${pollId}`,
          err instanceof Error ? err.message : 'Failed to delete poll',
        );
      });
      throw err;
    }
  }

  // ── Cleanup ─────────────────────────────────────────────────────────────

  clearPoll(pollId: string): void {
    this.polls.delete(pollId);
    this.results.delete(pollId);
    this.selections.delete(pollId);
    this.adminData.delete(pollId);
    this.loadingStates.delete(pollId);
    this.errors.delete(pollId);
  }

  clearAll(): void {
    this.polls.clear();
    this.results.clear();
    this.selections.clear();
    this.adminData.clear();
    this.loadingStates.clear();
    this.errors.clear();
  }
}

// ── Singleton Export ───────────────────────────────────────────────────────

export const pollStore = new PollStore();
