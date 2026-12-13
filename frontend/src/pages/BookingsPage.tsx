import { useEffect, useState } from 'react';
import { api, Booking, hasStarted, rupees, when } from '../api';

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [error, setError] = useState('');
  const load = () => api<{ bookings: Booking[] }>('/bookings/me').then((r) => setBookings(r.bookings)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const cancel = async (id: number) => {
    try { await api(`/bookings/${id}/cancel`, { method: 'POST' }); await load(); } catch (e) { setError((e as Error).message); }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl font-bold md:text-5xl">My bookings</h1>
      {error && <p className="text-sm text-stamp">{error}</p>}
      {bookings.length === 0 && <p className="py-16 text-center font-display text-2xl text-muted">No tickets yet.</p>}
      <ul className="divide-y-2 divide-ink/10 border-y-2 border-ink">
        {bookings.map((b) => {
          const cancellable = b.status === 'confirmed' && !hasStarted(b.event.startsAt);
          return (
            <li key={b.id} className={`flex flex-wrap items-center gap-4 py-4 ${b.status === 'cancelled' ? 'opacity-50' : ''}`}>
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl font-bold">{b.event.name}</p>
                <p className="text-sm text-muted">{b.event.venue} · {when(b.event.startsAt)}</p>
                <p className="font-mono text-xs text-muted">Booked {when(b.bookedAt)}</p>
              </div>
              <p className="font-mono text-sm">{b.tickets} × · <span className="font-semibold">{rupees(b.totalPrice)}</span></p>
              <span className={`border-2 px-2 py-0.5 font-mono text-xs uppercase ${b.status === 'confirmed' ? 'border-ink' : 'border-stamp text-stamp'}`}>{b.status}</span>
              {cancellable && <button className="btn" onClick={() => cancel(b.id)}>Cancel</button>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
