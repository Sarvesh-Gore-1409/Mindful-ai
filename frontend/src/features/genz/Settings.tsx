import { Link } from 'react-router-dom';
import { BackendConnectionStatus } from '@/features/system/components/BackendConnectionStatus';
import { accountError } from '@/features/auth/account-api';
import { useGenZWorkspace } from './useGenZWorkspace';
import { MochiAvatarSettings } from './mochi/MochiChat';

export function GenZSettings() {
  const workspace = useGenZWorkspace();
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <h1>
          Your <em>settings.</em>
        </h1>
      </header>
      <section className="panel stack">
        <h2>Voluntary reminders</h2>
        <label className="choice">
          <input
            type="checkbox"
            checked={workspace.profile.reminders}
            disabled={workspace.pending}
            onChange={(e) =>
              void workspace
                .save(workspace.journey, { reminders: e.target.checked })
                .catch(() => undefined)
            }
          />{' '}
          Prefer voluntary wellness reminders
        </label>
        <p>
          Show a reminder in the dashboard up to ten minutes before a scheduled activity starts.
        </p>
        <div className="workspace-actions">
          <Link to="/dashboard/profile">Edit my profile</Link>
          <Link to="/dashboard/assistant?setup=1">Companion setup and appearance</Link>
          <Link to="/dashboard/privacy">Review privacy preferences</Link>
        </div>
        {workspace.error && <p role="alert">{accountError(workspace.error)}</p>}
      </section>
      <MochiAvatarSettings />
      <BackendConnectionStatus />
    </div>
  );
}
