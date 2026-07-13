import { CalendarSubscription, SubscriptionTargetType, ExternalProvider, CalendarEvent } from './types';

// ---------------------------------------------------------------------------
// In-memory mock storage (swap with DB calls in production)
// ---------------------------------------------------------------------------
const subscriptions: CalendarSubscription[] = [];
let idCounter = 0;

function nextId(): string {
  return `sub_${++idCounter}`;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function generateIcs(events: CalendarEvent[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BountyHub//Fluxer//EN',
  ];

  for (const ev of events) {
    const formatDt = (iso: string) => iso.replace(/[-:]/g, '').split('.')[0] + 'Z';
    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.id}@bountyhub`,
      `DTSTART:${formatDt(ev.startDate)}`,
      `DTEND:${formatDt(ev.endDate)}`,
      `SUMMARY:${ev.title}`,
      ...(ev.description ? [`DESCRIPTION:${ev.description}`] : []),
      ...(ev.location ? [`LOCATION:${ev.location}`] : []),
      ...(ev.url ? [`URL:${ev.url}`] : []),
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function generateCsv(events: CalendarEvent[]): string {
  const header = 'Subject,Start Date,End Date,Description,Location,URL';
  const rows = events.map(
    (e) =>
      `"${e.title}","${e.startDate}","${e.endDate}","${e.description ?? ''}","${e.location ?? ''}","${e.url ?? ''}"`,
  );
  return [header, ...rows].join('\n');
}

function buildGoogleCalendarUrl(icsUrl: string): string {
  return `https://www.google.com/calendar/render?cid=${encodeURIComponent(icsUrl)}`;
}

function buildOutlookUrl(events: CalendarEvent[]): string {
  const ev = events[0];
  if (!ev) return 'https://outlook.live.com/calendar';
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: ev.title,
    'startdt': ev.startDate,
    'enddt': ev.endDate,
    body: ev.description ?? '',
    location: ev.location ?? '',
  });
  return `https://outlook.live.com/owa/?${params.toString()}`;
}

// ---------------------------------------------------------------------------
// API Handlers
// ---------------------------------------------------------------------------

export async function subscribe(
  userId: string,
  targetType: SubscriptionTargetType,
  targetId: string,
): Promise<CalendarSubscription> {
  const existing = subscriptions.find(
    (s) => s.userId === userId && s.targetType === targetType && s.targetId === targetId,
  );
  if (existing) return existing;

  const sub: CalendarSubscription = {
    id: nextId(),
    userId,
    targetType,
    targetId,
    createdAt: new Date().toISOString(),
  };
  subscriptions.push(sub);
  return sub;
}

export async function unsubscribe(
  userId: string,
  targetType: SubscriptionTargetType,
  targetId: string,
): Promise<void> {
  const idx = subscriptions.findIndex(
    (s) => s.userId === userId && s.targetType === targetType && s.targetId === targetId,
  );
  if (idx !== -1) subscriptions.splice(idx, 1);
}

export async function listSubscriptions(userId: string): Promise<CalendarSubscription[]> {
  return subscriptions.filter((s) => s.userId === userId);
}

export async function exportIcal(events: CalendarEvent[]): Promise<{ data: string; filename: string }> {
  return { data: generateIcs(events), filename: 'bountyhub_calendar.ics' };
}

export async function exportCsv(events: CalendarEvent[]): Promise<{ data: string; filename: string }> {
  return { data: generateCsv(events), filename: 'bountyhub_calendar.csv' };
}

export async function getGoogleCalendarRedirectUrl(icsUrl: string): Promise<string> {
  return buildGoogleCalendarUrl(icsUrl);
}

export async function getOutlookRedirectUrl(events: CalendarEvent[]): Promise<string> {
  return buildOutlookUrl(events);
}
