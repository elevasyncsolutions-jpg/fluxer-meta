import { observer } from 'mobx-react-lite'
import { useState, useEffect, useCallback } from 'react'
import type { InstanceEventView, CalendarAdminSummary } from '../types'
import { getCalendarSummary, getEventsByDate } from '../api'
import { adminStore } from '../state/AdminStore'

interface CalendarDay {
  date: Date
  events: InstanceEventView[]
  isToday: boolean
  isCurrentMonth: boolean
}

export const CalendarAdmin = observer(function CalendarAdmin() {
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [dayEvents, setDayEvents] = useState<InstanceEventView[]>([])
  const [summary, setSummary] = useState<CalendarAdminSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getCalendarSummary()
      .then(setSummary)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleDayClick = useCallback(async (date: Date) => {
    const dateStr = date.toISOString().split('T')[0]
    setSelectedDate(dateStr)
    try {
      const events = await getEventsByDate(dateStr)
      setDayEvents(events)
    } catch {
      setDayEvents([])
    }
  }, [])

  const days = buildCalendarGrid(currentMonth)

  return (
    <div className="calendar-admin p-6">
      <h2 className="text-2xl font-bold mb-4">Calendar Overview</h2>

      {loading ? (
        <div className="flex justify-center py-8">
          <span className="loading-spinner text-muted" />
        </div>
      ) : summary ? (
        <div className="summary-cards grid grid-cols-5 gap-3 mb-6">
          <SummaryCard label="Total events" value={summary.total_events} />
          <SummaryCard label="Today" value={summary.events_today} />
          <SummaryCard label="This week" value={summary.events_this_week} />
          <SummaryCard
            label="Flagged"
            value={summary.flagged_events}
            variant="warning"
          />
          <SummaryCard
            label="Pending scans"
            value={summary.pending_scans}
            variant={summary.pending_scans > 0 ? 'error' : 'default'}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-[1fr_320px] gap-6">
        <div className="calendar-grid">
          <div className="flex items-center justify-between mb-3">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() =>
                setCurrentMonth(
                  new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
                )
              }
            >
              ← Previous
            </button>
            <h3 className="text-lg font-semibold">
              {currentMonth.toLocaleDateString('en-US', {
                month: 'long',
                year: 'numeric',
              })}
            </h3>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() =>
                setCurrentMonth(
                  new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
                )
              }
            >
              Next →
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="text-center text-xs font-medium text-muted py-1">
                {d}
              </div>
            ))}
            {days.map((day, i) => (
              <button
                key={i}
                className={`calendar-day relative p-2 text-sm rounded-lg border ${
                  !day.isCurrentMonth
                    ? 'text-muted/40 border-transparent'
                    : day.isToday
                    ? 'border-primary bg-primary/10 font-bold'
                    : selectedDate === day.date.toISOString().split('T')[0]
                    ? 'border-primary bg-primary/5'
                    : 'border-transparent hover:border-border'
                }`}
                onClick={() => day.isCurrentMonth && handleDayClick(day.date)}
                disabled={!day.isCurrentMonth}
              >
                <span>{day.date.getDate()}</span>
                {day.events.length > 0 && (
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary" />
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="day-events-panel border rounded-lg p-4">
          <h4 className="font-semibold mb-3">
            {selectedDate
              ? new Date(selectedDate).toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })
              : 'Select a date'}
          </h4>

          {dayEvents.length === 0 ? (
            <p className="text-muted text-sm">
              {selectedDate ? 'No events on this day' : 'Click a date to view events'}
            </p>
          ) : (
            <ul className="space-y-2 max-h-96 overflow-y-auto">
              {dayEvents.map((ev) => (
                <li
                  key={ev.id}
                  className="text-sm p-2 rounded bg-surface-secondary cursor-pointer hover:bg-surface-hover"
                  onClick={() => adminStore.selectEvent(ev)}
                >
                  <div className="font-medium truncate">{ev.title}</div>
                  <div className="text-xs text-muted">
                    {ev.community_name} · {ev.category}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
})

function SummaryCard({
  label,
  value,
  variant = 'default',
}: {
  label: string
  value: number
  variant?: 'default' | 'warning' | 'error'
}) {
  const colors = {
    default: 'bg-surface-secondary',
    warning: 'bg-warning/10 border-warning/30',
    error: 'bg-error/10 border-error/30',
  }
  return (
    <div className={`rounded-lg border p-3 ${colors[variant]}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  )
}

function buildCalendarGrid(month: Date): CalendarDay[] {
  const year = month.getFullYear()
  const m = month.getMonth()
  const firstDay = new Date(year, m, 1)
  const lastDay = new Date(year, m + 1, 0)
  const startPad = firstDay.getDay()
  const days: CalendarDay[] = []
  const today = new Date()

  for (let i = 0; i < startPad; i++) {
    const d = new Date(year, m, -startPad + i + 1)
    days.push({ date: d, events: [], isToday: false, isCurrentMonth: false })
  }

  for (let d = 1; d <= lastDay.getDate(); d++) {
    const date = new Date(year, m, d)
    const isToday =
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()
    days.push({ date, events: [], isToday, isCurrentMonth: true })
  }

  while (days.length % 7 !== 0) {
    const d = new Date(year, m + 1, days.length - lastDay.getDate())
    days.push({ date: d, events: [], isToday: false, isCurrentMonth: false })
  }

  return days
}
