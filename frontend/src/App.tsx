import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import AuthPage from './pages/AuthPage';
import EventsPage from './pages/EventsPage';
import BookingsPage from './pages/BookingsPage';

export default function App() {
  const { user, logout } = useAuth();
  const nav = ({ isActive }: { isActive: boolean }) => `btn-ghost ${isActive ? 'text-stamp' : ''}`;
  return (
    <div className="min-h-screen">
      <header className="border-b-2 border-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4">
          <Link to="/" className="font-display text-3xl font-bold tracking-tight">Stub<span className="text-stamp">.</span></Link>
          {user && (
            <nav className="flex items-center gap-1">
              <NavLink to="/" end className={nav}>Events</NavLink>
              <NavLink to="/bookings" className={nav}>My bookings</NavLink>
              <span className="hidden px-3 font-mono text-xs text-muted sm:inline">{user.name}{user.role === 'admin' && ' · ADMIN'}</span>
              <button onClick={logout} className="btn-ghost">Log out</button>
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/" /> : <AuthPage />} />
          <Route path="/" element={user ? <EventsPage /> : <Navigate to="/login" />} />
          <Route path="/bookings" element={user ? <BookingsPage /> : <Navigate to="/login" />} />
        </Routes>
      </main>
    </div>
  );
}
