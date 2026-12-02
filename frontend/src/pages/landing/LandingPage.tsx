import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PeachBrand } from '@/components/layout/PeachPublic';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  Compass,
  Gamepad2,
  Leaf,
  Menu,
  ShieldCheck,
  Sparkles,
  Sprout,
  Timer,
} from 'lucide-react';
import {
  CareerPreview,
  Conversation,
  DashboardPreview,
  GamesPreview,
  Timetable,
  UsageChart,
  WellnessPreview,
} from './LandingDemos';
import { journey, navigation, pillars, questions } from './content';
import { MentorPortrait, mentorImage } from './MentorPortrait';

const heroFeatures = [
  [Compass, 'AI Career Discovery', '#career'],
  [CalendarDays, 'Smart Timetable', '#timetable'],
  [ChartNoAxesCombined, 'Screen-Time Analytics', '#preview-usage'],
  [Gamepad2, 'Knowledge Games', '#games'],
  [BookOpen, 'Learning Progress', '#preview'],
] as const;
const problem = [
  ['Endless scrolling', 'Focused learning'],
  ['Unfinished tasks', 'Structured schedules'],
  ['Career uncertainty', 'Career clarity'],
  ['Lack of routine', 'Everyday progress'],
  ['Digital distractions', 'Meaningful offline time'],
];
const breaks = ['Walking', 'Journaling', 'Reading', 'Stretching'] as const;
const breakText = [
  'Walk a familiar route for five minutes.',
  'Write down one thing you noticed today.',
  'Read two pages away from your screen.',
  'Take a gentle stretch break at your own pace.',
];

function LandingNav() {
  const [active, setActive] = useState('#home');
  return (
    <header className="landing-header">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <nav className="landing-nav" aria-label="Primary navigation">
        <PeachBrand href="#home" />
        <div className="landing-nav-links">
          {navigation.map(([label, href]) => (
            <a
              key={href}
              href={href}
              aria-current={active === href ? 'location' : undefined}
              onClick={() => setActive(href)}
            >
              {label}
            </a>
          ))}
        </div>
        <div className="landing-nav-actions">
          <Link to="/login">Login</Link>
          <Link className="landing-btn" to="/onboarding/experience">
            Get Started <ArrowRight size={16} />
          </Link>
        </div>
        <details className="landing-mobile">
          <summary>
            <Menu aria-hidden="true" /> <span className="sr-only">Open navigation</span>
          </summary>
          <div>
            {navigation.map(([label, href]) => (
              <a
                key={href}
                href={href}
                onClick={(event) => event.currentTarget.closest('details')?.removeAttribute('open')}
              >
                {label}
              </a>
            ))}
            <Link to="/login">Login</Link>
            <Link to="/onboarding/experience">Get Started</Link>
            <Link to="/register">Register</Link>
          </div>
        </details>
      </nav>
    </header>
  );
}

