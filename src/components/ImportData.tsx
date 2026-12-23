import { useRef, useState, type ChangeEvent } from 'react'
import { parseImport, type ImportResult } from '../utils/importData'
import type { AppState } from '../types'
import { formatDate } from '../utils/dates'

interface Props {
  onImport: (state: AppState) => void
  onDownloadCurrent: () => void
}

const day = (key: string) => formatDate(key, { year: 'numeric', month: 'short', day: 'numeric' })

export default function ImportData({ onImport, onDownloadCurrent }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Reset so that choosing the same file again still fires a change.
    event.target.value = ''
    if (file) setResult(parseImport(await file.text()))
  }

  return (
    <>
      <button className="button secondary compact" onClick={() => input.current?.click()}>Import JSON</button>
      <input ref={input} className="sr-only" type="file" accept="application/json,.json" aria-label="Import file" tabIndex={-1} onChange={choose} />
      {result && (
        <div className="import-panel card" role="dialog" aria-labelledby="import-heading">
          <h2 id="import-heading">Import data</h2>
          {result.ok ? (
            <>
              <p>{result.summary.habits} habits, {result.summary.checkins} check-ins, {result.summary.fasts} fasts
                {result.summary.firstDay && result.summary.lastDay && `, ${day(result.summary.firstDay)} to ${day(result.summary.lastDay)}`}.</p>
              {result.summary.skipped > 0 && <p>{result.summary.skipped} unreadable records will be skipped.</p>}
              <p><strong>This replaces everything now in the app.</strong></p>
              <div className="panel-actions">
                <button className="button secondary compact" onClick={onDownloadCurrent}>Download current data first</button>
                <button className="button compact" onClick={() => { onImport(result.state); setResult(null) }}>Replace my data</button>
                <button className="text-button" onClick={() => setResult(null)}>Cancel</button>
              </div>
            </>
          ) : (
            <>
              <p>{result.error} Nothing was changed.</p>
              <div className="panel-actions"><button className="button secondary compact" onClick={() => setResult(null)}>Close</button></div>
            </>
          )}
        </div>
      )}
    </>
  )
}
