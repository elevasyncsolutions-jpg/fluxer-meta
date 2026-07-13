import { observer } from 'mobx-react-lite'
import { AuditLogViewer } from '../components/AuditLogViewer'

export const AuditTrailPanel = observer(function AuditTrailPanel() {
  return (
    <div className="admin-audit-trail">
      <div className="panel-header flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">Audit Trail</h1>
          <p className="text-sm text-muted">
            Immutable audit log of all event-related actions across the instance.
          </p>
        </div>
      </div>
      <AuditLogViewer />
    </div>
  )
})
