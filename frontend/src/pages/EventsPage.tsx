import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, EventItem } from '../api';
import { useAuth } from '../auth';
import EventCard from '../components/EventCard';
import EventForm, { EventDraft } from '../components/EventForm';

const emptyFilters = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

export default function EventsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [editing, setEditing] = useState<EventItem | 'new' | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async (f = filters) => {
    const params = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => { if (v) params.set(k, k === 'from' || k === 'to' ? new Date(v).toISOString() : v); });
    const qs = params.toString();
    try { setEvents((await api<{ events: EventItem[] }>(qs ? `/events/search?${qs}` : '/events')).events); }
    catch (e) { setNotice({ ok: false, text: (e as Error).message }); }
  }, [filters]);

  useEffect(() => { load(emptyFilters); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (action: () => Promise<unknown>, success: string) => {
    try { await action(); setNotice({ ok: true, text: success }); await load(); }
    catch (e) { setNotice({ ok: false, text: (e as Error).message }); }
  };

  const save = async (d: EventDraft) => {
    if (editing === 'new') await api('/events', { method: 'POST', body: d });
    else if (editing) await api(`/events/${editing.id}`, { method: 'PUT', body: d });
    setEditing(null);
    setNotice({ ok: true, text: 'Event saved' });
    await load();
  };

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setFilters({ ...filters, [k]: e.target.value });
  const search = (e: FormEvent) => { e.preventDefault(); load(); };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-stamp">Now showing</p>
          <h1 className="font-display text-4xl font-bold md:text-5xl">Upcoming events</h1>
        </div>
        {isAdmin && <button className="btn" onClick={() => setEditing('new')}>+ New event</button>}
      </div>

      {editing && <EventForm initial={editing === 'new' ? undefined : editing} onSubmit={save} onCancel={() => setEditing(null)} />}

      <form onSubmit={search} className="grid gap-3 border-y-2 border-ink py-4 sm:grid-cols-2 lg:grid-cols-4">
        <input className="field" placeholder="Search by name" value={filters.name} onChange={set('name')} />
        <input className="field" placeholder="Venue" value={filters.venue} onChange={set('venue')} />
        <select className="field" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>{['concert', 'conference', 'sports', 'theatre'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="flex gap-2"><input className="field" type="number" placeholder="Min ₹" value={filters.minPrice} onChange={set('minPrice')} /><input className="field" type="number" placeholder="Max ₹" value={filters.maxPrice} onChange={set('maxPrice')} /></div>
        <label className="text-xs text-muted">From<input className="field" type="date" value={filters.from} onChange={set('from')} /></label>
        <label className="text-xs text-muted">To<input className="field" type="date" value={filters.to} onChange={set('to')} /></label>
        <div className="flex items-end gap-2 lg:col-span-2">
          <button className="btn">Search</button>
          <button type="button" className="btn-ghost" onClick={() => { setFilters(emptyFilters); load(emptyFilters); }}>Clear</button>
        </div>
      </form>

      {notice && <p role="status" className={`border-l-4 px-3 py-2 text-sm ${notice.ok ? 'border-ink' : 'border-stamp text-stamp'}`}>{notice.text}</p>}

      {events.length === 0 ? <p className="py-16 text-center font-display text-2xl text-muted">No events match. Try widening the search.</p> : (
        <div className="grid gap-5 lg:grid-cols-2">
          {events.map((ev) => (
            <EventCard key={ev.id} event={ev} isAdmin={isAdmin}
              onBook={(t) => run(() => api(`/events/${ev.id}/book`, { method: 'POST', body: { tickets: t } }), `Booked ${t} ticket${t > 1 ? 's' : ''} for ${ev.name}`)}
              onEdit={() => setEditing(ev)}
              onDelete={() => { if (confirm(`Delete ${ev.name}?`)) run(() => api(`/events/${ev.id}`, { method: 'DELETE' }), 'Event deleted'); }}
              onAddSeats={() => { const n = Number(prompt('How many seats to add?')); if (n) run(() => api(`/events/${ev.id}/add-seats`, { method: 'POST', body: { seats: n } }), `Added ${n} seats`); }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
