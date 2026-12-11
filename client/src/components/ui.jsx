import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

/* ------------------------------------------------------------------ toasts */

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message, tone = 'info') => {
      const id = (idRef.current += 1);
      setToasts((list) => [...list, { id, message, tone }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  const value = useMemo(
    () => ({
      toast: push,
      success: (m) => push(m, 'success'),
      error: (m) => push(m, 'error'),
      info: (m) => push(m, 'info'),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}`} onClick={() => dismiss(t.id)}>
            <span className="toast__icon">
              {t.tone === 'success' ? '✓' : t.tone === 'error' ? '!' : 'i'}
            </span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

/* ----------------------------------------------------------------- primitives */

export function Spinner({ label }) {
  return (
    <div className="spinner-wrap">
      <div className="spinner" />
      {label ? <p className="muted">{label}</p> : null}
    </div>
  );
}

/** Shimmering placeholder that mimics an item card while data loads. */
export function SkeletonCard() {
  return (
    <div className="card item-card skeleton-card" aria-hidden="true">
      <div className="item-card__media">
        <span className="skeleton skeleton--media" />
      </div>
      <div className="item-card__body">
        <span className="skeleton skeleton--line" style={{ width: '70%' }} />
        <span className="skeleton skeleton--line" style={{ width: '94%' }} />
        <span className="skeleton skeleton--line" style={{ width: '52%' }} />
        <span className="skeleton skeleton--chip" />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="grid grid--3">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="container section">
      <Spinner label={label} />
    </div>
  );
}

export function Badge({ children, tone = 'muted', className = '' }) {
  return <span className={`badge badge--${tone} ${className}`.trim()}>{children}</span>;
}

export function EmptyState({ icon = '📭', title, children, action }) {
  return (
    <div className="empty">
      <div className="empty__icon">{icon}</div>
      <h3>{title}</h3>
      {children ? <p className="muted">{children}</p> : null}
      {action}
    </div>
  );
}

export function Alert({ tone = 'error', children }) {
  if (!children) return null;
  return <div className={`alert alert--${tone}`}>{children}</div>;
}

export function Modal({ open, title, onClose, children, footer, width = 520 }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal"
        style={{ maxWidth: width }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="modal__head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer ? <footer className="modal__foot">{footer}</footer> : null}
      </div>
    </div>
  );
}

export function Field({ label, hint, required, children, error }) {
  return (
    <label className="field">
      <span className="field__label">
        {label} {required ? <em className="req">*</em> : null}
      </span>
      {children}
      {hint ? <span className="field__hint">{hint}</span> : null}
      {error ? <span className="field__error">{error}</span> : null}
    </label>
  );
}

export function ScoreBar({ score, passed }) {
  const tone = score >= 100 ? 'ok' : score >= 50 ? 'warn' : 'danger';
  return (
    <div className="score">
      <div className="score__head">
        <span className={`score__value score__value--${tone}`}>{score}%</span>
        <span className="muted small">
          {passed ? 'All verification answers matched' : 'Partial / failed verification'}
        </span>
      </div>
      <div className="score__track">
        <div className={`score__fill score__fill--${tone}`} style={{ width: `${Math.max(score, 2)}%` }} />
      </div>
    </div>
  );
}

export function Confirm({ open, title, body, confirmLabel = 'Confirm', onConfirm, onClose, danger }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      width={440}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="muted">{body}</p>
    </Modal>
  );
}
