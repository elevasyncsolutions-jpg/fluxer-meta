import { makeAutoObservable, runInAction } from 'mobx';
import { VCLink, TempAccount } from '../types';
import { createVCLink, createTempAccount, setVCPassword } from '../api';

class AdvancedCalendarStore {
  vcLinks: Map<string, VCLink> = new Map();
  tempAccounts: TempAccount[] = [];
  loading = false;
  error: string | null = null;

  constructor() {
    makeAutoObservable(this);
  }

  async generateLink(channelId: string, expiresIn?: number) {
    this.loading = true;
    this.error = null;
    try {
      const link = await createVCLink(channelId, expiresIn);
      runInAction(() => this.vcLinks.set(link.id, link));
    } catch {
      this.error = 'Failed to generate link';
    } finally {
      runInAction(() => this.loading = false);
    }
  }

  async makeTempAccount(expiresIn: number) {
    this.loading = true;
    this.error = null;
    try {
      const account = await createTempAccount(expiresIn);
      runInAction(() => this.tempAccounts.push(account));
    } catch {
      this.error = 'Failed to create temp account';
    } finally {
      runInAction(() => this.loading = false);
    }
  }

  async protectVC(channelId: string, password: string) {
    this.loading = true;
    this.error = null;
    try {
      await setVCPassword(channelId, password);
    } catch {
      this.error = 'Failed to set password';
    } finally {
      runInAction(() => this.loading = false);
    }
  }
}

export const advancedCalendarStore = new AdvancedCalendarStore();
