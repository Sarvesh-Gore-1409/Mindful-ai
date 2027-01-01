import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { z } from 'zod';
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
import { useAccountAccess, writeWithSession } from '@/features/auth/account-api';
import { experienceOptions, experienceIds } from '@/features/onboarding/experience-data';
import { ApiError } from '@/services/api/api-error';
import { apiClient } from '@/services/api/client';

const count = z.number().int().nonnegative();
const experience = z.enum(experienceIds);
const service = z.enum(['UP', 'DOWN', 'UNKNOWN']);
const member = z.object({
  id: z.string().regex(/^[1-9]\d*$/),
  name: z.string(),
  experience,
  active: z.boolean(),
  role: z.enum(['USER', 'ADMIN']),
});
const overview = z.object({
  accounts: z
    .object({
      registered: count,
      active: count,
      inactive: count,
      cohorts: z.array(z.object({ experience, registered: count, active: count })),
    })
    .nullish(),
  usage: z
    .object({
      from: z.iso.date(),
      through: z.iso.date(),
      reportedBrowserMs: count,
      verifiedFocusSessions: count,
      gameRounds: count,
    })
    .nullish(),
  members: z.array(member),
  page: count,
  pageSize: z.number().int().positive(),
  services: z.object({ backend: service, database: service, ai: service }),
});

const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const serviceLabel = { UP: 'Available', DOWN: 'Unavailable', UNKNOWN: 'Unconfirmed' } as const;

function readReply<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = z.object({ success: z.literal(true), data: schema }).safeParse(body);
  if (!parsed.success)
    throw new ApiError('The administrator response was invalid.', 'INVALID_RESPONSE');
  return parsed.data.data;
}

export function AdminPage() {
  const { account, availability } = useAccountAccess();
  const [page, setPage] = useState(0);
  const cache = useQueryClient();
  const email = account.data?.email;
  const dashboard = useQuery({
    queryKey: ['admin', email, page],
    enabled: Boolean(email),
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const reply = await apiClient.get<unknown>('/admin/overview', {
        params: { page },
        withCredentials: true,
        signal,
      });
      return readReply(overview, reply.data);
    },
  });
  const update = useMutation({
    mutationFn: async (entry: z.infer<typeof member>) => {
      const reply = await writeWithSession(
        '/admin/users/' + entry.id + '/status',
        { accountEmail: email, active: !entry.active },
        'PATCH',
      );
      return readReply(member, reply.data);
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ['admin', email] }),
  });

  const signInRequired = dashboard.error instanceof ApiError && dashboard.error.status === 401;
  const restricted = dashboard.error instanceof ApiError && dashboard.error.status === 403;
  const data = dashboard.isError ? undefined : dashboard.data;
  return (
    <div className="stack">
      <h1>Admin dashboard</h1>
      {(availability.isPending || (availability.data && account.isPending)) && (
        <p role="status">Checking your session…</p>
      )}
      {(availability.isError || account.isError || availability.data === false) && (
        <p role="alert">The account service is unavailable. Please try again later.</p>
      )}
      {(signInRequired || account.data === null) && (
        <p>
          <Link to="/login">Sign in</Link> with an administrator account.
        </p>
      )}
      {restricted && <p role="alert">Administrator access is required.</p>}
      {email && dashboard.isPending && <p role="status">Loading the admin overview…</p>}
      {dashboard.isError && !signInRequired && !restricted && (
        <p role="alert">
          The administrator dashboard is unavailable.{' '}
          <button type="button" className="btn-secondary" onClick={() => void dashboard.refetch()}>
            Retry
          </button>
        </p>
      )}
      {email && data && (
        <>
          <section className="panel stack" aria-labelledby="service-status">
            <h2 id="service-status">Service availability</h2>
            <ul>
              <li>Backend: {serviceLabel[data.services.backend]}</li>
              <li>Database: {serviceLabel[data.services.database]}</li>
              <li>AI service: {serviceLabel[data.services.ai]}</li>
            </ul>
          </section>
          {!data.accounts && (
            <p role="alert">Account totals are unavailable while the database is offline.</p>
          )}
          {data.accounts && (
            <section className="panel stack" aria-labelledby="account-summary">
              <h2 id="account-summary">Registered accounts</h2>
              <div className="card-grid">
                <p>
                  <strong>{format.format(data.accounts.registered)}</strong> registered
                </p>
                <p>
                  <strong>{format.format(data.accounts.active)}</strong> enabled
                </p>
                <p>
                  <strong>{format.format(data.accounts.inactive)}</strong> disabled
                </p>
              </div>
              <ul>
                {experienceIds.map((cohort) => {
                  const registered =
                    data.accounts?.cohorts.find((row) => row.experience === cohort)?.registered ??
                    0;
                  return (
                    <li key={cohort}>
                      {experienceOptions[cohort].title}: {format.format(registered)}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {data.usage && (
            <section className="panel stack" aria-labelledby="platform-usage">
              <h2 id="platform-usage">Platform usage</h2>
              <p>
                {data.usage.from} to {data.usage.through} (UTC)
              </p>
              <ul>
                <li>
                  {format.format(data.usage.reportedBrowserMs / 3_600_000)} hours of reported
                  browser activity
                </li>
                <li>{format.format(data.usage.verifiedFocusSessions)} verified focus sessions</li>
                <li>{format.format(data.usage.gameRounds)} recorded game rounds</li>
              </ul>
            </section>
          )}
          {data.accounts && (
            <section className="panel stack" aria-labelledby="manage-accounts">
              <h2 id="manage-accounts">Account access</h2>
              <p>Account status changes are recorded in the audit log.</p>
              {update.isError && (
                <p role="alert">Could not change this account’s status. Refresh and try again.</p>
              )}
              {update.isSuccess && (
                <p role="status">Account {update.data.active ? 'enabled' : 'disabled'}.</p>
              )}
              {data.members.length > 0 && (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Account</th>
                        <th>Experience</th>
                        <th>Status</th>
                        <th>Access</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.members.map((entry) => (
                        <tr key={entry.id}>
                          <th scope="row">
                            {entry.name} (#{entry.id})
                          </th>
                          <td>{experienceOptions[entry.experience].title}</td>
                          <td>{entry.active ? 'Enabled' : 'Disabled'}</td>
                          <td>
                            {entry.role === 'ADMIN' ? (
                              'Administrator'
                            ) : (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <button
                                    type="button"
                                    className="btn-secondary"
                                    disabled={update.isPending}
                                  >
                                    {entry.active ? 'Disable' : 'Enable'}
                                  </button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>
                                      {entry.active ? 'Disable' : 'Enable'} account #{entry.id}?
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                      {entry.active
                                        ? 'Existing sessions will end and sign-in will be blocked.'
                                        : 'This person will be able to sign in again.'}
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => update.mutate(entry)}>
                                      {entry.active ? 'Disable account' : 'Enable account'}
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {data.members.length === 0 && <p>No accounts on this page.</p>}
              <nav aria-label="Account pages" className="sub-nav">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={page === 0 || update.isPending}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>
                <p>Page {data.page + 1}</p>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={
                    (data.page + 1) * data.pageSize >= data.accounts.registered ||
                    page === 10_000 ||
                    update.isPending
                  }
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </nav>
            </section>
          )}
        </>
      )}
    </div>
  );
}
