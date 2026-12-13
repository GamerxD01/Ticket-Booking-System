import { FormEvent, useState } from 'react';
import { EventItem } from '../api';

export type EventDraft = Omit<EventItem, 'id'>;
const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];
const toLocalInput = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export default function EventForm({ initial, onSubmit, onCancel }: { initial?: EventItem; onSubmit(d: EventDraft): Promise<void>; onCancel(): void }) {
  const [d, setD] = useState<EventDraft>(initial ?? { code: '', name: '', venue: '', category: 'concert', startsAt: new Date(Date.now() + 864e5 * 7).toISOString(), price: 0, seats: 100 });
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try { await onSubmit(d); } catch (err) { setError((err as Error).message); }
  };
  return (
    <form onSubmit={submit} className="grid gap-4 border-2 border-ink bg-white/70 p-5 sm:grid-cols-2">
      <h2 className="font-display text-2xl font-bold sm:col-span-2">{initial ? 'Edit event' : 'New event'}</h2>
      <input className="field" placeholder="Event code" value={d.code} onChange={(e) => setD({ ...d, code: e.target.value })} required />
      <input className="field" placeholder="Name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} required />
      <input className="field" placeholder="Venue" value={d.venue} onChange={(e) => setD({ ...d, venue: e.target.value })} required />
      <select className="field" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
      <input className="field" type="datetime-local" value={toLocalInput(d.startsAt)} onChange={(e) => setD({ ...d, startsAt: new Date(e.target.value).toISOString() })} required />
      <div className="flex gap-4">
        <label className="flex-1 text-xs text-muted">Price (₹)<input className="field" type="number" min={0} step="0.01" value={d.price} onChange={(e) => setD({ ...d, price: Number(e.target.value) })} /></label>
        <label className="flex-1 text-xs text-muted">Seats<input className="field" type="number" min={0} value={d.seats} onChange={(e) => setD({ ...d, seats: Math.floor(Number(e.target.value)) })} /></label>
      </div>
      {error && <p className="text-sm text-stamp sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2"><button className="btn">Save</button><button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}
