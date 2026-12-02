import {
  Activity,
  BarChart3,
  BookOpen,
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
import { NavLink } from 'react-router-dom';

const groups = [
  [
    'Overview',
    [
      ['', 'Dashboard', LayoutDashboard],
      ['activity', 'Browser Activity', Activity],
    ],
  ],
  [
    'Digital Wellness',
    [
      ['detox', 'Digital Detox', Leaf],
      ['productivity', 'Focus and Productivity', Timer],
      ['offline', 'Offline Activity Hub', TreeDeciduous],
      ['gamification', 'Gamification', Trophy],
    ],
  ],
  [
    'Career Development',
    [
      ['career', 'Career Guidance', Compass],
      ['roadmap', 'Learning Roadmaps', BookOpen],
      ['chatbot', 'AI Assistant', Bot],
    ],
  ],
  ['Insights', [['analytics', 'Analytics and Reports', BarChart3]]],
  [
    'Preferences',
    [
      ['settings', 'Settings', Settings],
      ['privacy', 'Privacy and Consent', Shield],
    ],
  ],
] as const;

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <aside className="dashboard-sidebar">
      <nav aria-label="Dashboard navigation">
        {groups.map(([group, items]) => (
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
