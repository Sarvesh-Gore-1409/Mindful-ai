import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAccountAccess, useSaveWorkspace, accountError } from '@/features/auth/account-api';
import { useProfile, type Profile } from '@/store/onboarding-preview.store';
import { experienceOptions } from '@/features/onboarding/experience-data';

const modules = [
  ['overview', 'Progress overview'],
  ['shortcuts', 'Quick actions'],
  ['focus', 'Focus and browsing'],
  ['development', 'Learning and milestones'],
] as const;

export function ProfilePage() {
  const profile = useProfile((state) => state.profile);
  const updateProfile = useProfile((state) => state.update);
  const { account } = useAccountAccess();
  const { mutateAsync, isPending, error } = useSaveWorkspace();
  const [edits, setEdits] = useState<Partial<Profile>>({});
  const [notice, setNotice] = useState('');
  const values = { ...profile, ...edits };
  const update = (patch: Partial<Profile>) => {
    setNotice('');
    setEdits({ ...edits, ...patch });
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      if (account.data) {
        const savedProfile = account.data.workspace.profile;
        await mutateAsync({
          section: 'profile',
          value: {
            ...(savedProfile && typeof savedProfile === 'object' ? savedProfile : {}),
            ...values,
          },
        });
      }
      updateProfile(values);
      setEdits({});
      setNotice('Profile preferences saved.');
    } catch {
      /* The mutation error is displayed below. */
    }
  };
  return (
    <div className="stack">
      <header className="workspace-title">
        <h1>My profile</h1>
        <p>Update your personal goals and choose which sections appear on your overview.</p>
      </header>
      <section className="panel stack">
        <h2>{account.data?.name || profile.previewName || 'Guest profile'}</h2>
        {account.data && (
          <p>
            {account.data.email} · {experienceOptions[account.data.experience].title}
          </p>
        )}
        <form className="stack" onSubmit={(event) => void save(event)}>
          <label className="field">
            Personal goal
            <textarea
              value={values.goals}
              maxLength={180}
              onChange={(e) => update({ goals: e.target.value })}
            />
          </label>
          <label className="field">
            Career direction
            <input
              value={values.target}
              maxLength={80}
              onChange={(e) => update({ target: e.target.value })}
            />
          </label>
          <label className="field">
            Daily learning time
            <select
              value={values.duration}
              onChange={(e) => update({ duration: Number(e.target.value) as Profile['duration'] })}
            >
              <option value="15">15 minutes</option>
              <option value="20">20 minutes</option>
              <option value="30">30 minutes</option>
            </select>
          </label>
          <fieldset className="stack">
            <legend>Overview sections</legend>
            {modules.map(([id, label]) => (
              <label key={id} className="choice">
                <input
                  type="checkbox"
                  checked={!values.hiddenModules?.includes(id)}
                  onChange={(event) =>
                    update({
                      hiddenModules: event.target.checked
                        ? (values.hiddenModules ?? []).filter((item) => item !== id)
                        : [...(values.hiddenModules ?? []), id],
                    })
                  }
                />{' '}
                {label}
              </label>
            ))}
          </fieldset>
          <button className="btn-primary self-start" type="submit" disabled={isPending}>
            {isPending ? 'Saving…' : 'Save preferences'}
          </button>
        </form>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{accountError(error)}</p>}
        <Link to="/dashboard/privacy">Privacy and consent</Link>
      </section>
    </div>
  );
}
