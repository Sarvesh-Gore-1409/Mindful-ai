import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { accountError } from '@/features/auth/account-api';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { AccountPrivacy } from '@/features/consent/AccountPrivacy';
import { useWorkspace } from '@/features/auth/workspace';
import { baseBrowsing, browsingSchema } from '@/features/workspace/browsing';
import { initialJourney, type Journey } from './journey';
import { useGenZWorkspace } from './useGenZWorkspace';

export function GenZPrivacy() {
  const { account } = useWorkspaceSync();
  const workspace = useGenZWorkspace();
  const browsing = useWorkspace('browsing', browsingSchema, {
    ...baseBrowsing,
    target: workspace.profile.reduction,
  });
  const defaults = { consent: false, paused: true, excluded: [] };
  const privacy = workspace.journey.privacy ?? defaults;
  const [excluded, setExcluded] = useState(privacy.excluded.join('\n'));
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const save = async (next: NonNullable<Journey['privacy']>) => {
    try {
      await workspace.save({ ...workspace.journey, privacy: next });
      setNotice('Privacy preferences saved.');
      setError('');
    } catch (problem) {
      setError(accountError(problem));
    }
  };
  const clear = async (kind: 'setup' | 'estimates') => {
    try {
      if (kind === 'setup')
        await workspace.save({
          ...initialJourney,
          privacy,
          appearance: workspace.journey.appearance,
          chat: workspace.journey.chat,
          careerNotes: workspace.journey.careerNotes,
          concepts: workspace.journey.concepts,
        });
      else await browsing.save({ ...browsing.value, estimates: {}, apps: [] });
      setNotice(
        kind === 'setup' ? 'Saved setup answers cleared.' : 'Manual screen-time estimates cleared.',
      );
      setError('');
    } catch (problem) {
      setError(accountError(problem));
    }
  };
  return (
    <div className="genz-dashboard">
      <header className="genz-masthead">
        <h1>
          Privacy and <em>consent.</em>
        </h1>
      </header>
      {account ? <AccountPrivacy key={account.email} owner={account.email} /> : (
      <section className="panel stack">
        <h2>Browser monitoring preferences</h2>
        <p>
          These preferences preview the controls available when you sign in.
        </p>
        <Link to="/extension/link">Manage browser extension connections</Link>
        <label className="choice">
          <input
            type="checkbox"
            checked={privacy.consent}
            disabled={workspace.pending}
            onChange={(e) => void save({ ...privacy, consent: e.target.checked, paused: true })}
          />{' '}
          Allow a connected browser extension to record domain and active time
        </label>
        <button
          type="button"
          className="btn-secondary self-start"
          disabled={!privacy.consent || workspace.pending}
          onClick={() => void save({ ...privacy, paused: !privacy.paused })}
        >
          {privacy.paused ? 'Allow tracking when connected' : 'Pause tracking preference'}
        </button>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const list = [
              ...new Set(
                excluded
                  .split(/[\n,]+/)
                  .map((value) => value.trim().toLowerCase())
                  .filter(Boolean),
              ),
            ];
            if (
              list.length > 30 ||
              list.some(
                (domain) =>
                  domain.length > 200 ||
                  !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain),
              )
            ) {
              setError('Enter up to 30 website domains, such as example.com, one per line.');
              return;
            }
            void save({ ...privacy, excluded: list });
          }}
        >
          <label className="field">
            Website exclusions
            <textarea
              value={excluded}
              maxLength={2000}
              onChange={(e) => setExcluded(e.target.value)}
              placeholder="One domain per line"
            />
          </label>
          <button className="btn-primary self-start" type="submit" disabled={workspace.pending}>
            Save exclusions
          </button>
        </form>
      </section>
      )}
      <section className="panel stack">
        <h2>Saved setup and manual estimates</h2>
        <div className="workspace-actions">
          <DeleteData
            label="Delete saved setup answers"
            description="Your career goal and approved timetable will remain available."
            onDelete={() => void clear('setup')}
          />
          <DeleteData
            label="Delete manual screen-time estimates"
            description="Clears your recorded estimates. Your browsing target stays available."
            onDelete={() => void clear('estimates')}
          />
        </div>
        <Link to="/dashboard/assistant?setup=1">Review my setup answers</Link>
      </section>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}

function DeleteData({
  label,
  description,
  onDelete,
}: {
  label: string;
  description: string;
  onDelete: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button className="btn-secondary" type="button">
          {label}
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{label}?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
