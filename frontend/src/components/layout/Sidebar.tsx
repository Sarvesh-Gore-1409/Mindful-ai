import {
  Heart,
  Sparkles,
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
import { useWorkspace } from '@/features/auth/workspace';
import { useProfile } from '@/store/onboarding-preview.store';
import { LearnerAvatar } from '@/features/genz/mochi/Characters';
import { emptyMochi, mochiSchema } from '@/features/genz/mochi/conversation';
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
      ['', 'Home', LayoutDashboard],
      ['assistant', 'My AI Buddy', Bot],
      ['career', 'Career Discovery', Compass],
      ['degree-courses', 'Degrees & Courses', BookOpen],
      ['timetable', 'My Timetable', CalendarDays],
      ['roadmap', 'Learning Roadmap', BookOpen],
      ['golden-study', 'Golden Study Block', Sparkles],
    ],
  ],
  [
    'Habits',
    [
      ['screen-time', 'Digital Habits', BarChart3],
      ['games', 'Mindful Arcade', Gamepad2],
      ['cyber-pet', 'Cyber-pet', Heart],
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

function SidebarLearner({ onNavigate }: { onNavigate?: () => void }) {
  const name = useProfile((state) => state.profile.previewName);
  const mochi = useWorkspace('mochi', mochiSchema, emptyMochi);
  return (
    <NavLink className="genz-sidebar-learner" to="/dashboard/profile" onClick={onNavigate}>
      <LearnerAvatar variant={mochi.value.avatar} /> <span>{name || 'My profile'}</span>
    </NavLink>
  );
}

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
      {genZ && <SidebarLearner onNavigate={onNavigate} />}
    </aside>
  );
}
