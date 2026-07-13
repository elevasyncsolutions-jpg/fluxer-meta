export enum ExternalProvider {
  ICal = 'ical',
  GoogleCalendar = 'google_calendar',
  Outlook = 'outlook',
}

export enum SubscriptionTargetType {
  Calendar = 'calendar',
  Event = 'event',
}

export interface CalendarSubscription {
  id: string;
  userId: string;
  targetType: SubscriptionTargetType;
  targetId: string;
  createdAt: string;
}

export interface ExportPayload {
  userId: string;
  eventIds?: string[];
  provider: ExternalProvider;
  dateFrom?: string;
  dateTo?: string;
}

export interface ExportResult {
  url: string;
  provider: ExternalProvider;
  expiresAt?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  location?: string;
  url?: string;
}

export interface SubscriptionStoreState {
  subscriptions: CalendarSubscription[];
  loading: boolean;
  error: string | null;
}
