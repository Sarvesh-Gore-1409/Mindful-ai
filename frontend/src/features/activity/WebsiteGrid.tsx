import { Globe } from 'lucide-react';
import { accountError } from '@/features/auth/account-api';
import { useWorkspaceSync } from '@/features/auth/workspace-sync';
import { useWellness } from '@/store/wellness-preview.store';

const sites = [
  'ChatGPT',
  'Google Search',
  'YouTube',
  'GitHub',
  'Coursera',
  'GeeksforGeeks',
  'Instagram',
  'Snapchat',
  'TikTok',
  'Facebook',
  'Reddit',
];

export function WebsiteGrid() {
  const { preferences, categorize } = useWellness();
  const sync = useWorkspaceSync();
  const categorized = sites.map((name, index) => ({
    name,
    category: preferences[name] ?? (index < 6 ? 'learning' : 'recreation'),
  }));
  return (
    <div className="stack">
      <p>
        {sync.signedIn
          ? 'Your site labels are saved to your account as focus preferences. Automatic browser blocking requires a connected browser extension.'
          : 'These labels reflect your focus preferences for the demo. They do not enforce browser access. Choose the category that fits how you use each site.'}
      </p>
      {sync.signedIn && sync.pending && <p role="status">Saving website preference…</p>}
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
      {(['learning', 'recreation'] as const).map((category) => (
        <section key={category} className="stack">
          <h2>
            {category === 'learning'
              ? 'Educational / allowed preference'
              : 'Potentially distracting / restricted preference'}
          </h2>
          <div className="card-grid">
            {categorized
              .filter((site) => site.category === category)
              .map(({ name }) => (
                <article className="panel stack" key={name}>
                  <h3>
                    <Globe aria-hidden="true" /> {name}
                  </h3>
                  <p className="eyebrow">
                    {sync.signedIn ? 'Saved' : 'Demo'} ·{' '}
                    {category === 'learning' ? 'Allowed' : 'Restricted'}
                  </p>
                  <label className="field">
                    {name} preference
                    <select
                      id={'website-preference-' + name.replaceAll(' ', '-').toLowerCase()}
                      value={category}
                      disabled={sync.signedIn && sync.pending}
                      onChange={(event) => {
                        const { id, value } = event.currentTarget;
                        const nextCategory = value as typeof category;
                        if (sync.signedIn) void sync.saveSitePreference(name, nextCategory);
                        else categorize(name, nextCategory);
                        window.requestAnimationFrame(() => document.getElementById(id)?.focus());
                      }}
                    >
                      <option value="learning">Educational</option>
                      <option value="recreation">Potentially distracting</option>
                    </select>
                  </label>
                </article>
              ))}
          </div>
          {!categorized.some((site) => site.category === category) && (
            <p>There are no sites in this group.</p>
          )}
        </section>
      ))}
    </div>
  );
}
