import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarDays,
  Gamepad2,
  UserRound,
  Bot,
  Compass,
  LayoutDashboard,
  Leaf,
  Settings,
  Shield,
  Timer,
  TreeDeciduous,
  Trophy,
} from 'lucide-react';
import { useGenZ } from '@/features/genz/useGenZWorkspace';
import { NavLink } from 'react-router-dom';

const groups = [
  [
    'Overview',
    [
      ['', 'Dashboard', LayoutDashboard],
      ['activity', 'Browser Activity', Activity],
      ['timetable', 'My Timetable', CalendarDays],
    ],
  ],
  [
    'Digital Wellness',
    [
      ['detox', 'Digital Detox', Leaf],
      ['productivity', 'Focus Sessions', Timer],
      ['games', 'Mind Games', Gamepad2],
      ['offline', 'Offline Activity Hub', TreeDeciduous],
      ['progress', 'Progress Report', Trophy],
    ],
  ],
  [
    'Career Development',
    [
      ['career', 'Career Guidance', Compass],
      ['roadmap', 'Learning Roadmaps', BookOpen],
      ['chatbot', 'AI Companion', Bot],
    ],
  ],
  ['Insights', [['analytics', 'Screen-Time Analytics', BarChart3]]],
  [
    'Preferences',
    [
      ['profile', 'My Profile', UserRound],
      ['settings', 'Settings', Settings],
      ['privacy', 'Privacy and Consent', Shield],
    ],
  ],
] as const;

const genZGroups = [
  [
    'My space',
    [
      ['', 'Overview', LayoutDashboard],
      ['assistant', 'AI Companion', Bot],
      ['career', 'AI Career Discovery', Compass],
      ['timetable', 'My Timetable', CalendarDays],
      ['roadmap', 'Learning Roadmap', BookOpen],
    ],
  ],
  [
    'Habits',
    [
      ['screen-time', 'Screen-Time Analytics', BarChart3],
      ['games', 'Mind Games', Gamepad2],
      ['focus', 'Focus Sessions', Timer],
      ['detox', 'Digital Detox', Leaf],
      ['offline', 'Offline Activities', TreeDeciduous],
    ],
  ],
  [
    'My growth',
    [
      ['progress', 'Progress Report', Activity],
      ['achievements', 'Achievements', Trophy],
      ['profile', 'Profile', UserRound],
      ['settings', 'Settings', Settings],
      ['privacy', 'Privacy', Shield],
    ],
  ],
] as const;

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const genZ = useGenZ();
  return (
    <aside className="dashboard-sidebar">
      <nav aria-label="Dashboard navigation">
        {(genZ ? genZGroups : groups).map(([group, items]) => (
          <div className="nav-group" key={group}>
            <p className="eyebrow">{group}</p>
            <ul className="sidebar-list">
              {items.map(([path, label, Icon]) => (
                <li key={path}>
                  <NavLink
                    to={path ? '/dashboard/' + path : '/dashboard'}
                    end={!path}
                    onClick={onNavigate}
                  >
                    <Icon aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
