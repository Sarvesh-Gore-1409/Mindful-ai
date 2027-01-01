import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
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
import { accountError, accountKey } from '@/features/auth/account-api';
import { resetDashboardPreview, useDemoAccess } from '@/features/auth/dashboard-access';
import { ApiError } from '@/services/api/api-error';
import {
  deletePrivateAccount,
  deletePrivateData,
  downloadPrivateData,
  usePrivacyPreferences,
  useRefreshPrivacyRecords,
  useUpdatePrivacyPreferences,
} from './privacy-api';

type DataSection = 'browsing' | 'conversations';
const actions = {
  browsing: {
    label: 'Delete activity data',
    description:
      'Deletes measured browsing history, manual browsing estimates, and screen-time totals. Your profile, timetable, and detox targets stay available.',
    success: 'Saved screen-time and browsing records cleared.',
  },
  conversations: {
    label: 'Delete conversations',
    description: 'Deletes saved Mochi conversations and chat messages from setup.',
    success: 'Saved conversations cleared.',
  },
} as const;
const domainPattern =
  /^(?=.{1,120}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;

export function AccountPrivacy({ owner }: { owner: string }) {
  const query = usePrivacyPreferences(owner);
  const update = useUpdatePrivacyPreferences(owner);
  const refresh = useRefreshPrivacyRecords();
  const [operation, setOperation] = useState<DataSection | 'export'>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const settings = query.data;
  const busy = update.isPending || Boolean(operation);

  async function save(change: Partial<Omit<NonNullable<typeof settings>, 'revision'>>, success: string) {
    if (!settings || busy) return;
    setError('');
    setNotice('');
    try {
      await update.mutateAsync({ ...settings, ...change });
      setNotice(success);
    } catch (problem) {
      setError(
        problem instanceof ApiError && problem.status === 409
          ? 'Privacy settings changed in another session. Review the latest settings and try again.'
          : accountError(problem),
      );
    }
  }

  async function manage(action: DataSection | 'export') {
    if (busy) return;
    setOperation(action);
    setNotice('');
    setError('');
    try {
      if (action === 'export') {
        await downloadPrivateData();
        setNotice('Exported your saved account data as JSON.');
      } else {
        await deletePrivateData(owner, action);
        await refresh(action);
        setNotice(actions[action].success);
      }
    } catch (problem) {
      setError(accountError(problem));
    } finally {
      setOperation(undefined);
    }
  }

  return (
    <>
      <section className="panel stack">
        <h2>Browser activity and AI preferences</h2>
        <p>Connected browsers need monitoring permission in Chrome. You can pause or withdraw consent here.</p>
        <Link to="/extension/link">Manage browser extension connections</Link>
        {query.isPending && <p role="status">Loading privacy preferences…</p>}
        {query.isError && (
          <div className="inset action-row" role="alert">
            <span>{accountError(query.error)}</span>
            <button type="button" className="btn-secondary" onClick={() => void query.refetch()}>
              Retry
            </button>
          </div>
        )}
        {settings && (
          <>
            <label className="choice">
              <input
                type="checkbox"
                checked={settings.monitoring}
                disabled={busy}
                onChange={(event) => {
                  const monitoring = event.currentTarget.checked;
                  void save({ monitoring, paused: !monitoring }, monitoring ? 'Browser monitoring enabled.' : 'Browser monitoring disabled.');
                }}
              />{' '}
              Consent to browser monitoring
            </label>
            <label className="choice">
              <input
                type="checkbox"
                checked={settings.paused}
                disabled={!settings.monitoring || busy}
                onChange={(event) => {
                  const paused = event.currentTarget.checked;
                  void save({ paused }, paused ? 'Browser monitoring paused.' : 'Browser monitoring resumed.');
                }}
              />{' '}
              Pause monitoring
            </label>
            <label className="choice">
              <input
                type="checkbox"
                checked={settings.shareWithAi}
                disabled={busy}
                onChange={(event) =>
                  void save({ shareWithAi: event.currentTarget.checked }, 'AI sharing preference saved.')
                }
              />{' '}
              Share approved context with the AI assistant
            </label>
            <Exclusions
              key={settings.excludedDomains.join('\n')}
              initial={settings.excludedDomains}
              pending={busy}
              onInvalid={() => {
                setNotice('');
                setError('Enter up to 50 website domains, such as example.com, without a URL path.');
              }}
              onSave={(excludedDomains) => void save({ excludedDomains }, 'Website exclusions saved.')}
            />
          </>
        )}
        <Link to="/dashboard/activity">Manage website categorization preferences →</Link>
      </section>
      <section className="panel stack">
        <h2>Manage your data</h2>
        <div className="action-row">
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={() => void manage('export')}
          >
            Export personal data
          </button>
          {(['browsing', 'conversations'] as const).map((section) => (
            <AlertDialog key={section}>
              <AlertDialogTrigger asChild>
                <button type="button" className="btn-secondary" disabled={busy}>
                  {actions[section].label}
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{actions[section].label}?</AlertDialogTitle>
                  <AlertDialogDescription>{actions[section].description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void manage(section)}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ))}
          <DeleteAccount owner={owner} disabled={busy} />
        </div>
        {busy && <p role="status">{operation === 'export' ? 'Preparing export…' : 'Saving privacy changes…'}</p>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
      </section>
    </>
  );
}

function Exclusions({
  initial,
  pending,
  onInvalid,
  onSave,
}: {
  initial: string[];
  pending: boolean;
  onInvalid: () => void;
  onSave: (domains: string[]) => void;
}) {
  const [value, setValue] = useState(initial.join('\n'));
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        const domains = [...new Set(value.split(/[\n,]+/).map((part) => part.trim().toLowerCase()).filter(Boolean))];
        if (domains.length > 50 || domains.some((domain) => !domainPattern.test(domain))) onInvalid();
        else onSave(domains);
      }}
    >
      <label className="field">
        Website exclusions
        <textarea
          value={value}
          maxLength={6500}
          onChange={(event) => setValue(event.target.value)}
          placeholder="One domain per line"
        />
      </label>
      <button type="submit" className="btn-secondary self-start" disabled={pending}>
        Save exclusions
      </button>
    </form>
  );
}

function DeleteAccount({ owner, disabled }: { owner: string; disabled: boolean }) {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const passwordId = useId();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    if (!password || pending) return;
    setPending(true);
    setError('');
    try {
      await deletePrivateAccount(owner, password);
    } catch (problem) {
      setError(
        problem instanceof ApiError && problem.code === 'INVALID_CURRENT_PASSWORD'
          ? 'The current password was incorrect.'
          : accountError(problem),
      );
      setPending(false);
      return;
    } finally {
      setPassword('');
    }
    await cache.cancelQueries();
    cache.clear();
    cache.setQueryData(accountKey, null);
    useDemoAccess.getState().disable();
    resetDashboardPreview();
    navigate('/login', { replace: true });
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(value) => {
        if (pending) return;
        setOpen(value);
        setPassword('');
        setError('');
      }}
    >
      <AlertDialogTrigger asChild>
        <button type="button" className="btn-secondary" disabled={disabled}>
          Delete account
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form className="stack" onSubmit={(event) => { event.preventDefault(); void remove(); }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes your MindfulStep account and its saved data and signs you out. Enter your current password to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="field" htmlFor={passwordId}>
            Current password
            <input
              id={passwordId}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete="current-password"
              maxLength={72}
              required
              disabled={pending}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={pending}>Cancel</AlertDialogCancel>
            <button className="btn-primary" type="submit" disabled={pending || !password}>
              {pending ? 'Deleting account…' : 'Delete account permanently'}
            </button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
