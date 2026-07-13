import { observer } from 'mobx-react-lite'
import { useState, useEffect } from 'react'
import type { ScanResult, ScannerConfig } from '../types'
import { getRecentScans, getScannerConfig } from '../api'

export const ScannerDashboard = observer(function ScannerDashboard() {
  const [scans, setScans] = useState<ScanResult[]>([])
  const [config, setConfig] = useState<ScannerConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'safe' | 'unsafe'>('all')

  useEffect(() => {
    Promise.all([getRecentScans(100), getScannerConfig()])
      .then(([scanData, cfg]) => {
        setScans(scanData)
        setConfig(cfg)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const filteredScans = scans.filter((s) => {
    if (filter === 'safe') return s.safe
    if (filter === 'unsafe') return !s.safe
    return true
  })

  const stats = {
    total: scans.length,
    safe: scans.filter((s) => s.safe).length,
    unsafe: scans.filter((s) => !s.safe).length,
    pending: scans.filter((s) => s.verdict === 'pending').length,
    errors: scans.filter((s) => s.verdict === 'error').length,
  }

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <span className="loading-spinner text-muted" />
      </div>
    )
  }

  return (
    <div className="scanner-dashboard p-6">
      <h2 className="text-2xl font-bold mb-4">Image Scanner Dashboard</h2>

      {config && (
        <div className="config-summary bg-surface-secondary rounded-lg p-4 mb-6 text-sm grid grid-cols-4 gap-4">
          <div>
            <span className="text-muted">NSFW threshold:</span>{' '}
            <span className="font-medium">{(config.nsfw_threshold * 100).toFixed(0)}%</span>
          </div>
          <div>
            <span className="text-muted">CSAM scanning:</span>{' '}
            <span className="font-medium">{config.csam_enabled ? 'Enabled' : 'Disabled'}</span>
          </div>
          <div>
            <span className="text-muted">Max size:</span>{' '}
            <span className="font-medium">
              {(config.max_image_size_bytes / 1048576).toFixed(0)} MB
            </span>
          </div>
          <div>
            <span className="text-muted">Auto-remove flagged:</span>{' '}
            <span className="font-medium">{config.auto_remove_flagged ? 'Yes' : 'No'}</span>
          </div>
        </div>
      )}

      <div className="stats-row grid grid-cols-5 gap-3 mb-6">
        <StatBox label="Total Scans" value={stats.total} />
        <StatBox label="Safe" value={stats.safe} variant="success" />
        <StatBox label="Unsafe" value={stats.unsafe} variant="error" />
        <StatBox label="Pending" value={stats.pending} variant="warning" />
        <StatBox label="Errors" value={stats.errors} variant="error" />
      </div>

      <div className="flex items-center gap-2 mb-3">
        <span className="text-sm font-medium">Filter:</span>
        {(['all', 'safe', 'unsafe'] as const).map((f) => (
          <button
            key={f}
            className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setFilter(f)}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted">
              <th className="py-2 px-3">Hash</th>
              <th className="py-2 px-3">Verdict</th>
              <th className="py-2 px-3">NSFW Score</th>
              <th className="py-2 px-3">CSAM Hit</th>
              <th className="py-2 px-3">Reason</th>
              <th className="py-2 px-3">Scanned</th>
            </tr>
          </thead>
          <tbody>
            {filteredScans.map((scan) => (
              <tr key={scan.id} className="border-b hover:bg-surface-hover">
                <td className="py-2 px-3 font-mono text-xs">
                  {scan.image_hash.slice(0, 12)}...
                </td>
                <td className="py-2 px-3">
                  <VerdictBadge verdict={scan.verdict} safe={scan.safe} />
                </td>
                <td className="py-2 px-3">
                  {scan.nsfw_score !== null
                    ? `${(scan.nsfw_score * 100).toFixed(1)}%`
                    : '—'}
                </td>
                <td className="py-2 px-3">
                  {scan.csam_hit ? (
                    <span className="text-error font-medium">YES</span>
                  ) : (
                    <span className="text-muted">No</span>
                  )}
                </td>
                <td className="py-2 px-3 text-muted max-w-xs truncate">
                  {scan.reason ?? '—'}
                </td>
                <td className="py-2 px-3 text-muted text-xs">
                  {new Date(scan.scanned_at).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredScans.length === 0 && (
        <p className="text-muted text-center py-8">No scans found</p>
      )}
    </div>
  )
})

function VerdictBadge({
  verdict,
  safe,
}: {
  verdict: string
  safe: boolean
}) {
  const colors: Record<string, string> = {
    safe: 'badge-success',
    unsafe: 'badge-error',
    pending: 'badge-warning',
    error: 'badge-error',
  }
  return (
    <span className={`badge text-xs ${colors[verdict] ?? 'badge-ghost'}`}>
      {safe ? 'Safe' : verdict === 'unsafe' ? 'Unsafe' : verdict}
    </span>
  )
}

function StatBox({
  label,
  value,
  variant = 'default',
}: {
  label: string
  value: number
  variant?: 'default' | 'success' | 'warning' | 'error'
}) {
  const colors: Record<string, string> = {
    default: 'bg-surface-secondary',
    success: 'bg-success/10 border-success/30',
    warning: 'bg-warning/10 border-warning/30',
    error: 'bg-error/10 border-error/30',
  }
  return (
    <div className={`rounded-lg border p-3 ${colors[variant]}`}>
      <div className="text-xl font-bold">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  )
}
