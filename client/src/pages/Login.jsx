import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { Alert } from '../components/ui.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email.trim(), form.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container section auth">
      <div className="auth__panel">
        <div className="auth__aside">
          <span className="pill">🔎 Campus Find</span>
          <h2>Welcome back</h2>
          <p className="muted">
            Sign in to track your lost reports, review ownership claims and get notified the moment your item
            turns up.
          </p>
          <ul className="ticks">
            <li>Verification-scored claims</li>
            <li>Instant in-app notifications</li>
            <li>Smart match suggestions</li>
          </ul>
        </div>

        <div className="card form auth__form">
          <h1>Sign in</h1>
          {error ? <Alert tone="error">{error}</Alert> : null}

          <form onSubmit={submit} className="stack">
            <label className="field">
              <span className="field__label">Campus email</span>
              <input
                className="input"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                required
              />
            </label>
            <label className="field">
              <span className="field__label">Password</span>
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                required
              />
            </label>
            <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <p className="muted small center">
            New here? <Link className="link" to="/register">Create an account</Link>
          </p>

        </div>
      </div>
    </div>
  );
}
