import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container section">
      <div className="empty">
        <div className="empty__icon">🧭</div>
        <h1>Page not found</h1>
        <p className="muted">That link does not exist — maybe the item was already returned?</p>
        <div className="row gap-sm center">
          <Link className="btn btn--primary" to="/">
            Back home
          </Link>
          <Link className="btn btn--outline" to="/browse">
            Browse items
          </Link>
        </div>
      </div>
    </div>
  );
}
