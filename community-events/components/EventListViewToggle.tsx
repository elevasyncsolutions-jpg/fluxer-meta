import type { EventListViewMode } from '../types'
import { saveListViewMode } from '../api'

interface EventListViewToggleProps {
  mode: EventListViewMode
  onChange: (mode: EventListViewMode) => void
}

export function EventListViewToggle({ mode, onChange }: EventListViewToggleProps) {
  const handleChange = (newMode: EventListViewMode) => {
    onChange(newMode)
    saveListViewMode(newMode)
  }

  return (
    <div className="view-toggle flex items-center border rounded-lg overflow-hidden" role="radiogroup" aria-label="View mode">
      <button
        className={`px-3 py-1.5 text-sm ${
          mode === 'list'
            ? 'bg-primary text-on-primary font-medium'
            : 'bg-transparent text-muted hover:text-foreground'
        }`}
        onClick={() => handleChange('list')}
        role="radio"
        aria-checked={mode === 'list'}
        aria-label="List view"
      >
        ☰ List
      </button>
      <button
        className={`px-3 py-1.5 text-sm ${
          mode === 'grid'
            ? 'bg-primary text-on-primary font-medium'
            : 'bg-transparent text-muted hover:text-foreground'
        }`}
        onClick={() => handleChange('grid')}
        role="radio"
        aria-checked={mode === 'grid'}
        aria-label="Grid view"
      >
        ▦ Grid
      </button>
    </div>
  )
}
