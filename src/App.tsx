import { CalendarClock, KanbanSquare, List, Plus, Settings as SettingsIcon, User } from 'lucide-react';
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import { AuthProvider, useAuth } from './auth';
import { Avatar } from './components/Avatar';
import { Board } from './pages/Board';
import { Lists } from './pages/Lists';
import { NewTicket } from './pages/NewTicket';
import { Settings } from './pages/Settings';
import { NotFamily, SignIn } from './pages/SignIn';
import { TicketPage } from './pages/TicketPage';

const NAV = [
  { to: '/', label: 'Board', icon: KanbanSquare },
  { to: '/mine', label: 'Mine', icon: User },
  { to: '/upcoming', label: 'Upcoming', icon: CalendarClock },
  { to: '/all', label: 'All', icon: List },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

function Shell() {
  const { state } = useAuth();
  const loc = useLocation();
  if (state.status !== 'ready') return null;
  const showFab = !loc.pathname.startsWith('/new') && !loc.pathname.startsWith('/t/');

  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} /> Home Planner
        </Link>
        <nav className="topnav" aria-label="Main">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <Link to="/new" className="primary new-btn">
          <Plus size={16} aria-hidden /> New ticket
        </Link>
        <Link to="/settings" aria-label="Settings" className="me-link">
          <Avatar email={state.me.email} size={30} />
        </Link>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Board />} />
          <Route path="/mine" element={<Lists mode="mine" />} />
          <Route path="/upcoming" element={<Lists mode="upcoming" />} />
          <Route path="/all" element={<Lists mode="all" />} />
          <Route path="/new" element={<NewTicket />} />
          <Route path="/t/:id" element={<TicketPage />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {showFab && (
        <Link to="/new" className="fab" aria-label="New ticket">
          <Plus size={26} />
        </Link>
      )}
      <nav className="bottomnav" aria-label="Main">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'}>
            <n.icon size={22} aria-hidden />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function Gate() {
  const { state } = useAuth();
  if (state.status === 'loading') return <div className="center-page loading">Loading…</div>;
  if (state.status === 'signedOut') return <SignIn />;
  if (state.status === 'notFamily') return <NotFamily />;
  return <Shell />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </AuthProvider>
  );
}
