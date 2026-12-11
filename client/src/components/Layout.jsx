import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { initials } from '../constants.js';

/** Nav link that is aware of the ?type= query so Lost/Found highlight correctly. */
function NavItem({ to, match, children }) {
  const location = useLocation();
  const [params] = useSearchParams();
  const type = params.get('type') || 'all';
  const isActive =
    location.pathname === match.pathname && (match.type === undefined || match.type === type);
  return (
    <Link to={to} className={`nav__link ${isActive ? 'active' : ''}`}>
      {children}
    </Link>
  );
}

function NotificationBell() {
  const { isAuthenticated } = useAuth();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnread(0);
      return undefined;
    }
    let cancelled = false;
    const tick = () =>
      api
        .get('/api/notifications/count')
        .then((d) => !cancelled && setUnread(d.unread))
        .catch(() => {});
    tick();
    const timer = setInterval(tick, 20000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isAuthenticated]);

  if (!isAuthenticated) return null;

  return (
    <Link to="/notifications" className="icon-btn bell" aria-label={`Notifications (${unread} unread)`}>
      <span aria-hidden="true">🔔</span>
      {unread > 0 ? <span className="bell__dot">{unread > 9 ? '9+' : unread}</span> : null}
    </Link>
  );
}

function UserMenu() {
  const { user, logout, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  if (!user) {
    return (
      <div className="nav__auth">
        <Link className="btn btn--ghost btn--sm" to="/login">
          Sign in
        </Link>
        <Link className="btn btn--primary btn--sm" to="/register">
          Create account
        </Link>
      </div>
    );
  }

  return (
    <div className="usermenu" ref={ref}>
      <button type="button" className="usermenu__trigger" onClick={() => setOpen((v) => !v)}>
        <span className="avatar avatar--sm">{initials(user.name)}</span>
        <span className="usermenu__name">{user.name.split(' ')[0]}</span>
        <span className="usermenu__caret" aria-hidden="true">
          ▾
        </span>
      </button>
      {open ? (
        <div className="usermenu__panel">
          <div className="usermenu__head">
            <strong>{user.name}</strong>
            <span className="muted small">{user.email}</span>
            <span className={`badge badge--${user.role === 'admin' ? 'brand' : user.role === 'staff' ? 'info' : 'muted'}`}>
              {user.role}
            </span>
          </div>
          <button type="button" className="menu-item" onClick={() => { setOpen(false); navigate('/dashboard'); }}>
            🗂 My dashboard
          </button>
          <button type="button" className="menu-item" onClick={() => { setOpen(false); navigate('/report'); }}>
            ➕ Report an item
          </button>
          <button type="button" className="menu-item" onClick={() => { setOpen(false); navigate('/notifications'); }}>
            🔔 Notifications
          </button>
          {isAdmin ? (
            <button type="button" className="menu-item" onClick={() => { setOpen(false); navigate('/admin'); }}>
              🛡 Admin panel
            </button>
          ) : null}
          <div className="menu-sep" />
          <button
            type="button"
            className="menu-item menu-item--danger"
            onClick={() => {
              setOpen(false);
              logout();
              navigate('/');
            }}
          >
            ⎋ Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

function GlobalSearch() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [value, setValue] = useState(params.get('q') || '');

  useEffect(() => {
    if (location.pathname === '/browse') setValue(params.get('q') || '');
  }, [params, location.pathname]);

  const submit = (e) => {
    e.preventDefault();
    navigate(`/browse${value.trim() ? `?q=${encodeURIComponent(value.trim())}` : ''}`);
  };

  return (
    <form className="nav__search" onSubmit={submit} role="search">
      <span aria-hidden="true">🔍</span>
      <input
        type="search"
        placeholder="Search lost & found items…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label="Search items"
      />
    </form>
  );
}

export default function Layout() {
  const { ready } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname]);

  return (
    <div className="app">
      <header className="nav">
        <div className="nav__inner container">
          <Link to="/" className="brand" aria-label="Campus Find home">
            <span className="brand__mark" aria-hidden="true">
              🔎
            </span>
            <span className="brand__text">
              Campus<strong>Find</strong>
            </span>
          </Link>

          <nav className={`nav__links ${menuOpen ? 'is-open' : ''}`}>
            <NavItem to="/browse" match={{ pathname: '/browse', type: 'all' }}>
              Browse
            </NavItem>
            <NavItem to="/browse?type=lost" match={{ pathname: '/browse', type: 'lost' }}>
              Lost
            </NavItem>
            <NavItem to="/browse?type=found" match={{ pathname: '/browse', type: 'found' }}>
              Found
            </NavItem>
            <NavItem to="/report" match={{ pathname: '/report' }}>
              Report
            </NavItem>
          </nav>

          <div className="nav__right">
            <GlobalSearch />
            <NotificationBell />
            {ready ? <UserMenu /> : <span className="nav__skeleton" />}
            <button
              type="button"
              className="icon-btn nav__burger"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle navigation"
            >
              ☰
            </button>
          </div>
        </div>
      </header>

      <main className="main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container footer__inner">
          <div>
            <div className="brand brand--footer">
              <span className="brand__mark" aria-hidden="true">
                🔎
              </span>
              <span className="brand__text">
                Campus<strong>Find</strong>
              </span>
            </div>
            <p className="muted small">
              Smart campus lost &amp; found with secure ownership verification.
            </p>
          </div>
          <div className="footer__cols">
            <div>
              <h4>Explore</h4>
              <Link to="/browse?type=lost">Lost items</Link>
              <Link to="/browse?type=found">Found items</Link>
              <Link to="/report">Report an item</Link>
            </div>
            <div>
              <h4>Account</h4>
              <Link to="/dashboard">Dashboard</Link>
              <Link to="/notifications">Notifications</Link>
              <Link to="/login">Sign in</Link>
            </div>
          </div>
        </div>
        <div className="container footer__base muted small">
          © {new Date().getFullYear()} Campus Find
        </div>
      </footer>
    </div>
  );
}
