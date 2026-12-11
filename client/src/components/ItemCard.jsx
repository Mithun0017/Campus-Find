import { Link } from 'react-router-dom';
import PosterImage from './PosterImage.jsx';
import { STATUS_LABELS, STATUS_TONES, formatDate, initials, timeAgo } from '../constants.js';
import { Badge } from './ui.jsx';

export default function ItemCard({ item, eager = false }) {
  return (
    <Link to={`/items/${item.id}`} className="card item-card">
      <div className="item-card__media">
        <PosterImage src={item.imageUrl} alt={item.title} category={item.category} eager={eager} />
        <span className="item-card__scrim" aria-hidden="true" />

        <span className={`badge badge--${item.type} item-card__type`}>
          <span aria-hidden="true">{item.type === 'lost' ? '🔻' : '✅'}</span>
          {item.type === 'lost' ? 'Lost' : 'Found'}
        </span>

        {item.questionCount > 0 ? (
          <span className="badge badge--brand item-card__shield" title="Ownership verification required">
            🛡 {item.questionCount} question{item.questionCount > 1 ? 's' : ''}
          </span>
        ) : null}

        {item.status !== 'open' ? (
          <span className={`badge badge--${STATUS_TONES[item.status]} item-card__status`}>
            {STATUS_LABELS[item.status]}
          </span>
        ) : null}
      </div>

      <div className="item-card__body">
        <h3 className="item-card__title">{item.title}</h3>
        <p className="muted small clamp-2">{item.description}</p>

        <ul className="meta">
          <li title="Location">
            <span aria-hidden="true">📍</span> {item.location}
          </li>
          <li title={item.type === 'lost' ? 'Lost on' : 'Found on'}>
            <span aria-hidden="true">🗓</span> {formatDate(item.dateOccurred)}
          </li>
          <li title="Category">
            <span aria-hidden="true">🏷</span> {item.category}
          </li>
        </ul>

        <div className="item-card__foot">
          <span className="avatar avatar--xs" title={`Reported by ${item.owner.name}`}>
            {initials(item.owner.name)}
          </span>
          <span className="muted small item-card__owner">{item.owner.name}</span>
          <span className="spacer" />
          <span className="muted tiny">{timeAgo(item.createdAt)}</span>
        </div>

        {item.pendingClaims > 0 ? (
          <div className="item-card__claims">
            <Badge tone="warn">📨 {item.pendingClaims} pending claim{item.pendingClaims > 1 ? 's' : ''}</Badge>
          </div>
        ) : null}
      </div>
    </Link>
  );
}
