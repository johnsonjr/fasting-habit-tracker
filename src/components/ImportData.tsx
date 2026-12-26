import { useRef, useState, type ChangeEvent } from 'react'
import { parseImport, type ImportResult } from '../utils/importData'
import type { AppState } from '../types'
import ImportPreview from './ImportPreview'

interface Props {
  onImport: (state: AppState) => void
  onDownloadCurrent: () => void
}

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
      {result?.ok && (
        <ImportPreview title="Import data" summary={result.summary} onDownloadCurrent={onDownloadCurrent}
          onConfirm={() => { onImport(result.state); setResult(null) }} onCancel={() => setResult(null)} />
      )}
      {result && !result.ok && (
        <div className="import-panel card" role="dialog" aria-labelledby="import-heading">
          <h2 id="import-heading">Import data</h2>
          <p>{result.error} Nothing was changed.</p>
          <div className="panel-actions"><button className="button secondary compact" onClick={() => setResult(null)}>Close</button></div>
        </div>
      )}
    </>
  )
}
