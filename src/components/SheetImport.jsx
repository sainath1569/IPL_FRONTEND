import { useRef, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, XCircle } from 'lucide-react';
import { readSheet } from '../lib/excel.js';
import { Alert, Button, Modal } from './ui.jsx';

/**
 * Reusable "upload an Excel sheet" modal.
 * - parseRow(row) → { value, errors: string[] }
 * - columns: [{ header, render(value) }] for the preview table
 * - onConfirm(values, rowNumbers) → { created?, updated?, matched?, skipped?: [{ index, reason }] } (index into values)
 * - onTemplate(): downloads a ready-to-fill file
 */
export default function SheetImport({ open, onClose, title, intro, guide, parseRow, columns, onConfirm, onTemplate, confirmLabel = (n) => `Import ${n} row${n === 1 ? '' : 's'}`, maxRows = 2000 }) {
  const input = useRef(null);
  const [rows, setRows] = useState(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState(null);
  const [over, setOver] = useState(false);

  const reset = () => { setRows(null); setFileName(''); setError(''); setResult(null); };
  const close = () => { reset(); onClose(); };

  const readFile = async (file) => {
    if (!file) return;
    reset();
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) { setError('Choose an Excel (.xlsx, .xls) or CSV file.'); return; }
    setFileName(file.name);
    setReading(true);
    try {
      const { rows: raw } = await readSheet(file);
      if (!raw.length) { setError('The sheet has no rows. Keep the column names in the first row and put one entry per row below.'); return; }
      if (raw.length > maxRows) { setError(`The sheet has ${raw.length} rows. Upload at most ${maxRows} at a time.`); return; }
      setRows(raw.map((r) => ({ ...parseRow(r), row: r.__row })));
    } catch (e) {
      setError(`Could not read the file: ${e.message}`);
    } finally {
      setReading(false);
    }
  };

  const valid = rows?.filter((r) => !r.errors.length) || [];
  const bad = rows ? rows.length - valid.length : 0;

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await onConfirm(valid.map((r) => r.value), valid.map((r) => r.row));
      setResult({ ...res, rowNumbers: valid.map((r) => r.row), invalid: bad });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const summaryParts = result && [
    result.created ? `${result.created} added` : null,
    result.updated ? `${result.updated} updated` : null,
    result.matched ? `${result.matched} matched` : null,
  ].filter(Boolean);

  return (
    <Modal open={open} onClose={close} wide title={title}
      footer={result ? <Button variant="primary" onClick={close}>Done</Button> : (
        <>
          <Button variant="ghost" onClick={close}>Cancel</Button>
          {rows && <Button variant="primary" loading={busy} disabled={!valid.length} onClick={confirm}>{confirmLabel(valid.length)}</Button>}
        </>
      )}>
      {result ? (
        <div className="stack">
          <Alert kind="success">{summaryParts.length ? summaryParts.join(', ') : 'Nothing changed'}.</Alert>
          {(result.skipped?.length > 0 || result.invalid > 0) && (
            <div className="stack" style={{ gap: 6 }}>
              <strong className="small">Skipped</strong>
              <ul className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
                {result.invalid > 0 && <li>{result.invalid} row{result.invalid === 1 ? '' : 's'} with problems in the sheet</li>}
                {(result.skipped || []).slice(0, 30).map((s, i) => <li key={i}>Row {result.rowNumbers[s.index] ?? s.index + 2}: {s.reason}</li>)}
              </ul>
            </div>
          )}
          {result.photoFailed?.length > 0 && (
            <div className="stack" style={{ gap: 6 }}>
              <strong className="small">Photo links that could not be saved (the link is kept as it is)</strong>
              <ul className="small muted" style={{ margin: 0, paddingLeft: 18 }}>
                {result.photoFailed.slice(0, 30).map((s, i) => <li key={i}>Row {result.rowNumbers[s.index] ?? s.index + 2}: {s.reason.replace(/^photo not saved: /, '')}</li>)}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="stack">
          {intro && <div className="help">{intro}</div>}
          {onTemplate && <div className="row wrap" style={{ gap: 10 }}><Button size="sm" variant="outline" onClick={onTemplate}><Download />Download a template</Button><span className="small muted">It has example rows and a “How to fill” sheet. Fill the first sheet and upload it here.</span></div>}
          <Alert>{error}</Alert>
          <div className={`dropzone ${over ? 'over' : ''}`} role="button" tabIndex={0}
            onClick={() => input.current?.click()}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); readFile(e.dataTransfer.files?.[0]); }}>
            <FileSpreadsheet />
            <strong>{reading ? 'Reading…' : fileName || 'Choose an Excel or CSV file, or drop it here'}</strong>
            <span className="small">{fileName ? 'Choose another file to replace it' : '.xlsx, .xls or .csv'}</span>
          </div>
          <input ref={input} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
          {guide && (
            <details className="sheet-guide" open={!rows && !fileName}>
              <summary>What goes in each column</summary>
              <table className="table">
                <thead><tr><th>Column</th><th>Needed?</th><th>What to write</th><th>Example</th></tr></thead>
                <tbody>
                  {guide.map(([col, need, what, ex]) => (
                    <tr key={col}><td><strong>{col}</strong></td><td className={`small ${need === 'Required' ? 'sheet-req' : 'muted'}`}>{need}</td><td className="small">{what}</td><td className="small muted">{ex}</td></tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
          {rows && (
            <>
              <div className="row wrap small">
                <span className="badge badge-green"><CheckCircle2 size={13} />{valid.length} ready</span>
                {bad > 0 && <span className="badge badge-red"><XCircle size={13} />{bad} with problems</span>}
              </div>
              {bad > 0 && <Alert kind="warn">Rows with problems are skipped. Fix these rows in Excel and upload again, or import the ready rows now.</Alert>}
              <div className="csv-preview">
                <table className="table">
                  <thead><tr><th>Row</th>{columns.map((c) => <th key={c.header}>{c.header}</th>)}<th>Check</th></tr></thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i} className={r.errors.length ? 'row-bad' : ''}>
                        <td className="muted">{r.row}</td>
                        {columns.map((c) => <td key={c.header}>{c.render(r.value)}</td>)}
                        <td className="small">{r.errors.length ? <span style={{ color: 'var(--red)' }}>{r.errors.join('; ')}</span> : <span className="green">✓</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
