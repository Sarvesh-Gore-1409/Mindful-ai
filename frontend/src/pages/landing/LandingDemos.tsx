import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, Gamepad2, Leaf } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { careers, games, wellness } from './content';

import { mentorImage } from './MentorPortrait';

const conversations = {
  Greeting: 'Hi there! How has your day been?',
  Listening: 'We can explore that together. What do you enjoy doing in your free time?',
  Thinking:
    'Let’s connect the parts you enjoy. Is it the challenge, making something, or working with a team?',
  Explaining:
    'If you enjoy gaming and technology, explore software development, game design, or cybersecurity.',
  Encouraging:
    'Pick one small experiment. Sketch a game idea or spend 15 minutes on a beginner tutorial.',
  Celebrating: 'You chose a direction to explore. Give yourself credit for taking the first step.',
};
type Mood = keyof typeof conversations;

export function Conversation() {
  const [mood, setMood] = useState<Mood>('Greeting');
  const reducedMotion = useReducedMotion();
  return (
    <div className="landing-conversation">
      <motion.img
        key={mood}
        initial={reducedMotion ? false : { opacity: 0.75, scale: 0.99 }}
        animate={
          reducedMotion
            ? undefined
            : {
                opacity: 1,
                scale: [1, 1.016, 1],
                rotate: [0, mood === 'Celebrating' ? 1.5 : 0.65, 0],
              }
        }
        transition={{ duration: 1.8, ease: 'easeInOut' }}
        src={mentorImage}
        alt="MindfulStep mentor smiling and offering a welcoming gesture"
        loading="lazy"
      />
      <div className="landing-conversation-copy">
        <span className="landing-tag">Scripted conversation demo</span>
        <div aria-live="polite" className="landing-chat">
          {(mood === 'Listening' || mood === 'Explaining') && (
            <p className="landing-user">
              {mood === 'Listening'
                ? "I'm not really sure what I want to do in my career."
                : 'I like gaming and technology.'}
            </p>
          )}
          <p>
            <strong>{mood}</strong>
            <br />
            {conversations[mood]}
          </p>
        </div>
        <div className="landing-actions">
          {(Object.keys(conversations) as Mood[]).map((key) => (
            <button
              type="button"
              className="landing-chip"
              key={key}
              aria-pressed={mood === key}
              onClick={() => setMood(key)}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CareerPreview() {
  const [interest, setInterest] = useState<keyof typeof careers>('Gaming');
  const steps = ['Interest', 'Strength', 'Career option', 'Skill', 'First milestone'];
  return (
    <>
      <div className="landing-actions">
        {(Object.keys(careers) as (keyof typeof careers)[]).map((item) => (
          <button
            className="landing-chip"
            key={item}
            aria-pressed={interest === item}
            onClick={() => setInterest(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <motion.ol
        className="landing-career"
        key={interest}
        initial={{ opacity: 0.4 }}
        animate={{ opacity: 1 }}
        aria-live="polite"
      >
        {[interest, ...careers[interest]].map((item, index) => (
          <li key={item}>
            <small>{steps[index]}</small>
            <strong>{item}</strong>
          </li>
        ))}
      </motion.ol>
    </>
  );
}

export function GamesPreview() {
  const [game, setGame] = useState<keyof typeof games>('Code Quest');
  const [answer, setAnswer] = useState<number>();
  const [question, choices, correct, explanation] = games[game];
  return (
    <>
      <div className="landing-games">
        {(Object.keys(games) as (keyof typeof games)[]).map((item) => (
          <button
            className="landing-chip"
            key={item}
            aria-pressed={game === item}
            onClick={() => {
              setGame(item);
              setAnswer(undefined);
            }}
          >
            <Gamepad2 size={17} aria-hidden="true" /> {item}
          </button>
        ))}
      </div>
      <div className="landing-sample">
        <h3>{question}</h3>
        <div className="landing-actions">
          {choices.map((choice, index) => (
            <button
              key={choice}
              className="landing-chip"
              aria-pressed={answer === index}
              onClick={() => setAnswer(index)}
            >
              {choice}
            </button>
          ))}
        </div>
        <p role="status">
          {answer === undefined
            ? 'Choose an answer to see the explanation.'
            : (answer === correct ? 'Correct. ' : 'Try another answer. ') + explanation}
        </p>
      </div>
    </>
  );
}

export function Timetable({ professional = false }: { professional?: boolean }) {
  const [day, setDay] = useState('Mon');
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const afternoon = [
    'Read offline',
    'Practice a skill',
    'Review goals',
    'Take a walk',
    'Reflect on progress',
  ];
  return (
    <div className="landing-timetable">
      <div className="landing-actions" aria-label="Sample day">
        {days.map((item) => (
          <button
            className="landing-chip"
            key={item}
            aria-pressed={day === item}
            onClick={() => setDay(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <ul aria-live="polite">
        <li>
          <time>09:00</time> {professional ? 'Project focus' : 'Study block'}
        </li>
        <li>
          <time>11:30</time> Screen-free break
        </li>
        <li>
          <time>15:00</time> {afternoon[days.indexOf(day)]}
        </li>
      </ul>
    </div>
  );
}

export function UsageChart({ professional = false }: { professional?: boolean }) {
  const reducedMotion = useReducedMotion();
  const data = [64, 54, 60, 43, 48, 33, 29].map((value, i) => ({
    day: ['M', 'T', 'W', 'Th', 'F', 'Sa', 'Su'][i],
    minutes: value + (professional ? 11 : 0),
  }));
  return (
    <>
      <div className="landing-chart" aria-hidden="true">
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 220, height: 110 }}
        >
          <AreaChart
            data={data}
            accessibilityLayer={false}
            margin={{ top: 8, bottom: 0, left: 4, right: 4 }}
          >
            <XAxis
              dataKey="day"
              tick={{ fill: '#69483D', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip />
            <Area
              dataKey="minutes"
              name="Sample minutes"
              type="monotone"
              stroke="#943f29"
              strokeWidth={2}
              fill="#F5C6AA"
              isAnimationActive={!reducedMotion}
              animationDuration={650}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="landing-muted">
        Sample recreational use: {data[0]?.minutes} min Monday, {data[6]?.minutes} min Sunday.
      </p>
    </>
  );
}

export function WellnessPreview() {
  const [week, setWeek] = useState(0);
  const [name, description, minutes] = wellness[week] ?? wellness[0];
  return (
    <>
      <div className="landing-actions">
        {wellness.map(([stage], index) => (
          <button
            key={stage}
            className="landing-chip"
            aria-pressed={index === week}
            onClick={() => setWeek(index)}
          >
            Week {index + 1}
          </button>
        ))}
      </div>
      <div className="landing-sample" aria-live="polite">
        <h3>{name}</h3>
        <p>{description}</p>
        <progress aria-label="Sample recreational minutes" value={minutes} max={70} />
        <p>{minutes} sample minutes of recreational use.</p>
      </div>
    </>
  );
}

export function DashboardPreview() {
  const [professional, setProfessional] = useState(false);
  return (
    <div className="landing-browser">
      <div className="landing-browser-top">
        <span aria-hidden="true">● ● ●</span>
        <small>MindfulStep AI · Demonstration data</small>
      </div>
      <div className="landing-dashboard">
        <aside aria-label="Dashboard preview widgets">
          <strong>MindfulStep AI</strong>
          <a href="#preview-plan">
            <CalendarDays /> Timetable
          </a>
          <a href="#preview-usage">
            <ChartNoAxesCombined /> Screen time
          </a>
          <a href="#games">
            <Gamepad2 /> Games
          </a>
          <a href="#wellness">
            <Leaf /> Wellness
          </a>
        </aside>
        <div className="landing-dashboard-body">
          <div className="landing-actions">
            <button
              className="landing-chip"
              aria-pressed={!professional}
              onClick={() => setProfessional(false)}
            >
              Gen Z / Student
            </button>
            <button
              className="landing-chip"
              aria-pressed={professional}
              onClick={() => setProfessional(true)}
            >
              Millennial / Knowledge Worker
            </button>
          </div>
          <motion.div
            className="landing-preview-greeting"
            key={String(professional)}
            initial={{ opacity: 0.45 }}
            animate={{ opacity: 1 }}
          >
            <div>
              <small>{professional ? 'Knowledge Worker preview' : 'Student preview'}</small>
              <h3>
                {professional ? 'Make room for focused work.' : 'Make room for better study.'}
              </h3>
              <p>
                {professional
                  ? 'Explore professional development and project planning.'
                  : 'Explore software development and steady study habits.'}
              </p>
            </div>
            <img src={mentorImage} alt="" loading="lazy" width="90" height="90" />
          </motion.div>
          <div className="landing-preview-grid">
            <section id="preview-plan">
              <h3>Daily timetable</h3>
              <Timetable professional={professional} />
            </section>
            <section id="preview-usage">
              <h3>Screen-time analytics</h3>
              <UsageChart professional={professional} />
            </section>
            <section>
              <h3>Career roadmap & learning progress</h3>
              <p>
                {professional
                  ? 'Project management · 3 of 5 milestones'
                  : 'Software development · 2 of 5 milestones'}
              </p>
              <progress
                value={professional ? 3 : 2}
                max={5}
                aria-label="Sample learning progress"
              />
              <a href="#career">Explore a career path</a>
            </section>
            <section>
              <h3>Most-used websites</h3>
              <ul className="landing-site-list">
                <li>
                  Google Search <meter aria-label="Google Search minutes" value={28} max={30} /> 28m
                </li>
                <li>
                  YouTube <meter aria-label="YouTube minutes" value={18} max={30} /> 18m
                </li>
                <li>
                  GitHub <meter aria-label="GitHub minutes" value={12} max={30} /> 12m
                </li>
              </ul>
              <a href="#games">Try Knowledge Games</a>
            </section>
          </div>
          <Link className="landing-text-link" to="/dashboard?demo=1">
            Explore the Dashboard <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}
