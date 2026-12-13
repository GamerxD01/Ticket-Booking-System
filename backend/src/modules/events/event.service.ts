import { conflict, notFound } from '../../shared/errors';
import { toCents, toEventDto } from './event.mapper';
import { EventRepository } from './event.repository';

export interface EventInput {
  code: string; name: string; venue: string; category: string;
  startsAt: string; price: number; seats: number;
}
export interface SearchInput {
  name?: string; venue?: string; category?: string; from?: string; to?: string;
  minPrice?: number; maxPrice?: number;
}

export class EventService {
  constructor(private readonly events: EventRepository, private readonly clock: () => Date = () => new Date()) {}

  private getOrThrow(id: number) {
    const event = this.events.findById(id);
    if (!event) throw notFound('Event not found');
    return event;
  }

  private assertCodeFree(code: string, ownId?: number) {
    const existing = this.events.findByCode(code);
    if (existing && existing.id !== ownId) throw conflict(`Event code "${code}" is already in use`);
  }

  create(input: EventInput) {
    this.assertCodeFree(input.code);
    return toEventDto(this.events.create({
      code: input.code, name: input.name, venue: input.venue, category: input.category,
      starts_at: new Date(input.startsAt).toISOString(), price_cents: toCents(input.price), seats_available: input.seats,
    }));
  }

  search(q: SearchInput = {}) {
    return this.events.search({
      name: q.name, venue: q.venue, category: q.category,
      from: q.from && new Date(q.from).toISOString(), to: q.to && new Date(q.to).toISOString(),
      minPriceCents: q.minPrice === undefined ? undefined : toCents(q.minPrice),
      maxPriceCents: q.maxPrice === undefined ? undefined : toCents(q.maxPrice),
    }, this.clock().toISOString()).map(toEventDto);
  }

  update(id: number, patch: Partial<EventInput>) {
    const current = this.getOrThrow(id);
    if (patch.code) this.assertCodeFree(patch.code, id);
    return toEventDto(this.events.update({
      ...current,
      code: patch.code ?? current.code,
      name: patch.name ?? current.name,
      venue: patch.venue ?? current.venue,
      category: patch.category ?? current.category,
      starts_at: patch.startsAt ? new Date(patch.startsAt).toISOString() : current.starts_at,
      price_cents: patch.price === undefined ? current.price_cents : toCents(patch.price),
      seats_available: patch.seats ?? current.seats_available,
    }));
  }

  remove(id: number) {
    if (!this.events.delete(id)) throw notFound('Event not found');
  }

  addSeats(id: number, seats: number) {
    this.getOrThrow(id);
    this.events.addSeats(id, seats);
    return toEventDto(this.getOrThrow(id));
  }
}
