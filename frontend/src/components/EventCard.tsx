import { useState } from 'react';
import { EventItem, hasStarted, rupees, when } from '../api';

interface Props { event: EventItem; isAdmin: boolean; onBook(tickets: number): Promise<void>; onEdit(): void; onDelete(): void; onAddSeats(): void }

/** An event rendered as a ticket stub: details on the left, perforated tear-off with the Book action on the right. */
export default function EventCard({ event, isAdmin, onBook, onEdit, onDelete, onAddSeats }: Props) {
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  const started = hasStarted(event.startsAt);
  const soldOut = event.seats === 0;
  const blocked = started || soldOut;

  const book = async () => { setBusy(true); try { await onBook(tickets); setTickets(1); } finally { setBusy(false); } };

  return (
    <article className="flex flex-col border-2 border-ink bg-white/70 sm:flex-row">
      <div className="flex-1 p-5">
        <div className="flex items-center justify-between font-mono text-xs uppercase tracking-wider text-muted">
          <span>{event.category}</span><span>#{event.code}</span>
        </div>
        <h3 className="mt-2 font-display text-2xl font-bold leading-snug">{event.name}</h3>
        <p className="mt-1 text-sm text-muted">{event.venue}</p>
        <p className="mt-3 font-mono text-sm">{when(event.startsAt)}</p>
        {isAdmin && (
          <div className="mt-4 flex gap-1 border-t border-ink/10 pt-3 text-xs">
            <button className="btn-ghost" onClick={onEdit}>Edit</button>
            <button className="btn-ghost" onClick={onAddSeats}>+ Seats</button>
            <button className="btn-ghost text-stamp" onClick={onDelete}>Delete</button>
          </div>
        )}
      </div>
      <div className="perforation hidden w-3 bg-ink/5 sm:block" aria-hidden />
      <div className="flex flex-col justify-between gap-3 border-t-2 border-dashed border-ink/30 p-5 sm:w-48 sm:border-t-0 sm:border-l-2">
        <div>
          <p className="font-display text-3xl font-bold">{rupees(event.price)}</p>
          <p className={`font-mono text-xs ${soldOut ? 'text-stamp' : 'text-muted'}`}>{soldOut ? 'SOLD OUT' : `${event.seats} seats left`}</p>
        </div>
        <div className="flex gap-2">
          <input aria-label="Tickets" type="number" min={1} max={Math.max(event.seats, 1)} value={tickets} disabled={blocked}
            onChange={(e) => setTickets(Math.max(1, Math.min(event.seats, Math.floor(Number(e.target.value) || 1))))}
            className="w-14 border-2 border-ink bg-transparent px-2 text-center font-mono disabled:opacity-30" />
          <button className="btn flex-1 whitespace-nowrap" disabled={blocked || busy} onClick={book}>
            {started ? 'Started' : soldOut ? 'Sold out' : 'Book'}
          </button>
        </div>
      </div>
    </article>
  );
}
