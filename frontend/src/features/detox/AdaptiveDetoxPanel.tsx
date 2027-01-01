import { Link } from 'react-router-dom';
import { accountError, type Account } from '@/features/auth/account-api';
import { usePrivacyPreferences } from '@/features/consent/privacy-api';
import { useDetox } from './detox-api';

const stages = [
  'Awareness and baseline monitoring',
  'Gradual recreational screen-time reduction',
  'Healthy habit formation',
] as const;

const minuteLabel = (value?: number | null) => (value == null ? '—' : `${value} min`);

export function AdaptiveDetoxPanel({
  account,
  compact = false,
}: {
  account: Account;
  compact?: boolean;
}) {
  const { query, update, suggest } = useDetox(account.email);
  const status = query.data;
  const currentPlan = status?.plan;
  const shareWithAi = usePrivacyPreferences(account.email).data?.shareWithAi === true;
  const advice = status?.monitoring ? suggest.data?.suggestion : undefined;
  const showProposal =
    status?.monitoring &&
    (!currentPlan || currentPlan.completed) &&
    status.proposedTargets.length === stages.length;

  return (
    <section className="panel stack">
      <h2>{compact ? 'Daily detox target' : 'Three-week digital detox plan'}</h2>
      {query.isPending && <p role="status">Loading your detox plan…</p>}
      {query.isError && (
        <div className="inset action-row" role="alert">
          <span>{accountError(query.error)}</span>
          <button className="btn-secondary" type="button" onClick={() => void query.refetch()}>
            Retry
          </button>
        </div>
      )}
      {status && (
        <>
          {!status.monitoring && (
            <p>
              Enable browser monitoring in the Chrome extension or review{' '}
              <Link to="/dashboard/privacy">privacy settings</Link> to resume measurements.
            </p>
          )}
          {currentPlan && (
            <p role="status">
              {currentPlan.completed ? 'Plan complete' : `Week ${currentPlan.week} in progress`}
              {' · Started '}
              <time dateTime={currentPlan.startDate}>{currentPlan.startDate}</time>
              {currentPlan.paused && !currentPlan.completed && ' · Reminders paused'}
            </p>
          )}
          <dl className="card-grid">
            <div>
              <dt>Today’s target</dt>
              <dd>{minuteLabel(status.today.targetMinutes)}</dd>
            </div>
            <div>
              <dt>Measured recreational browsing today</dt>
              <dd>{minuteLabel(status.today.actualMinutes)}</dd>
            </div>
            <div>
              <dt>Remaining today</dt>
              <dd>{minuteLabel(status.today.remainingMinutes)}</dd>
            </div>
          </dl>
          {status.monitoring && status.today.actualMinutes == null && (
            <p>No active browsing measured today.</p>
          )}
          {!compact && (
            <>
              <p>
                {status.baselineMinutes == null
                  ? 'Your first saved browser activity will start building your baseline.'
                  : `Your measured baseline is ${status.baselineMinutes} minutes of recreational browsing per observed day (${status.observedDays} ${status.observedDays === 1 ? 'day' : 'days'}).`}
              </p>
              <div className="workspace-table">
                <table>
                  <caption className="sr-only">Daily targets and weekly progress</caption>
                  <thead>
                    <tr>
                      <th scope="col">Stage</th>
                      <th scope="col">{currentPlan ? 'Daily target' : 'Proposed daily target'}</th>
                      <th scope="col">Measured progress</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stages.map((stage, index) => {
                      const week = status.weeks.find((entry) => entry.week === index + 1);
                      const target = currentPlan?.targets[index] ?? status.proposedTargets[index];
                      return (
                        <tr key={stage}>
                          <th scope="row">
                            Week {index + 1} · {stage}
                          </th>
                          <td>{minuteLabel(target)}</td>
                          <td>
                            {week?.reportedDays
                              ? `${week.daysWithinTarget} of ${week.reportedDays} measured days within target · ${week.actualMinutes} min total`
                              : 'No measured days yet'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {showProposal && (
                <>
                  {currentPlan?.completed && (
                    <p>
                      Proposed daily targets for a new plan ·{' '}
                      {status.proposedTargets.map(minuteLabel).join(' / ')}
                    </p>
                  )}
                  <button
                    className="btn-primary self-start"
                    type="button"
                    disabled={update.isPending}
                    onClick={() => update.mutate({ targets: status.proposedTargets })}
                  >
                    {update.isPending ? 'Approving…' : 'Approve these targets'}
                  </button>
                </>
              )}
              {currentPlan && !currentPlan.completed && (
                <button
                  className="btn-secondary self-start"
                  type="button"
                  disabled={update.isPending || (currentPlan.paused && !status.monitoring)}
                  onClick={() => update.mutate({ paused: !currentPlan.paused })}
                >
                  {currentPlan.paused ? 'Resume reminders' : 'Pause reminders'}
                </button>
              )}
              {update.isError && <p role="alert">{accountError(update.error)}</p>}
              {status.distractionHours.length > 0 && (
                <p>
                  Times with the most recreational browsing ({status.timezone}) ·{' '}
                  {status.distractionHours.join(', ')}
                </p>
              )}
              <p>Learning completions · {status.learningCompletions}</p>
              {(advice || status.suggestion) && (
                <p className="inset" role="status">
                  {advice || status.suggestion}
                </p>
              )}
              {status.monitoring && status.baselineMinutes != null && (
                shareWithAi ? (
                  <button className="btn-secondary self-start" type="button"
                    disabled={suggest.isPending} onClick={() => suggest.mutate()}>
                    {suggest.isPending ? 'Asking Mochi…' : 'Ask Mochi for a personalized suggestion'}
                  </button>
                ) : (
                  <Link to="/dashboard/privacy">Manage AI sharing for personalized suggestions</Link>
                )
              )}
              {suggest.isError && <p role="alert">{accountError(suggest.error)}</p>}
              <div className="workspace-actions">
                <Link to="/dashboard/timetable">Return to study</Link>
                <Link to="/dashboard/chatbot">Ask Mochi for help</Link>
                <Link to="/dashboard/offline">Take an offline break</Link>
              </div>
            </>
          )}
        </>
      )}
      {compact && <Link to="/dashboard/detox">Open detox plan →</Link>}
    </section>
  );
}
