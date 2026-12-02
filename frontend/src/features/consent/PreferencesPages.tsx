import { Link } from 'react-router-dom';
import { PreviewHeading } from '@/components/common/PreviewHeading';
import { BackendConnectionStatus } from '@/features/system/components/BackendConnectionStatus';
import { experiences, useProfile, type Cohort } from '@/store/onboarding-preview.store';

export function SettingsPage() {
  const { profile, update } = useProfile();
  return (
    <div className="stack">
      <PreviewHeading title="User Settings">
        Adjust the preferences used in this dashboard preview.
      </PreviewHeading>
      <section className="panel stack">
        <h2>Dashboard experience</h2>
        <label className="field">
          Experience
          <select
            value={profile.cohort}
            onChange={(event) => update({ cohort: event.target.value as Cohort })}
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
            onChange={(event) => update({ reminders: event.target.checked })}
          />{' '}
          Prefer voluntary reminders
        </label>
        <p>Reminder preference is local to this preview.</p>
        <Link to="/onboarding">Edit onboarding and wellness goals →</Link>
      </section>
      <BackendConnectionStatus />
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="stack">
      <PreviewHeading title="Privacy & Consent">
        These disabled controls show the planned privacy experience. The demo collects no browsing
        activity.
      </PreviewHeading>
      <section className="panel stack">
        <h2>Browser activity and AI preferences</h2>
        <fieldset disabled className="stack">
          <legend>Planned controls</legend>
          <label className="choice">
            <input type="checkbox" /> Consent to browser monitoring
          </label>
          <label className="choice">
            <input type="checkbox" /> Collect activity duration
          </label>
          <label className="choice">
            <input type="checkbox" /> Pause monitoring
          </label>
          <label className="choice">
            <input type="checkbox" /> Share approved context with the AI assistant
          </label>
          <label className="field">
            Data retention
            <select defaultValue="30">
              <option>30</option>
              <option>90</option>
            </select>{' '}
            days
          </label>
        </fieldset>
        <Link to="/dashboard/activity">Try local website categorization →</Link>
      </section>
      <section className="panel stack">
        <h2>Manage your data</h2>
        <div className="action-row">
          <button disabled className="btn-secondary">
            Export activity data
          </button>
          <button disabled className="btn-secondary">
            Delete activity data
          </button>
        </div>
      </section>
    </div>
  );
}
