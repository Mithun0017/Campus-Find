import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { Alert, Field } from '../components/ui.jsx';
import { DEPARTMENTS } from '../constants.js';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    role: 'student',
    department: DEPARTMENTS[0],
    phone: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    if (form.password.length < 10) return setError('Password must be at least 10 characters.');

    setBusy(true);
    try {
      await register({
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
        department: form.department,
        phone: form.phone,
      });
      navigate('/dashboard', { replace: true });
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
          <span className="pill">🎓 Join Campus Find</span>
          <h2>One account, whole campus</h2>
          <p className="muted">
            Report lost belongings, hand in found items and verify ownership — all in one place.
          </p>
          <ul className="ticks">
            <li>Free for students, staff and admins</li>
            <li>Set secret questions on found items</li>
            <li>Get notified when someone claims your item</li>
          </ul>
        </div>

        <div className="card form auth__form">
          <h1>Create your account</h1>
          {error ? <Alert tone="error">{error}</Alert> : null}

          <form onSubmit={submit} className="stack">
            <Field label="Full name" required>
              <input className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Your full name" required />
            </Field>

            <Field label="Campus email" required>
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(e) => set({ email: e.target.value })}
                placeholder="you@example.com"
                required
              />
            </Field>

            <div className="row gap-sm">
              <Field label="I am a" required>
                <select className="input" value={form.role} onChange={(e) => set({ role: e.target.value })}>
                  <option value="student">Student</option>
                  <option value="staff">Staff / Faculty</option>
                </select>
              </Field>
              <Field label="Department">
                <select className="input" value={form.department} onChange={(e) => set({ department: e.target.value })}>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Phone" hint="Optional — used for handover coordination.">
              <input className="input" value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+91 …" />
            </Field>

            <div className="row gap-sm">
              <Field label="Password" required>
                <input
                  className="input"
                  type="password"
                  value={form.password}
                  onChange={(e) => set({ password: e.target.value })}
                  required
                />
              </Field>
              <Field label="Confirm password" required>
                <input
                  className="input"
                  type="password"
                  value={form.confirm}
                  onChange={(e) => set({ confirm: e.target.value })}
                  required
                />
              </Field>
            </div>

            <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
              {busy ? 'Creating account…' : 'Create account'}
            </button>
          </form>

          <p className="muted small center">
            Already registered? <Link className="link" to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
