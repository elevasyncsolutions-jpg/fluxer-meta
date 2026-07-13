import { observer } from 'mobx-react-lite'
import { CalendarAdmin } from '../components/CalendarAdmin'

export const AdminCalendarPanel = observer(function AdminCalendarPanel() {
  return (
    <div className="admin-calendar-panel">
      <div className="panel-header flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Calendar</h1>
          <p className="text-sm text-muted">
            Instance-wide event calendar. View all community events in one place.
          </p>
        </div>
      </div>
      <CalendarAdmin />
    </div>
  )
})
