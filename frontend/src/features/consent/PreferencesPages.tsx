import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PreviewHeading } from '@/components/common/PreviewHeading';
import { accountError } from '@/features/auth/account-api';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { BackendConnectionStatus } from '@/features/system/components/BackendConnectionStatus';
import { experiences, useProfile, type Cohort } from '@/store/onboarding-preview.store';

import { AccountPrivacy } from './AccountPrivacy';

export function SettingsPage() {
  const { profile, update } = useProfile();
  const sync = useWorkspaceSync();
  const [notice, setNotice] = useState('');

  const applySetting = async (patch: Partial<typeof profile>, message: string) => {
    setNotice('');
    if (sync.signedIn) {
      const ok = await sync.saveProfilePatch(patch);
      if (ok) setNotice(message);
    } else {
      update(patch);
    }
  };

  return (
    <div className="stack">
      <PreviewHeading title="User Settings">
        {sync.signedIn
          ? 'Manage preferences saved to your account.'
          : 'Adjust the preferences used in this dashboard preview.'}
      </PreviewHeading>
      <section className="panel stack">
        <h2>Dashboard experience</h2>
        <label className="field">
          Experience
          <select
            value={profile.cohort}
            disabled={sync.signedIn && sync.pending}
            onChange={(event) =>
              void applySetting(
                { cohort: event.target.value as Cohort },
                'Dashboard experience preference saved.',
              )
            }
          >
            {Object.entries(experiences).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="choice">
          <input
            type="checkbox"
            checked={profile.reminders}
            disabled={sync.signedIn && sync.pending}
            onChange={(event) =>
              void applySetting(
                { reminders: event.target.checked },
                'Reminder preference saved.',
              )
            }
          />{' '}
          Prefer voluntary reminders
        </label>
        {sync.signedIn ? (
          <p role="status">
            {sync.pending
              ? 'Saving settings…'
              : notice || 'Preferences are saved to your account.'}
          </p>
        ) : (
          <p>Reminder preference is local to this preview.</p>
        )}
        {sync.signedIn && Boolean(sync.error) && (
          <div className="inset action-row" role="alert">
            <span>{accountError(sync.error)}</span>
            {sync.retryLast && (
              <button
                type="button"
                className="btn-secondary"
                disabled={sync.pending}
                onClick={() => void sync.retryLast?.()}
              >
                Retry save
              </button>
            )}
          </div>
        )}
        <Link to={sync.signedIn ? '/dashboard/profile' : '/onboarding'}>
          {sync.signedIn
            ? 'Edit profile and wellness goals →'
            : 'Edit onboarding and wellness goals →'}
        </Link>
      </section>
      <BackendConnectionStatus />
    </div>
  );
}

export function PrivacyPage() {
  const { account } = useWorkspaceSync();

  return (
    <div className="stack">
      <PreviewHeading title="Privacy & Consent">
        {account
          ? 'Manage browser monitoring, AI sharing, and the data saved to your account.'
          : 'Sign in to manage account privacy. The demo collects no browsing activity.'}
      </PreviewHeading>
      {account ? (
        <AccountPrivacy key={account.email} owner={account.email} />
      ) : (
        <>
          <section className="panel stack">
            <h2>Browser activity and AI preferences</h2>
            <Link to="/extension/link">Manage browser extension connections</Link>
            <fieldset disabled className="stack">
              <legend>Account controls</legend>
              <label className="choice">
                <input type="checkbox" /> Consent to browser monitoring
              </label>
              <label className="choice">
                <input type="checkbox" /> Pause monitoring
              </label>
              <label className="choice">
                <input type="checkbox" /> Share approved context with the AI assistant
              </label>
            </fieldset>
            <Link to="/dashboard/activity">Try local website categorization →</Link>
          </section>
          <section className="panel stack">
            <h2>Manage your data</h2>
            <div className="action-row">
              <button disabled className="btn-secondary">Export personal data</button>
              <button disabled className="btn-secondary">Delete activity data</button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
