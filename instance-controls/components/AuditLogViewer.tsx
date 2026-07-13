import { useState, useEffect, useCallback } from 'react'
import type { AuditEvent, AuditAction, AuditTargetType, AuditLogQuery } from '../types'
import { getAuditLog } from '../api'

const ACTIONS: AuditAction[] = [
  'event.created',
  'event.updated',
  'event.deleted',
  'event.flagged',
  'event.unflagged',
  'event.moderator_deleted',
  'scan.completed',
  'scanner.config_updated',
]

const TARGET_TYPES: AuditTargetType[] = [
  'community_event',
  'event_rsvp',
  'image_scan',
  'scanner_config',
]

export function AuditLogViewer() {
  const [entries, setEntries] = useState<AuditEvent[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [perPage] = useState(25)

  const [filters, setFilters] = useState<AuditLogQuery>({})

  const loadLog = useCallback(async (p: number) => {
    setLoading(true)
    try {
      const result = await getAuditLog({ ...filters, page: p, per_page: perPage })
      setEntries(result.entries)
      setTotal(result.total)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [filters, perPage])

  useEffect(() => {
    loadLog(page)
  }, [page, loadLog])

  const totalPages = Math.ceil(total / perPage)

  return (
    <div className="audit-log-viewer p-6">
      <h2 className="text-2xl font-bold mb-4">Audit Trail</h2>

      <div className="filters bg-surface-secondary rounded-lg p-3 mb-4 flex flex-wrap gap-3 items-end">
        <div className="form-group">
          <label className="label text-xs">Action</label>
          <select
            className="select select-sm"
            value={filters.action ?? ''}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                action: (e.target.value || undefined) as AuditAction | undefined,
                page: undefined,
              }))
            }
          >
            <option value="">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="label text-xs">Target Type</label>
          <select
            className="select select-sm"
            value={filters.target_type ?? ''}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                target_type: (e.target.value || undefined) as AuditTargetType | undefined,
                page: undefined,
              }))
            }
          >
            <option value="">All types</option>
            {TARGET_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="label text-xs">Actor ID</label>
          <input
            className="input input-sm"
            type="text"
            placeholder="Filter by actor..."
            value={filters.actor_id ?? ''}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                actor_id: e.target.value || undefined,
                page: undefined,
              }))
            }
          />
        </div>

        <div className="form-group">
          <label className="label text-xs">Target ID</label>
          <input
            className="input input-sm"
            type="text"
            placeholder="Filter by target..."
            value={filters.target_id ?? ''}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                target_id: e.target.value || undefined,
                page: undefined,
              }))
            }
          />
        </div>

        <button
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setFilters({})
            setPage(1)
          }}
        >
          Clear
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-8">
          <span className="loading-spinner text-muted" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted">
                  <th className="py-2 px-3">Timestamp</th>
                  <th className="py-2 px-3">Action</th>
                  <th className="py-2 px-3">Actor</th>
                  <th className="py-2 px-3">Target</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Metadata</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} className="border-b hover:bg-surface-hover">
                    <td className="py-2 px-3 text-xs text-muted whitespace-nowrap">
                      {new Date(entry.created_at).toLocaleString()}
                    </td>
                    <td className="py-2 px-3">
                      <ActionBadge action={entry.action} />
                    </td>
                    <td className="py-2 px-3 font-mono text-xs">
                      {entry.actor_id.slice(0, 8)}...
                    </td>
                    <td className="py-2 px-3 font-mono text-xs">
                      {entry.target_id.slice(0, 8)}...
                    </td>
                    <td className="py-2 px-3 text-muted text-xs">
                      {entry.target_type}
                    </td>
                    <td className="py-2 px-3 text-xs text-muted max-w-xs truncate">
                      {JSON.stringify(entry.metadata).slice(0, 80)}
                      {JSON.stringify(entry.metadata).length > 80 ? '…' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {entries.length === 0 && (
            <p className="text-muted text-center py-8">
              No audit log entries found
            </p>
          )}

          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-muted">
              Page {page} of {totalPages} ({total} entries)
            </span>
            <div className="flex gap-2">
              <button
                className="btn btn-ghost btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <button
                className="btn btn-ghost btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function ActionBadge({ action }: { action: string }) {
  const colorMap: Record<string, string> = {
    created: 'badge-success',
    updated: 'badge-info',
    deleted: 'badge-error',
    flagged: 'badge-warning',
    unflagged: 'badge-success',
    completed: 'badge-info',
    config_updated: 'badge-ghost',
  }

  const suffix = action.split('.').pop() ?? ''
  const color = Object.entries(colorMap).find(([key]) => suffix.includes(key))?.[1] ?? 'badge-ghost'

  return (
    <span className={`badge text-xs ${color}`}>
      {action}
    </span>
  )
}
