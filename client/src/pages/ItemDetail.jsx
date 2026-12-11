import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import ClaimCard from '../components/ClaimCard.jsx';
import PosterImage from '../components/PosterImage.jsx';
import {
  Alert,
  Badge,
  Confirm,
  EmptyState,
  Field,
  Modal,
  PageLoader,
  ScoreBar,
  useToast,
} from '../components/ui.jsx';
import { STATUS_LABELS, STATUS_TONES, categoryIcon, formatDate, formatDateTime, initials } from '../constants.js';

export default function ItemDetail() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [item, setItem] = useState(null);
  const [matches, setMatches] = useState([]);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [claimOpen, setClaimOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [answers, setAnswers] = useState({});
  const [claimResult, setClaimResult] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [itemRes, matchRes] = await Promise.all([
        api.get(`/api/items/${id}`),
        api.get(`/api/items/${id}/matches`).catch(() => ({ matches: [] })),
      ]);
      setItem(itemRes.item);
      setMatches(matchRes.matches || []);
      if (itemRes.item.isOwner) {
        const received = await api.get('/api/claims/received');
        setClaims(received.claims.filter((c) => Number(c.itemId) === Number(id)));
      } else {
        setClaims([]);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const submitClaim = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        message,
        answers: (item.questions || []).map((q) => ({ questionId: q.id, answer: answers[q.id] ?? '' })),
      };
      const res = await api.post(`/api/claims/items/${item.id}`, payload);
      setClaimResult(res.claim);
      toast.success('Claim submitted — the reporter has been notified.');
      load();
    } catch (e2) {
      toast.error(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const decide = async (claim, note, action) => {
    setBusy(true);
    try {
      await api.post(`/api/claims/${claim.id}/${action}`, { note });
      toast.success(action === 'approve' ? 'Claim approved — the item is marked as claimed.' : 'Claim rejected.');
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const removeItem = async () => {
    setBusy(true);
    try {
      await api.del(`/api/items/${item.id}`);
      toast.success('Listing deleted.');
      navigate('/dashboard');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  const saveEdit = async () => {
    setBusy(true);
    try {
      const res = await api.patch(`/api/items/${item.id}`, draft);
      setItem(res.item);
      setEditOpen(false);
      toast.success('Listing updated.');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageLoader label="Loading item…" />;

  if (error) {
    return (
      <div className="container section">
        <EmptyState icon="🕳" title="Item not available" action={<Link className="btn btn--outline" to="/browse">Back to browse</Link>}>
          {error}
        </EmptyState>
      </div>
    );
  }

  const canClaim = isAuthenticated && !item.isOwner && item.status === 'open';

  return (
    <div className="container section">
      <nav className="crumbs muted small">
        <Link to="/browse">Browse</Link>
        <span>/</span>
        <Link to={`/browse?type=${item.type}`}>{item.type === 'lost' ? 'Lost' : 'Found'}</Link>
        <span>/</span>
        <span>{item.title}</span>
      </nav>

      <div className="detail">
        <div className="detail__main">
          <div className="detail__hero card">
            <div className="detail__media">
              <PosterImage
                src={item.imageUrl}
                alt={item.title}
                category={item.category}
                eager
                className="detail__poster"
              />
              <span className="detail__media-tag">
                <span aria-hidden="true">{categoryIcon(item.category)}</span> {item.category}
              </span>
            </div>

            <div className="detail__info">
              <div className="row gap-sm wrap">
                <Badge tone={item.type}>{item.type === 'lost' ? 'Lost' : 'Found'}</Badge>
                <Badge tone={STATUS_TONES[item.status]}>{STATUS_LABELS[item.status]}</Badge>
                <Badge tone="muted">{item.category}</Badge>
                {item.questionCount > 0 ? <Badge tone="brand">🛡 Ownership verification</Badge> : null}
              </div>

              <h1 className="detail__title">{item.title}</h1>
              <p className="detail__desc">{item.description}</p>

              <dl className="facts">
                <div>
                  <dt>Location</dt>
                  <dd>
                    {item.location}{' '}
                    <Link className="link-quiet" to={`/browse?location=${encodeURIComponent(item.location)}`}>
                      (view all)
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt>{item.type === 'lost' ? 'Lost since' : 'Found on'}</dt>
                  <dd>{formatDate(item.dateOccurred)}</dd>
                </div>
                <div>
                  <dt>Colour</dt>
                  <dd>{item.color || '—'}</dd>
                </div>
                <div>
                  <dt>Reported</dt>
                  <dd>{formatDateTime(item.createdAt)}</dd>
                </div>
              </dl>

              <div className="detail__actions">
                {canClaim ? (
                  <button type="button" className="btn btn--primary" onClick={() => setClaimOpen(true)}>
                    🛡 Claim ownership
                  </button>
                ) : null}
                {!isAuthenticated ? (
                  <>
                    <Link className="btn btn--primary" to="/login" state={{ from: { pathname: `/items/${item.id}` } }}>
                      Sign in to claim
                    </Link>
                    <span className="muted small">Verification protects the real owner.</span>
                  </>
                ) : null}
                {item.isOwner ? (
                  <>
                    <span className="muted small">This is your listing.</span>
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={() => {
                        setDraft({
                          title: item.title,
                          description: item.description,
                          category: item.category,
                          color: item.color || '',
                          location: item.location,
                          dateOccurred: item.dateOccurred,
                          status: item.status,
                          contact: item.contact || '',
                        });
                        setEditOpen(true);
                      }}
                    >
                      ✏️ Edit
                    </button>
                    <button type="button" className="btn btn--danger btn--sm" onClick={() => setConfirmDelete(true)}>
                      🗑 Delete
                    </button>
                  </>
                ) : null}
                {item.status !== 'open' && !item.isOwner ? (
                  <Alert tone="info">
                    This listing is <strong>{STATUS_LABELS[item.status].toLowerCase()}</strong> and no longer accepts
                    claims.
                  </Alert>
                ) : null}
              </div>
            </div>
          </div>

          {item.questions?.length ? (
            <section className="card detail__block">
              <h2>🛡 Ownership verification questions</h2>
              <p className="muted small">
                The reporter set these questions. Only the genuine owner is expected to know the answers — the
                finder sees how well your answers match.
              </p>
              <ol className="qlist">
                {item.questions.map((q) => (
                  <li key={q.id}>
                    {q.question}
                    {item.isOwner && q.answer ? <em className="owner-answer"> expected: “{q.answer}”</em> : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {matches.length ? (
            <section className="card detail__block">
              <h2>✨ Possible matches</h2>
              <p className="muted small">
                Our matcher compared category, location, colour, keywords and dates against other open listings.
              </p>
              <div className="matches">
                {matches.map((m) => (
                  <div className="match" key={m.item.id}>
                    <div className="match__score">
                      <strong>{m.score}%</strong>
                      <span className="muted tiny">match</span>
                    </div>
                    <div className="match__body">
                      <Link to={`/items/${m.item.id}`} className="match__title">
                        {m.item.title}
                      </Link>
                      <div className="row gap-xs wrap">
                        <Badge tone={m.item.type}>{m.item.type === 'lost' ? 'Lost' : 'Found'}</Badge>
                        {m.reasons.map((r) => (
                          <span className="chip chip--sm" key={r}>
                            {r}
                          </span>
                        ))}
                      </div>
                      <p className="muted tiny">
                        {m.item.location} · {formatDate(m.item.dateOccurred)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {item.isOwner ? (
            <section className="card detail__block">
              <h2>📨 Claims on this item ({claims.length})</h2>
              {claims.length ? (
                <div className="stack">
                  {claims.map((c) => (
                    <ClaimCard
                      key={c.id}
                      claim={c}
                      mode="received"
                      busy={busy}
                      onApprove={(claim, note) => decide(claim, note, 'approve')}
                      onReject={(claim, note) => decide(claim, note, 'reject')}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState icon="📭" title="No claims yet">
                  When someone claims this item you will get a notification here.
                </EmptyState>
              )}
            </section>
          ) : null}
        </div>

        <aside className="detail__aside">
          <div className="card reporter">
            <span className="avatar avatar--lg">{initials(item.owner.name)}</span>
            <h3>{item.owner.name}</h3>
            <p className="muted small">
              {item.owner.department || 'Campus member'}
              <br />
              <span className="badge badge--muted">{item.owner.role}</span>
            </p>
            {item.isOwner ? (
              <div className="reporter__contact">
                <span className="muted tiny">Your handover contact</span>
                <strong>{item.contact || 'Not set — add one so approved claimants can reach you'}</strong>
              </div>
            ) : (
              <p className="muted tiny">
                For safety, contact details are shared only after the reporter approves a verified claim. Sign in
                and claim this item to start the process.
              </p>
            )}
          </div>

          <div className="card safety">
            <h4>🛡 Safety tips</h4>
            <ul className="ticks">
              <li>Always meet in a public campus spot.</li>
              <li>Never share OTPs or bank details.</li>
              <li>Ask for a second proof of ownership if unsure.</li>
            </ul>
          </div>

          <div className="card">
            <h4>Need to report a loss?</h4>
            <p className="muted small">
              Post it and our matcher will surface likely found items for you.
            </p>
            <Link className="btn btn--outline btn--sm btn--block" to="/report">
              Report an item
            </Link>
          </div>
        </aside>
      </div>

      <Modal
        open={claimOpen}
        title="Claim ownership"
        onClose={() => {
          setClaimOpen(false);
          setClaimResult(null);
        }}
        width={560}
      >
        {claimResult ? (
          <div className="stack">
            <Alert tone={claimResult.verificationPassed ? 'success' : 'warn'}>
              {claimResult.verificationPassed
                ? 'All your answers matched. The reporter has been notified and can approve your claim.'
                : 'Your claim was submitted. Some answers did not match, so the reporter will review it manually.'}
            </Alert>
            {claimResult.questionsTotal > 0 ? (
              <ScoreBar score={claimResult.verificationScore} passed={claimResult.verificationPassed} />
            ) : null}
            <p className="muted small">
              You will receive a notification as soon as {item.owner.name} decides. Track it in your dashboard.
            </p>
          </div>
        ) : (
          <form onSubmit={submitClaim} className="stack">
            <Alert tone="info">
              Answer as much as you can — answers are compared loosely (case, punctuation and filler words are
              ignored).
            </Alert>

            {item.questions?.length ? (
              item.questions.map((q, index) => (
                <Field key={q.id} label={`${index + 1}. ${q.question}`}>
                  <input
                    className="input"
                    value={answers[q.id] ?? ''}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Your answer"
                  />
                </Field>
              ))
            ) : (
              <p className="muted small">
                The reporter did not set verification questions — add a message explaining why this is yours.
              </p>
            )}

            <Field label="Message to the reporter">
              <textarea
                className="input"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Where did you lose it? Any identifying detail…"
              />
            </Field>

            <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
              {busy ? 'Submitting…' : 'Submit claim'}
            </button>
          </form>
        )}
      </Modal>

      <Modal
        open={editOpen}
        title="Edit listing"
        onClose={() => setEditOpen(false)}
        width={620}
        footer={
          <>
            <button type="button" className="btn btn--ghost" onClick={() => setEditOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn--primary" onClick={saveEdit} disabled={busy}>
              Save changes
            </button>
          </>
        }
      >
        {draft ? (
          <div className="stack">
            <Field label="Title">
              <input className="input" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </Field>
            <Field label="Description">
              <textarea
                className="input"
                rows={3}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>
            <div className="row gap-sm">
              <Field label="Location">
                <input className="input" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
              </Field>
              <Field label="Colour">
                <input className="input" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} />
              </Field>
            </div>
            <div className="row gap-sm">
              <Field label="Date">
                <input
                  className="input"
                  type="date"
                  value={draft.dateOccurred}
                  onChange={(e) => setDraft({ ...draft, dateOccurred: e.target.value })}
                />
              </Field>
              <Field label="Status">
                <select className="input" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
                  {Object.entries(STATUS_LABELS)
                    .filter(([k]) => k !== 'closed')
                    .map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                </select>
              </Field>
            </div>
            <Field label="Contact for the claimant">
              <input className="input" value={draft.contact} onChange={(e) => setDraft({ ...draft, contact: e.target.value })} />
            </Field>
          </div>
        ) : null}
      </Modal>

      <Confirm
        open={confirmDelete}
        danger
        title="Delete this listing?"
        body="This permanently removes the item and all of its claims. This cannot be undone."
        confirmLabel="Delete listing"
        onConfirm={removeItem}
        onClose={() => setConfirmDelete(false)}
      />

    </div>
  );
}
