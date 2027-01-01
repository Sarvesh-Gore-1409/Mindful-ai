import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useQuietMode } from './audio';
import { useProfile } from '@/store/onboarding-preview.store';
import { useWorkspace } from '@/features/auth/workspace';
import {
  emptyPlan,
  getScheduleStatus,
  inAwakeDay,
  planSchema,
  scheduleClock,
} from '@/features/workspace/timetable';

export function BuddyReminder() {
  const enabled = useProfile((state) => state.profile.reminders);
  const quiet = useQuietMode();
  if (!enabled || quiet) return null;
  return <Reminder />;
}

function Reminder() {
  const { value: plan } = useWorkspace('timetable', planSchema, emptyPlan);
  const [now, setNow] = useState(() => new Date());
  const [dismissed, setDismissed] = useState('');
  useEffect(() => {
    const clock = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(clock);
  }, []);
  const next = getScheduleStatus(plan, now).next;
  if (!next) return null;
  const key = now.toDateString() + ' ' + next.start;
  const remaining =
    inAwakeDay(next.start, plan.settings.wake, plan.settings.sleep) -
    scheduleClock(plan.settings, now).minute;
  if (remaining > 10 || dismissed === key) return null;
  return (
    <div className="panel workspace-actions">
      <Bell size={17} aria-hidden="true" />
      <p role="status">
        {next.label} starts in {remaining} min.
      </p>
      <Link to="/dashboard/timetable">View timetable</Link>
      <button className="genz-text-button" type="button" onClick={() => setDismissed(key)}>
        Dismiss reminder
      </button>
    </div>
  );
}