export function LandingPage() {
  const [selectedBreak, setSelectedBreak] = useState(0);
  const reducedMotion = useReducedMotion();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.();
  }, [hash]);
  return (
    <MotionConfig reducedMotion="user">
      <div className="peach-landing" id="home">
        <LandingNav />
        <main id="main-content" tabIndex={-1}>
          <section className="landing-wrap landing-hero-new">
            <motion.div
              className="landing-hero-copy"
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
            >
              <p className="landing-kicker">
                <Sparkles size={16} aria-hidden="true" /> A Little Better, Every Day.
              </p>
              <h1>
                Less Scrolling.
                <br />
                More Living.
                <br />
                <em>Smarter Growing.</em>
              </h1>
              <p>
                Meet MindfulStep AI — your personal AI companion for healthier digital habits,
                meaningful learning, career discovery and a daily routine designed around you.
              </p>
              <div className="landing-actions">
                <Link className="landing-btn" to="/onboarding/experience">
                  Start Your Journey <ArrowRight size={18} />
                </Link>
                <a className="landing-btn secondary" href="#how">
                  See How It Works <ArrowDown size={16} />
                </a>
              </div>
            </motion.div>
            <div className="landing-hero-art">
              <MentorPortrait source={mentorImage} />
              {heroFeatures.map(([Icon, title, href], index) => (
                <a className={'landing-float float-' + index} href={href} key={title}>
                  <span>
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  {title}
                </a>
              ))}
            </div>
          </section>
          <section className="landing-story landing-band" id="about">
            <div className="landing-wrap landing-two reveal">
              <div>
                <p className="landing-kicker">
                  <Leaf size={16} aria-hidden="true" /> The case for slowing down
                </p>
                <h2>Your Time Deserves More Than Endless Scrolling.</h2>
                <p>
                  Make room for the things you meant to do. Start with a small change you can make
                  today.
                </p>
              </div>
              <ul className="landing-story-list">
                {problem.map(([before, after]) => (
                  <li key={before}>
                    <span>{before}</span>
                    <ArrowRight aria-hidden="true" size={18} />
                    <strong>{after}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <section className="landing-wrap landing-section reveal">
            <h2>
              More Than a <em>Digital Detox.</em>
            </h2>
            <p className="landing-lead">A Smarter Way to Learn, Live and Grow.</p>
            <div className="landing-pillar-grid">
              {pillars.map(([title, detail], i) => (
                <article key={title}>
                  <img
                    className="landing-pillar-art"
                    src={import.meta.env.BASE_URL + 'landing-pillar-' + i + '.webp'}
                    alt=""
                    width="410"
                    height="410"
                    loading="lazy"
                  />
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </article>
              ))}
            </div>
          </section>
          <section className="landing-wrap landing-section reveal" id="features">
            <h2>
              Tools for a more <em>intentional day.</em>
            </h2>
            <div className="landing-bento">
              <article className="landing-bento-companion">
                <h3>Meet the Companion That Helps You Move Forward.</h3>
                <Conversation />
              </article>
              <article id="timetable">
                <h3>Smart Timetable</h3>
                <Timetable />
              </article>
              <article>
                <h3>Screen-Time Analytics</h3>
                <UsageChart />
              </article>
              <article>
                <h3>AI Career Discovery</h3>
                <p>Explore where your interests might take you.</p>
                <a className="landing-text-link" href="#career">
                  Try career discovery <ArrowRight size={16} />
                </a>
              </article>
              <article>
                <h3>Knowledge Games</h3>
                <p>Try a quick challenge and see how the answer works.</p>
                <a className="landing-text-link" href="#games">
                  Choose a game <ArrowRight size={16} />
                </a>
              </article>
              <article>
                <h3>Digital Detox</h3>
                <a className="landing-text-link" href="#wellness">
                  Explore the three-week journey <ArrowRight size={16} />
                </a>
              </article>
              <article>
                <h3>Progress Reports</h3>
                <progress value={3} max={5} aria-label="Example milestones completed" />
                <p>Example · 3 of 5 milestones reached</p>
                <a className="landing-text-link" href="#preview">
                  See the dashboard preview
                </a>
              </article>
              <article>
                <h3>Offline Activities</h3>
                <div className="landing-actions">
                  {breaks.map((name, index) => (
                    <button
                      key={name}
                      className="landing-chip"
                      aria-pressed={selectedBreak === index}
                      onClick={() => setSelectedBreak(index)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <p role="status">{breakText[selectedBreak]}</p>
              </article>
            </div>
          </section>
          <section className="landing-wrap landing-section reveal">
            <h2>
              Different Goals. Different Journeys. <em>One Mindful Step.</em>
            </h2>
            <div className="landing-cohorts">
              {(
                [
                  [
                    'student',
                    'Gen Z Experience',
                    'Find an academic rhythm, explore careers and build skills that make you curious.',
                    'Explore Gen Z Experience',
                  ],
                  [
                    'professional',
                    'Millennial Experience',
                    'Build better work habits, grow professionally and make time for life outside work.',
                    'Explore Millennial Experience',
                  ],
                ] as const
              ).map(([slug, name, detail, cta]) => (
                <article key={slug}>
                  <img
                    src={import.meta.env.BASE_URL + 'landing-' + slug + '.webp'}
                    alt=""
                    width="450"
                    height="350"
                    loading="lazy"
                  />
                  <div>
                    <h3>{name}</h3>
                    <p>{detail}</p>
                    <Link className="landing-btn secondary" to={slug === 'student' ? '/register/gen-z' : '/register/millennial'}>
                      {cta} <ArrowRight size={16} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="landing-band" id="how">
            <div className="landing-wrap landing-section reveal">
              <h2>
                Small Steps Towards <em>Meaningful Growth.</em>
              </h2>
              <ol className="landing-journey">
                {journey.map((step, i) => {
                  const Icon =
                    [Sprout, Compass, Sparkles, BookOpen, CalendarDays, Timer, Check][i] ?? Check;
                  return (
                    <li key={step}>
                      <span>
                        <Icon size={22} aria-hidden="true" />
                      </span>
                      {step}
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>
          <section className="landing-wrap landing-section reveal" id="preview">
            <h2>
              See What Your Growth <em>Could Look Like.</em>
            </h2>
            <DashboardPreview />
          </section>
          <section className="landing-band" id="career">
            <div className="landing-wrap landing-section reveal">
              <h2>
                Turn What You Love Into <em>What You Could Become.</em>
              </h2>
              <p>Pick an interest to see an illustrative path you could explore.</p>
              <CareerPreview />
            </div>
          </section>
          <section className="landing-wrap landing-section reveal" id="games">
            <h2>
              Learning Can Be <em>Playful Too.</em>
            </h2>
            <GamesPreview />
          </section>
          <section className="landing-wrap landing-section reveal" id="wellness">
            <div className="landing-two">
              <div>
                <h2>
                  Make Space for <em>What Matters.</em>
                </h2>
                <p>
                  Try focused learning, screen-free breaks, and a gentle three-week plan. Live
                  browser monitoring would require consent and a supported browser extension.
                </p>
                <UsageChart />
              </div>
              <div>
                <WellnessPreview />
                <Link className="landing-text-link" to="/dashboard/offline">
                  Explore the Offline Activity Hub <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </section>
          <section className="landing-band" id="privacy">
            <div className="landing-wrap landing-two landing-section reveal">
              <div>
                <p className="landing-kicker">
                  <ShieldCheck size={18} aria-hidden="true" /> Privacy and trust
                </p>
                <h2>
                  Your Time. Your Choices. <em>Your Privacy.</em>
                </h2>
              </div>
              <div>
                <p>
                  Choose your preferences and set study or work hours that fit. The companion is
                  scripted and the example analytics use sample data. The landing demos keep
                  selections in page memory.
                </p>
                <Link className="landing-text-link" to="/dashboard/privacy">
                  Explore privacy controls <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </section>
          <section className="landing-wrap landing-section landing-faq reveal" id="contact">
            <div>
              <h2>Questions?</h2>
              <p>Explore the FAQ for answers about MindfulStep AI.</p>
              <p>Contact details are currently unavailable.</p>
            </div>
            <div>
              {questions.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </section>
          <section className="landing-cta landing-band">
            <div className="landing-wrap landing-two">
              <div>
                <h2>
                  Your Future Begins with <em>One Mindful Step.</em>
                </h2>
                <p>
                  Build healthier habits, discover your potential and make every day a little more
                  meaningful.
                </p>
                <Link className="landing-btn" to="/onboarding/experience">
                  Begin My Journey <ArrowRight size={18} />
                </Link>
              </div>
              <img
                src={mentorImage}
                loading="lazy"
                width="360"
                height="360"
                alt="The MindfulStep mentor welcomes you"
              />
            </div>
          </section>
        </main>
        <footer className="landing-footer">
          <div className="landing-wrap">
            <PeachBrand href="#home" />
            <p>A digital wellness and learning companion for a more intentional day.</p>
            <nav aria-label="Footer navigation">
              {navigation.map(([label, href]) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
              <a href="#privacy">Privacy Policy</a>
              <a href="#demo-terms">Terms and Conditions</a>
              <Link to="/register">Register</Link>
            </nav>
            <p id="demo-terms">
              <strong>Demo terms.</strong> This preview uses example data and educational
              suggestions for exploration. Account access depends on the connected backend. The demo is available independently.
            </p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
