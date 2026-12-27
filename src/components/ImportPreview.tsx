import { useEffect, useRef } from 'react'
import type { ImportSummary } from '../utils/importData'
import { formatDate } from '../utils/dates'

interface Props {
  title: string
  summary: ImportSummary
  onConfirm: () => void
  onCancel: () => void
  onDownloadCurrent: () => void
  // Show in the page, next to what opened it, instead of floating under the header.
  inline?: boolean
}

const day = (key: string) => formatDate(key, { year: 'numeric', month: 'short', day: 'numeric' })

// What is about to replace the data in the app, with a way out.
export default function ImportPreview({ title, summary, onConfirm, onCancel, onDownloadCurrent, inline = false }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  // Focusing also scrolls the panel into view.
  useEffect(() => { if (inline) panel.current?.focus() }, [inline])

  return (
    <div ref={panel} tabIndex={-1} className={`import-panel card${inline ? ' inline' : ''}`} role="dialog" aria-labelledby="import-heading">
      <h2 id="import-heading">{title}</h2>
      <p>{summary.habits} habits, {summary.checkins} check-ins, {summary.fasts} fasts
        {summary.firstDay && summary.lastDay && `, ${day(summary.firstDay)} to ${day(summary.lastDay)}`}.</p>
      {summary.skipped > 0 && <p>{summary.skipped} unreadable records will be skipped.</p>}
      <p><strong>This replaces everything now in the app.</strong></p>
      <div className="panel-actions">
        <button type="button" className="button secondary compact" onClick={onDownloadCurrent}>Download current data first</button>
        <button type="button" className="button compact" onClick={onConfirm}>Replace my data</button>
        <button type="button" className="text-button" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}
