import { Link } from 'react-router-dom';
import { diagnosticsEnabled } from '@/config/env';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import { useSystemReadiness } from '@/features/system/hooks/useSystem';

export function BackendConnectionStatus() {
  const health = useBackendHealth(true);
  const readiness = useSystemReadiness(diagnosticsEnabled && health.isSuccess);
  const checking = health.isFetching || readiness.isFetching;
  const databaseUnavailable = readiness.data?.body.success === false;
  const state = checking
    ? 'Checking connection'
    : health.isError
      ? 'Disconnected'
      : databaseUnavailable && health.isSuccess
        ? 'Database unavailable'
        : health.isSuccess
          ? 'Connected'
          : 'Connection unknown';
  const detail = health.isError
    ? health.error.message
    : databaseUnavailable
      ? 'The backend responded, but its database is not ready.'
      : readiness.isError
        ? 'The backend responded. Database readiness could not be verified.'
        : health.isSuccess
          ? 'Backend reachable.'
          : 'Waiting for a verified response.';
  return (
    <section className="panel stack" aria-labelledby="connection-status-title">
      <h2 id="connection-status-title">Service connection</h2>
      <div role="status" className="stack">
        <p
          className={
            checking
              ? ''
              : state === 'Connected'
                ? 'reward-text'
                : health.isError || databaseUnavailable
                  ? 'text-chart-4'
                  : ''
          }
        >
          <strong>● {state}</strong>
        </p>
        {!checking && <p>{detail}</p>}
        {health.data && (
          <p>
            Last successful backend check:{' '}
            <time dateTime={health.data.body.timestamp}>
              {new Date(health.data.body.timestamp).toLocaleString()}
            </time>
          </p>
        )}
      </div>
      <div className="action-row">
        <button
          type="button"
          className="btn-secondary"
          disabled={checking}
          onClick={async () => {
            const result = await health.refetch();
            if (result.isSuccess && diagnosticsEnabled)
              await readiness.refetch({ cancelRefetch: false });
          }}
        >
          {health.isError || readiness.isError || databaseUnavailable
            ? 'Retry connection'
            : 'Check connection'}
        </button>
        {import.meta.env.DEV && diagnosticsEnabled && (
          <Link to="/dev/integration">Integration diagnostics</Link>
        )}
      </div>
    </section>
  );
}
