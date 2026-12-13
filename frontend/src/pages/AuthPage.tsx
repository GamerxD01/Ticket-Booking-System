import { FormEvent, useState } from 'react';
import { useAuth } from '../auth';

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
    } catch (err) { setError((err as Error).message); }
  };

  return (
    <div className="grid gap-10 md:grid-cols-2 md:items-center">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-stamp">Admit one</p>
        <h1 className="mt-2 font-display text-5xl font-bold leading-tight md:text-6xl">Concerts, talks, matches & plays — one stub away.</h1>
      </div>
      <form onSubmit={submit} className="border-2 border-ink bg-white/60 p-6 shadow-[6px_6px_0_var(--color-ink)]">
        <h2 className="font-display text-2xl font-bold">{mode === 'login' ? 'Log in' : 'Create account'}</h2>
        <div className="mt-6 space-y-4">
          {mode === 'register' && <input className="field" placeholder="Name" value={form.name} onChange={set('name')} required />}
          <input className="field" type="email" placeholder="Email" value={form.email} onChange={set('email')} required />
          <input className="field" type="password" placeholder="Password (min 6)" value={form.password} onChange={set('password')} required minLength={6} />
        </div>
        {error && <p className="mt-4 text-sm text-stamp">{error}</p>}
        <button className="btn mt-6 w-full">{mode === 'login' ? 'Log in' : 'Register'}</button>
        <button type="button" className="btn-ghost mt-2 w-full justify-center" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}
        </button>
      </form>
    </div>
  );
}
