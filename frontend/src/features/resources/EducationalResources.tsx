import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { accountError, useAccountAccess } from '@/features/auth/account-api';
import { useBackendTimetable } from '@/features/workspace/timetable-api';
import { weekdays } from '@/features/workspace/timetable';
import { StudyVideoCard } from './ResourceCards';
import {
  useResources,
  type Course,
  type Criteria,
  type Selection,
  type Video,
} from './resource-api';

type Props = {
  careerId?: string;
  conceptId?: string;
  topicTitle?: string;
  minutes?: number;
  level?: string;
  inline?: boolean;
};

export function EducationalResources({ inline, ...context }: Props) {
  const { account } = useAccountAccess();
  const [open, setOpen] = useState(false);
  if (!account.data) return null;
  const key = [
    account.data.email,
    context.careerId,
    context.conceptId,
    context.topicTitle,
    context.minutes,
    context.level,
  ].join('/');
  if (inline) return <ResourceContent key={key} {...context} automatic />;
  return (
    <details className="mochi-card" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Find educational resources</summary>
      {open && <ResourceContent key={key} {...context} />}
    </details>
  );
}

const languages = {
  en: 'English',
  hi: 'Hindi',
  ta: 'Tamil',
  te: 'Telugu',
  es: 'Spanish',
  fr: 'French',
};
const levels = ['beginner', 'intermediate', 'advanced'];
const fallbackMessage = {
  disabled: 'Live YouTube recommendations are off. Try a curated course below.',
  unavailable: 'YouTube is temporarily unavailable. Try a curated course below.',
  'no-fit':
    'No matching video fits this session with time for practice. Try a curated course below.',
};

function ResourceContent({
  careerId,
  conceptId,
  topicTitle,
  minutes,
  level,
  automatic = false,
}: Props & { automatic?: boolean }) {
  const initial: Criteria = {
    careerId,
    conceptId,
    topicTitle: topicTitle?.slice(0, 90),
    language: 'en',
    level: level && levels.includes(level.toLowerCase()) ? level.toLowerCase() : undefined,
    minutes: Math.min(240, Math.max(5, minutes || 20)),
    objective: 'learn',
  };
  const [filters, setFilters] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [search, setSearch] = useState<Criteria | undefined>(automatic ? initial : undefined);
  const [slotResource, setSlotResource] = useState<{
    selection: Selection;
    title: string;
    seconds?: number;
    conceptId?: string;
  }>();
  const [notice, setNotice] = useState('');
  const { courseQuery, videoQuery, library, action } = useResources(applied, search);
  const data = videoQuery.data;
  const topic = data?.topic ?? courseQuery.data?.topic;
  const suggestedCourses = data?.fallbackCourses ?? courseQuery.data?.courses ?? [];
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const same = JSON.stringify(search) === JSON.stringify(filters);
    setApplied(filters);
    setSearch(filters);
    if (same) void videoQuery.refetch();
  };
  const patch = (next: Partial<Criteria>) => setFilters((current) => ({ ...current, ...next }));
  const openSchedule = (selection: Selection, title: string, seconds?: number) => {
    setNotice('');
    setSlotResource({ selection, title, seconds, conceptId: topic?.conceptId });
  };
  const save = async (selection: Selection) => {
    setNotice('');
    await action.mutateAsync({ type: 'save', selection });
    setNotice('Resource saved.');
  };
  const isSaved = (selection: Selection) =>
    library.data?.some((item) => item.kind === selection.kind && item.key === selection.resourceId);
  const actions = (item: Course | Video, kind: Selection['kind']) => {
    const selection = { kind, resourceId: item.id };
    return (
      <div className="mochi-card-actions">
        <a href={item.url} target="_blank" rel="noreferrer">
          {kind === 'video' ? 'Watch now on YouTube' : 'Open course'}
        </a>
        <button
          type="button"
          disabled={action.isPending || isSaved(selection)}
          onClick={() => void save(selection).catch(() => undefined)}
        >
          {isSaved(selection) ? 'Saved' : 'Save'}
        </button>
        <button
          type="button"
          disabled={action.isPending}
          onClick={() =>
            openSchedule(
              selection,
              item.title,
              'durationSeconds' in item ? item.durationSeconds : undefined,
            )
          }
        >
          Add to timetable
        </button>
      </div>
    );
  };
  return (
    <section className="stack" aria-label="Educational resources">
      {topic && (
        <p>
          <strong>{topic.title}</strong> · {topic.learningObjective}
        </p>
      )}
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <label className="field">
            Study time in minutes
            <input
              type="number"
              min={5}
              max={240}
              required
              value={Number.isNaN(filters.minutes) ? '' : filters.minutes}
              onChange={(event) => patch({ minutes: event.target.valueAsNumber })}
            />
          </label>
          <label className="field">
            Preferred video language
            <select
              value={filters.language}
              onChange={(event) => patch({ language: event.target.value })}
            >
              {Object.entries(languages).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Knowledge level
            <select
              value={filters.level ?? ''}
              onChange={(event) => patch({ level: event.target.value || undefined })}
            >
              <option value="">Use concept level</option>
              {levels.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Learning objective
            <select
              value={filters.objective}
              onChange={(event) =>
                patch({ objective: event.target.value as Criteria['objective'] })
              }
            >
              <option value="learn">Understand the concept</option>
              <option value="practice">Work through an example</option>
              <option value="revise">Review what I know</option>
            </select>
          </label>
        </div>
        <button className="btn-secondary self-start" type="submit" disabled={videoQuery.isFetching}>
          Find videos
        </button>
      </form>
      {(courseQuery.isFetching || videoQuery.isFetching) && (
        <p role="status">Finding study resources…</p>
      )}
      {data && data.source !== 'youtube' && <p role="status">{fallbackMessage[data.source]}</p>}
      {data && data.videos.length > 0 && (
        <p>
          {data.availableMinutes} min available · at least {data.practiceMinutes} min reserved for
          practice and revision.
        </p>
      )}
      {(courseQuery.error || videoQuery.error) && (
        <p role="alert">{accountError(courseQuery.error ?? videoQuery.error)}</p>
      )}
      {data?.videos.map((item) => (
        <StudyVideoCard
          key={item.id}
          title={item.title}
          thumbnail={item.thumbnail}
          metadata={
            <>
              {item.channel} · {Math.floor(item.durationSeconds / 60)}:
              {String(item.durationSeconds % 60).padStart(2, '0')}
              {item.language ? '' : ' · audio language unlisted'}
            </>
          }
        >
          <p>{item.learningObjective}</p>
          {actions(item, 'video')}
        </StudyVideoCard>
      ))}
      {suggestedCourses.length > 0 && (
        <details open={!data?.videos.length || undefined}>
          <summary>Curated courses and practice</summary>
          <ul className="stack">
            {suggestedCourses.map((course) => (
              <li key={course.id} className="inset stack">
                <strong>{course.title}</strong>
                <small>{course.provider} · English</small>
                <p>
                  {course.access}. {course.certification}.
                </p>
                {actions(course, 'course')}
              </li>
            ))}
          </ul>
        </details>
      )}
      {slotResource && (
        <ScheduleResource
          item={slotResource}
          busy={action.isPending}
          close={() => setSlotResource(undefined)}
          confirm={async (slot) => {
            await action.mutateAsync({
              type: 'attach',
              selection: slotResource.selection,
              conceptId: slotResource.conceptId,
              ...slot,
            });
            setSlotResource(undefined);
            setNotice('Resource added to your study block.');
          }}
        />
      )}
      {notice && <p role="status">{notice}</p>}
      {action.error && <p role="alert">{accountError(action.error)}</p>}
      <details>
        <summary>Saved resources</summary>
        {library.isFetching && <p role="status">Loading saved resources…</p>}
        {library.error && <p role="alert">{accountError(library.error)}</p>}
        {library.data?.length === 0 && <p>Your saved resources will appear here.</p>}
        <ul className="stack">
          {library.data?.map((item) => (
            <li key={item.id}>
              {item.url ? (
                <a href={item.url} target="_blank" rel="noreferrer">
                  {item.title}
                </a>
              ) : (
                item.title
              )}
              <div className="mochi-card-actions">
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate({ type: 'complete', id: item.id, completed: !item.completedAt })
                  }
                >
                  {item.completedAt ? 'Clear my completion' : 'Mark resource completed'}
                </button>
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ type: 'delete', id: item.id })}
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
        <p>Resource completion is self-reported and does not change roadmap mastery.</p>
      </details>
    </section>
  );
}

