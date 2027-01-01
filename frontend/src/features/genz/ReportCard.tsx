import { useRef, useState } from 'react';
import { downloadReport, type Report } from './reportExport';

export function ReportCard({
  report,
  browsingMinutes,
}: {
  report: Report;
  browsingMinutes?: number;
}) {
  const preview = useRef<HTMLDetailsElement>(null);
  const [includeName, setIncludeName] = useState(false);
  const [includeUsage, setIncludeUsage] = useState(false);
  const [notice, setNotice] = useState('');
  const prepared: Report = {
    ...report,
    name: includeName ? report.name : undefined,
    rows:
      includeUsage && browsingMinutes !== undefined
        ? [...report.rows, ['Estimated recreational browsing', browsingMinutes + ' min']]
        : report.rows,
  };
  function exportFile(format: 'png' | 'pdf') {
    setNotice('');
    void downloadReport(prepared, format).catch(() =>
      setNotice('Could not create the report. Try Print report instead.'),
    );
  }
  return (
    <section className="panel stack report-controls">
      <h2>Export a growth report</h2>
      <div className="workspace-actions">
        <label>
          <input
            type="checkbox"
            checked={includeName}
            onChange={(event) => setIncludeName(event.target.checked)}
          />{' '}
          Include my display name
        </label>
        <label>
          <input
            type="checkbox"
            checked={includeUsage}
            disabled={browsingMinutes === undefined}
            onChange={(event) => setIncludeUsage(event.target.checked)}
          />{' '}
          Include estimated recreational browsing
        </label>
      </div>
      <details ref={preview} className="growth-report-preview">
        <summary>View report</summary>
        <article className="growth-report stack">
          <p>MindfulStep AI</p>
          <h3>My growth report</h3>
          <p>
            {prepared.period}
            {prepared.name ? ' · ' + prepared.name : ''}
          </p>
          <p>{prepared.summary}</p>
          <dl>
            {prepared.rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </article>
      </details>
      <div className="workspace-actions">
        <button type="button" className="btn-primary" onClick={() => exportFile('png')}>
          Download PNG
        </button>
        <button type="button" className="btn-secondary" onClick={() => exportFile('pdf')}>
          Download PDF
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            if (preview.current) preview.current.open = true;
            window.print();
          }}
        >
          Print report
        </button>
      </div>
      {notice && <p role="alert">{notice}</p>}
    </section>
  );
}
