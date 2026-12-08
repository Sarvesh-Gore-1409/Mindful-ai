import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { env } from '@/config/env';
import { healthKey, useBackendHealth } from '@/hooks/useBackendHealth';
import {
  aiInfoKey,
  aiStatusKey,
  infoKey,
  readinessKey,
  useAiInfo,
  useAiStatus,
  useSystemInfo,
  useSystemReadiness,
} from '@/features/system/hooks/useSystem';
import { normalizeApiError } from '@/services/api/api-error';
import type { ApiResult } from '@/types/api.types';

export function IntegrationPage() {
  const client = useQueryClient();
  const health = useBackendHealth();
  const readiness = useSystemReadiness();
  const info = useSystemInfo();
  const aiStatus = useAiStatus();
  const aiInfo = useAiInfo();
  const [lastReady, setLastReady] = useState<number>();
  const busy =
    health.isFetching ||
    readiness.isFetching ||
    info.isFetching ||
    aiStatus.isFetching ||
    aiInfo.isFetching;

  async function checkReadiness() {
    const result = await readiness.refetch();
    if (result.data?.body.success) setLastReady(result.dataUpdatedAt);
  }

  async function clear() {
    await Promise.all(
      [healthKey, readinessKey, infoKey, aiStatusKey, aiInfoKey].map((queryKey) =>
        client.resetQueries({ queryKey, exact: true }),
      ),
    );
    setLastReady(undefined);
  }

  const updated = Math.max(
    health.dataUpdatedAt,
    readiness.dataUpdatedAt,
    info.dataUpdatedAt,
    health.errorUpdatedAt,
    readiness.errorUpdatedAt,
    info.errorUpdatedAt,
    aiStatus.dataUpdatedAt,
    aiStatus.errorUpdatedAt,
    aiInfo.dataUpdatedAt,
    aiInfo.errorUpdatedAt,
  );
  const readyAt = lastReady ?? (readiness.data?.body.success ? readiness.dataUpdatedAt : undefined);

  return (
    <div className="stack">
      <header className="feature-heading">
        <h1>Integration diagnostics</h1>
        <p>Development checks for React, Spring Boot, MySQL, and the AI service.</p>
      </header>
      <section className="panel stack">
        <h2>Frontend status</h2>
        <p>React is operational · {env.appEnv}</p>
        <p>API base URL: {env.apiBaseUrl}</p>
        <p>
          Last verification:{' '}
          {updated ? new Date(updated).toLocaleString() : 'Awaiting verification'}
        </p>
      </section>
      <section className="panel stack">
        <h2>Connectivity checks</h2>
        <div className="action-row">
          <button className="btn-secondary" disabled={busy} onClick={() => void health.refetch()}>
            Check Backend Health
          </button>
          <button className="btn-secondary" disabled={busy} onClick={() => void checkReadiness()}>
            Check Database Readiness
          </button>
          <button className="btn-secondary" disabled={busy} onClick={() => void info.refetch()}>
            Retrieve System Information
          </button>
          <button
            className="btn-secondary"
            disabled={busy}
            onClick={() => void Promise.all([aiStatus.refetch(), aiInfo.refetch()])}
          >
            Check AI Service
          </button>
          <button
            className="btn-primary"
            disabled={busy}
            onClick={() =>
              void Promise.all([
                health.refetch(),
                checkReadiness(),
                info.refetch(),
                aiStatus.refetch(),
                aiInfo.refetch(),
              ])
            }
          >
            Run All Connectivity Checks
          </button>
          <button className="btn-secondary" disabled={busy} onClick={() => void clear()}>
            Clear Diagnostic Results
          </button>
        </div>
        <p role="status">
          {busy
            ? 'Checking services.'
            : updated
              ? 'Connectivity results updated.'
              : 'Run a check to view the HTTP and response details.'}
        </p>
      </section>
      <div className="card-grid">
        <Result title="Backend Status" result={health.data} error={health.error} />
        <Result
          title="Database Readiness"
          result={readiness.data}
          error={readiness.error}
          note={readyAt ? 'Last ready: ' + new Date(readyAt).toLocaleString() : undefined}
        />
        <Result title="System Information" result={info.data} error={info.error} />
        <Result title="AI Service Status" result={aiStatus.data} error={aiStatus.error} />
        <Result title="AI Service Information" result={aiInfo.data} error={aiInfo.error} />
      </div>
    </div>
  );
}

function Result({
  title,
  result,
  error,
  note,
}: {
  title: string;
  result?: ApiResult<unknown>;
  error: Error | null;
  note?: string;
}) {
  const apiError = error ? normalizeApiError(error) : null;
  const status = apiError?.status ?? result?.httpStatus;
  const duration = apiError?.durationMs ?? result?.durationMs;
  return (
    <section className="panel stack">
      <h2>{title}</h2>
      {status !== undefined && (
        <p>
          HTTP {status} · {duration} ms
        </p>
      )}
      {apiError ? (
        <p>{apiError.message}</p>
      ) : result ? (
        <p>{result.body.message}</p>
      ) : (
        <p>Awaiting verification.</p>
      )}
      {note && <p>{note}</p>}
      {(result || error) && (
        <details>
          <summary>View response</summary>
          <pre className="inset whitespace-pre-wrap break-all">
            {JSON.stringify(
              apiError
                ? {
                    code: apiError.code,
                    status: apiError.status,
                    requestId: apiError.requestId,
                  }
                : result?.body,
              null,
              2,
            )}
          </pre>
        </details>
      )}
    </section>
  );
}
