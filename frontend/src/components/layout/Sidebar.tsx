import { NavLink } from 'react-router-dom';

const DASHBOARD_LINKS = [
  { to: '/dashboard', label: 'Overview', end: true },
  { to: '/dashboard/activity', label: 'Browser Activity' },
  { to: '/dashboard/detox', label: 'Digital Detox' },
  { to: '/dashboard/gamification', label: 'Gamification' },
  { to: '/dashboard/career', label: 'Career Guidance' },
  { to: '/dashboard/roadmap', label: 'Learning Roadmaps' },
  { to: '/dashboard/chatbot', label: 'AI Chatbot' },
  { to: '/dashboard/productivity', label: 'Productivity' },
  { to: '/dashboard/analytics', label: 'Analytics' },
  { to: '/dashboard/settings', label: 'Settings' },
  { to: '/dashboard/privacy', label: 'Privacy & Consent' },
];

export function Sidebar() {
  return (
    <aside className="dashboard-sidebar">
      <nav aria-label="Dashboard navigation">
        <ul className="sidebar-list">
          {DASHBOARD_LINKS.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.end}>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