type Slot = { slotKey: string; start: string; end: string; previousResourceUrl: string | null };

function ScheduleResource({
  item,
  busy,
  close,
  confirm,
}: {
  item: { title: string; seconds?: number };
  busy: boolean;
  close: () => void;
  confirm: (slot: Slot) => Promise<void>;
}) {
  const timetable = useBackendTimetable();
  const [key, setKey] = useState('');
  const slots = timetable.data?.approved
    ? timetable.data.week.flatMap((rows, day) =>
        rows.flatMap((row, index) => {
          if (row.kind !== 'learning') return [];
          const minute = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
          const minutes = (minute(row.end) - minute(row.start) + 1440) % 1440;
          const watch = (minutes - Math.max(5, Math.ceil(minutes * 0.3))) * 60;
          if (item.seconds && item.seconds > watch) return [];
          return [
            {
              slotKey: 'd' + day + '-i' + index,
              start: row.start,
              end: row.end,
              previousResourceUrl: row.resource?.url ?? null,
              label: weekdays[day] + ' ' + row.start + '–' + row.end + ' · ' + row.label,
              replaced: row.resource?.title,
            },
          ];
        }),
      )
    : [];
  const slot = slots.find(({ slotKey }) => slotKey === key);
  return (
    <section className="inset stack" aria-label="Confirm resource attachment">
      <p>
        Add <strong>{item.title}</strong> to a study block.
      </p>
      {timetable.isPending && <p role="status">Loading approved study blocks…</p>}
      {timetable.error && <p role="alert">{accountError(timetable.error)}</p>}
      {slots.length > 0 ? (
        <label className="field">
          Approved study block
          <select value={key} onChange={(event) => setKey(event.target.value)}>
            <option value="">Choose a study block</option>
            {slots.map((candidate) => (
              <option key={candidate.slotKey} value={candidate.slotKey}>
                {candidate.label}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <Link to="/dashboard/timetable">
          Open your timetable to create a study block with enough time
        </Link>
      )}
      {slot?.replaced && <p>This replaces the resource “{slot.replaced}” in the chosen block.</p>}
      <div className="mochi-card-actions">
        <button
          type="button"
          disabled={!slot || busy}
          onClick={() => {
            if (slot)
              void confirm({
                slotKey: slot.slotKey,
                start: slot.start,
                end: slot.end,
                previousResourceUrl: slot.previousResourceUrl,
              }).catch(() => undefined);
          }}
        >
          Confirm resource attachment
        </button>
        <button type="button" onClick={close} disabled={busy}>
          Cancel
        </button>
      </div>
    </section>
  );
}
