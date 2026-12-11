import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CLAIM_STATUS_TONES, formatDateTime, initials } from '../constants.js';
import { Badge, ScoreBar } from './ui.jsx';

/**
 * A claim card. `mode` = 'received' (I own the item, I decide)
 * or 'sent' (I am the claimant).
 */
export default function ClaimCard({ claim, mode, onApprove, onReject, onCancel, busy }) {
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);

  const status = claim.status;
  const canDecide = mode === 'received' && status === 'pending';
  const canCancel = mode === 'sent' && status === 'pending';

  return (
    <article className="card claim">
      <header className="claim__head">
        <div className="claim__who">
          <span className="avatar">{initials(mode === 'received' ? claim.claimant?.name : claim.item?.title)}</span>
          <div>
            <strong>{mode === 'received' ? claim.claimant?.name : claim.item?.title}</strong>
            <div className="muted small">
              {mode === 'received' ? (
                <>
                  {claim.claimant?.department ? `${claim.claimant.department} · ` : ''}
                  {claim.claimant?.email || 'contact hidden'}
                </>
              ) : (
                <>Claim submitted {formatDateTime(claim.createdAt)}</>
              )}
            </div>
          </div>
        </div>
        <Badge tone={CLAIM_STATUS_TONES[status] || 'muted'}>{status}</Badge>
      </header>

      {mode === 'received' ? (
        <p className="claim__item muted small">
          on <Link to={`/items/${claim.itemId}`}>{claim.item?.title}</Link>
        </p>
      ) : (
        <p className="claim__item muted small">
          on <Link to={`/items/${claim.itemId}`}>{claim.item?.title}</Link> · reported by{' '}
          {claim.item?.ownerId ? `user #${claim.item.ownerId}` : 'another student'}
        </p>
      )}

      {claim.message ? <p className="claim__message">“{claim.message}”</p> : null}

      {claim.questionsTotal > 0 ? (
        <div className="claim__verify">
          <ScoreBar score={claim.verificationScore} passed={claim.verificationPassed} />
          <p className="muted tiny">
            {claim.questionsCorrect} of {claim.questionsTotal} verification answers matched
          </p>
        </div>
      ) : (
        <p className="muted tiny">No verification questions were set for this item — decide manually.</p>
      )}

      {claim.answers?.length ? (
        <details className="claim__answers">
          <summary>View submitted answers</summary>
          <ul>
            {claim.answers.map((a, i) => (
              <li key={a.questionId ?? i}>
                <span className="muted small">{a.question}</span>
                <div className="claim__answer-row">
                  <strong>{a.answer || <em className="muted">no answer given</em>}</strong>
                  {typeof a.correct === 'boolean' ? (
                    <Badge tone={a.correct ? 'ok' : 'danger'}>{a.correct ? 'matched' : 'no match'}</Badge>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {claim.decisionNote ? (
        <p className="muted small claim__note">Decision note: {claim.decisionNote}</p>
      ) : null}

      {canDecide || canCancel ? (
        <footer className="claim__actions">
          {canDecide ? (
            <>
              {showNote ? (
                <input
                  className="input"
                  placeholder="Optional note for the claimant"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              ) : null}
              <div className="row gap-sm wrap">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  disabled={busy}
                  onClick={() => onApprove?.(claim, note)}
                >
                  ✓ Approve & hand over
                </button>
                <button
                  type="button"
                  className="btn btn--danger btn--sm"
                  disabled={busy}
                  onClick={() => onReject?.(claim, note)}
                >
                  ✕ Reject
                </button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShowNote((v) => !v)}>
                  {showNote ? 'Hide note' : 'Add note'}
                </button>
              </div>
            </>
          ) : null}

          {canCancel ? (
            <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => onCancel?.(claim)}>
              Withdraw claim
            </button>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}
