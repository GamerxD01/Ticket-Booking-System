export interface EventItem { id: number; code: string; name: string; venue: string; category: string; startsAt: string; price: number; seats: number }
export interface Booking { id: number; tickets: number; totalPrice: number; status: 'confirmed' | 'cancelled'; bookedAt: string; event: { id: number; name: string; venue: string; startsAt: string; code: string } }
export interface User { id: number; name: string; email: string; role: 'user' | 'admin' }

/** Thin fetch wrapper: attaches the JWT and turns API errors into thrown Error(message). */
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${import.meta.env.VITE_API_URL ?? ''}/api${path}`, {
    method: options.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? 'Request failed');
  return data as T;
}

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const hasStarted = (iso: string) => new Date(iso) <= new Date();
