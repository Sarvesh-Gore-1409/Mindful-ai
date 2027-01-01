import { useState } from 'react';
import { Leaf } from 'lucide-react';
import { useProfile, activities } from '@/store/onboarding-preview.store';
import { useFocus } from '@/store/focus-preview.store';
import { useRewards } from '@/store/gamification-preview.store';
import { useWellness } from '@/store/wellness-preview.store';
import { formatTime } from '@/lib/preview-time';

const options = [
  [
    5,
    'Gentle stretching',
    'Movement',
    'Low',
    'Indoor',
    'Stand comfortably and gently stretch your shoulders and arms.',
  ],
  [
    5,
    'Comfortable breathing',
    'Rest',
    'Low',
    'Indoor',
    'Sit comfortably and take slow, natural breaths.',
  ],
  [
    5,
    'Short movement break',
    'Movement',
    'High',
    'Outdoor',
    'Walk a short, comfortable route nearby.',
  ],
  [
    5,
    'Hydration break',
    'Rest',
    'Low',
    'Indoor',
    'Step away from your desk and have a glass of water.',
  ],
  [5, 'Eye-rest break', 'Rest', 'Low', 'Indoor', 'Look away from your screen and rest your eyes.'],
  [
    5,
    'Physical journaling',
    'Creative',
    'Low',
    'Indoor',
    'Write one thing you noticed today and one next step.',
  ],
  [
    15,
    'Physical journaling',
    'Creative',
    'Low',
    'Indoor',
    'Write a page about what went well and what you want to try.',
  ],
  [
    15,
    'Short walk',
    'Movement',
    'High',
    'Outdoor',
    'Take an easy walk and notice your surroundings.',
  ],
  [15, 'Light reading', 'Reading', 'Low', 'Indoor', 'Read a few pages from a physical book.'],
  [
    15,
    'Desk organization',
    'Movement',
    'Low',
    'Indoor',
    'Choose one part of your workspace to organize.',
  ],
  [
    15,
    'Drawing or sketching',
    'Creative',
    'Low',
    'Indoor',
    'Sketch a nearby object with paper and pencil.',
  ],
  [
    30,
    'Outdoor walking',
    'Movement',
    'High',
    'Outdoor',
    'Take a comfortable walk on a familiar route.',
  ],
  [
    30,
    'Read a physical book',
    'Reading',
    'Low',
    'Indoor',
    'Find a quiet spot and read one chapter.',
  ],
  [
    30,
    'Creative hobby',
    'Creative',
    'Low',
    'Indoor',
    'Set out materials and work on a small creative project.',
  ],
  [
    30,
    'Physical exercise',
    'Movement',
    'High',
    'Indoor',
    'Choose familiar movement at an intensity that fits you.',
  ],
  [
    30,
    'Personal planning',
    'Creative',
    'Low',
    'Indoor',
    'Write down your priorities and one practical next action for each.',
  ],
] as const;

export function OfflineMatcher({
  onStarted,
  onSkip,
}: {
  onStarted?: () => void;
  onSkip?: () => void;
}) {
  const preferred = useProfile((state) => state.profile.offline);
  const [duration, setDuration] = useState(5);
  const [category, setCategory] = useState(preferred);
  const [energy, setEnergy] = useState('');
  const [place, setPlace] = useState('');
  const [index, setIndex] = useState(0);
  const wellness = useWellness();
  const matches = options.filter(
    ([minutes, , kind, effort, location]) =>
      minutes === duration &&
      (!category || category === kind) &&
      (!energy || energy === effort) &&
      (!place || place === location),
  );
  const suggestion = matches[index % matches.length];

  return (
    <section className="panel stack">
      <h2>
        <Leaf aria-hidden="true" /> Offline activity matcher
      </h2>
      <div className="form-grid">
        <label className="field">
          Available duration
          <select
            value={duration}
            onChange={(event) => {
              setDuration(Number(event.target.value));
              setIndex(0);
            }}
          >
            {[5, 15, 30].map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutes
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Activity preference
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setIndex(0);
            }}
          >
            <option value="">Any activity</option>
            {activities.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Current energy
          <select
            value={energy}
            onChange={(event) => {
              setEnergy(event.target.value);
              setIndex(0);
            }}
          >
            <option value="">Any energy level</option>
            <option>Low</option>
            <option>High</option>
          </select>
        </label>
        <label className="field">
          Indoor or outdoor
          <select
            value={place}
            onChange={(event) => {
              setPlace(event.target.value);
              setIndex(0);
            }}
          >
            <option value="">Either setting</option>
            <option>Indoor</option>
            <option>Outdoor</option>
          </select>
        </label>
      </div>
      {suggestion ? (
        <div className="inset stack">
          <h3>{suggestion[1]}</h3>
          <p>
            {suggestion[0]} minutes · {suggestion[4]}
          </p>
          <p>{suggestion[5]}</p>
          <div className="action-row">
            <button
              className="btn-primary"
              disabled={wellness.breakStatus === 'Running'}
              onClick={() => {
                useFocus.getState().pause();
                wellness.startBreak(suggestion[1], duration);
                onStarted?.();
              }}
            >
              Start activity
            </button>
            {matches.length > 1 && (
              <button className="btn-secondary" onClick={() => setIndex(index + 1)}>
                Change activity
              </button>
            )}
            {onSkip && (
              <button className="btn-secondary" onClick={onSkip}>
                Skip break
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="inset stack">
          <p>No activities match these filters.</p>
          <button
            className="btn-secondary self-start"
            onClick={() => {
              setCategory('');
              setEnergy('');
              setPlace('');
              setIndex(0);
            }}
          >
            Clear filters
          </button>
          {onSkip && (
            <button className="btn-secondary self-start" onClick={onSkip}>
              Skip break
            </button>
          )}
        </div>
      )}
      <BreakStatus />
    </section>
  );
}

export function BreakStatus() {
  const { breakActivity, breakRemaining, breakStatus, endBreak } = useWellness();
  const { owner, timerError } = useRewards();
  if (breakStatus === 'Ready') return null;
  return (
    <div className="inset stack">
      <p role="status">
        {breakActivity} · {breakStatus}
      </p>
      {breakStatus === 'Running' && (
        <>
          <p>You can step away. The timer uses elapsed time.</p>
          <p className="metric-value" role="timer" aria-label="Remaining break time">
            {formatTime(breakRemaining)}
          </p>
          <button className="btn-secondary self-start" onClick={endBreak}>
            End break
          </button>
        </>
      )}
      {breakStatus === 'Completed' && <p>{owner ? 'Break complete.' : 'Break complete. You earned 15 demonstration points.'}</p>}
      {timerError && <p role="alert">{timerError}</p>}
    </div>
  );
}
