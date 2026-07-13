import { observer } from 'mobx-react-lite'
import { useState, useEffect } from 'react'
import type { ScannerConfig } from '../types'
import { getScannerConfig, updateScannerConfig } from '../api'
import { ScannerDashboard } from '../components/ScannerDashboard'

export const ScannerConfigPanel = observer(function ScannerConfigPanel() {
  const [config, setConfig] = useState<ScannerConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const [nsfwThreshold, setNsfwThreshold] = useState(0.85)
  const [csamEnabled, setCsamEnabled] = useState(true)
  const [allowedMimeTypes, setAllowedMimeTypes] = useState('')
  const [maxSizeMb, setMaxSizeMb] = useState(10)
  const [notifyOnFlag, setNotifyOnFlag] = useState(true)
  const [autoRemove, setAutoRemove] = useState(false)

  useEffect(() => {
    getScannerConfig()
      .then((cfg) => {
        setConfig(cfg)
        setNsfwThreshold(cfg.nsfw_threshold)
        setCsamEnabled(cfg.csam_enabled)
        setAllowedMimeTypes(cfg.allowed_mime_types.join(', '))
        setMaxSizeMb(cfg.max_image_size_bytes / 1048576)
        setNotifyOnFlag(cfg.notify_on_flag)
        setAutoRemove(cfg.auto_remove_flagged)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setMessage(null)

    const mimeTypes = allowedMimeTypes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    try {
      const updated = await updateScannerConfig({
        nsfw_threshold: nsfwThreshold,
        csam_enabled: csamEnabled,
        allowed_mime_types: mimeTypes,
        max_image_size_bytes: maxSizeMb * 1048576,
        notify_on_flag: notifyOnFlag,
        auto_remove_flagged: autoRemove,
      })
      setConfig(updated)
      setMessage({ type: 'success', text: 'Scanner configuration updated.' })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message ?? 'Failed to save config.' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <span className="loading-spinner text-muted" />
      </div>
    )
  }

  return (
    <div className="admin-scanner-config">
      <div className="panel-header mb-6">
        <h1 className="text-2xl font-bold">Scanner Configuration</h1>
        <p className="text-sm text-muted">
          Configure NSFW and CSAM image scanning for event image uploads.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="config-form border rounded-lg p-6 space-y-4">
          <h2 className="text-lg font-semibold">Scanning Settings</h2>

          {message && (
            <div
              className={`alert ${
                message.type === 'success' ? 'alert-success' : 'alert-error'
              }`}
            >
              {message.text}
            </div>
          )}

          <div className="form-group">
            <label className="label">
              NSFW Threshold: {(nsfwThreshold * 100).toFixed(0)}%
            </label>
            <input
              className="input"
              type="range"
              min={0}
              max={100}
              value={Math.round(nsfwThreshold * 100)}
              onChange={(e) => setNsfwThreshold(parseInt(e.target.value) / 100)}
            />
            <p className="text-xs text-muted mt-1">
              Images with NSFW score above this threshold are flagged.
            </p>
          </div>

          <div className="form-group flex items-center gap-3">
            <label className="label mb-0" htmlFor="csam-enabled">
              CSAM Scanning
            </label>
            <input
              id="csam-enabled"
              type="checkbox"
              className="toggle"
              checked={csamEnabled}
              onChange={(e) => setCsamEnabled(e.target.checked)}
            />
          </div>

          <div className="form-group">
            <label className="label">Allowed MIME Types</label>
            <input
              className="input"
              type="text"
              value={allowedMimeTypes}
              onChange={(e) => setAllowedMimeTypes(e.target.value)}
              placeholder="image/jpeg, image/png, image/webp"
            />
            <p className="text-xs text-muted mt-1">
              Comma-separated list of allowed MIME types.
            </p>
          </div>

          <div className="form-group">
            <label className="label">Max Image Size: {maxSizeMb} MB</label>
            <input
              className="input"
              type="range"
              min={1}
              max={50}
              value={maxSizeMb}
              onChange={(e) => setMaxSizeMb(parseInt(e.target.value))}
            />
          </div>

          <div className="form-group flex items-center gap-3">
            <label className="label mb-0" htmlFor="notify-flag">
              Notify on flag
            </label>
            <input
              id="notify-flag"
              type="checkbox"
              className="toggle"
              checked={notifyOnFlag}
              onChange={(e) => setNotifyOnFlag(e.target.checked)}
            />
          </div>

          <div className="form-group flex items-center gap-3">
            <label className="label mb-0" htmlFor="auto-remove">
              Auto-remove flagged images
            </label>
            <input
              id="auto-remove"
              type="checkbox"
              className="toggle"
              checked={autoRemove}
              onChange={(e) => setAutoRemove(e.target.checked)}
            />
          </div>

          <button
            className="btn btn-primary w-full"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>

          {config && (
            <p className="text-xs text-muted text-center">
              Last updated: {new Date(config.updated_at).toLocaleString()}
            </p>
          )}
        </div>

        <div className="scanner-preview">
          <ScannerDashboard />
        </div>
      </div>
    </div>
  )
})
