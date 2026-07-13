import { observer } from 'mobx-react-lite'
import { EventModeration } from '../components/EventModeration'

export const AdminEventManager = observer(function AdminEventManager() {
  return (
    <div className="admin-event-manager">
      <div className="panel-header flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Event Manager</h1>
          <p className="text-sm text-muted">
            Moderate events across all communities. Flag, review, and remove
            content that violates instance policies.
          </p>
        </div>
      </div>
      <EventModeration />
    </div>
  )
})
