import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { Badge, Field, useToast } from '../components/ui.jsx';
import { CATEGORIES, LOCATIONS, formatDate } from '../constants.js';

const emptyQuestion = () => ({ question: '', answer: '' });

export default function Report() {
  const toast = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [type, setType] = useState('found');
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: CATEGORIES[0],
    color: '',
    location: LOCATIONS[0],
    dateOccurred: new Date().toISOString().slice(0, 10),
    contact: '',
    imageUrl: '',
  });
  const [questions, setQuestions] = useState([emptyQuestion()]);
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);

  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    if (file.size > 5 * 1024 * 1024) {
      setFileName('');
      toast.error('Image must be 5 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const res = await api.upload(file);
      set({ imageUrl: res.url });
      toast.success('Photo uploaded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 4) return setError('Give your item a descriptive title (at least 4 characters).');
    if (form.description.trim().length < 10) return setError('Add a little more detail so people can recognise it.');

    const cleanedQuestions = questions
      .map((q) => ({ question: q.question.trim(), answer: q.answer.trim() }))
      .filter((q) => q.question && q.answer);

    setBusy(true);
    try {
      const res = await api.post('/api/items', {
        type,
        ...form,
        verificationQuestions: type === 'found' ? cleanedQuestions : [],
      });
      setCreated(res);
      toast.success('Listing published.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    const { item, matches } = created;
    return (
      <div className="container section narrow">
        <div className="card success-card">
          <span className="success-card__icon" aria-hidden="true">
            🎉
          </span>
          <h1>Your listing is live</h1>
          <p className="muted">
            <strong>{item.title}</strong> was published as a {item.type} report
            {item.questionCount ? ` with ${item.questionCount} verification question(s).` : '.'}
          </p>

          {matches?.length ? (
            <div className="success-card__matches">
              <h3>✨ We already found possible matches</h3>
              <ul>
                {matches.map((m) => (
                  <li key={m.item.id}>
                    <Link to={`/items/${m.item.id}`}>
                      <Badge tone={m.score >= 60 ? 'ok' : 'warn'}>{m.score}%</Badge> {m.item.title}
                    </Link>
                    <span className="muted tiny"> {m.reasons.join(' · ')}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="muted small">
              No obvious matches yet — we will surface them automatically as new items are reported.
            </p>
          )}

          <div className="row gap-sm wrap">
            <Link className="btn btn--primary" to={`/items/${item.id}`}>
              View listing
            </Link>
            <Link className="btn btn--outline" to="/dashboard">
              Go to dashboard
            </Link>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setCreated(null);
                setFileName('');
                if (fileInputRef.current) fileInputRef.current.value = '';
                setForm({
                  title: '',
                  description: '',
                  category: CATEGORIES[0],
                  color: '',
                  location: LOCATIONS[0],
                  dateOccurred: new Date().toISOString().slice(0, 10),
                  contact: '',
                  imageUrl: '',
                });
                setQuestions([emptyQuestion()]);
              }}
            >
              Report another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container section narrow">
      <div className="page-head">
        <div>
          <h1>Report an item</h1>
          <p className="muted">
            Tell campus what you {type === 'found' ? 'found' : 'lost'}. Found items can include secret
            verification questions.
          </p>
        </div>
      </div>

      <form className="card form" onSubmit={submit}>
        <div className="seg seg--lg">
          <button
            type="button"
            className={`seg__btn ${type === 'lost' ? 'is-active is-lost' : ''}`}
            onClick={() => setType('lost')}
          >
            😟 I lost something
          </button>
          <button
            type="button"
            className={`seg__btn ${type === 'found' ? 'is-active is-found' : ''}`}
            onClick={() => setType('found')}
          >
            🎁 I found something
          </button>
        </div>

        {error ? <div className="alert alert--error">{error}</div> : null}

        <Field label="Title" required hint="Be specific, e.g. “Black Dell 65W laptop charger”.">
          <input
            className="input"
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder={type === 'found' ? 'What did you find?' : 'What did you lose?'}
            maxLength={120}
          />
        </Field>

        <Field label="Description" required hint="Colour, brand, marks, where exactly, anything unusual.">
          <textarea
            className="input"
            rows={4}
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
            placeholder="Describe the item in enough detail for someone to recognise it…"
          />
        </Field>

        <div className="row gap-sm">
          <Field label="Category" required>
            <select className="input" value={form.category} onChange={(e) => set({ category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Colour">
            <input
              className="input"
              value={form.color}
              onChange={(e) => set({ color: e.target.value })}
              placeholder="Black, blue, silver…"
            />
          </Field>
        </div>

        <div className="row gap-sm">
          <Field label="Location" required>
            <select className="input" value={form.location} onChange={(e) => set({ location: e.target.value })}>
              {LOCATIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label={type === 'lost' ? 'Date lost' : 'Date found'} required>
            <input
              className="input"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={form.dateOccurred}
              onChange={(e) => set({ dateOccurred: e.target.value })}
            />
          </Field>
        </div>

        <Field
          label="Contact for the owner"
          hint="Shown only to people whose claim you approve (or to you)."
        >
          <input
            className="input"
            value={form.contact}
            onChange={(e) => set({ contact: e.target.value })}
            placeholder="you@example.com or a phone number"
          />
        </Field>

        <Field label="Photo" hint="Optional, up to 5 MB. A photo dramatically improves match quality.">
            <div className={`upload ${dragging ? 'is-dragging' : ''}`}>
              {form.imageUrl ? (
                <div className="upload__preview-wrap">
                  <img className="upload__preview" src={form.imageUrl} alt="Item preview" />
                </div>
              ) : (
                <label
                  className="upload__dropzone"
                  htmlFor="item-photo"
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) onUpload({ target: { files: [file] } });
                  }}
                >
                  <span className="upload__icon" aria-hidden="true">📷</span>
                  <span className="upload__copy">
                    <strong>{uploading ? 'Uploading photo…' : 'Choose a photo'}</strong>
                    <small>or drag and drop it here</small>
                  </span>
                  <span className="upload__action">{uploading ? 'Please wait' : 'Browse'}</span>
                </label>
              )}
              <input
                ref={fileInputRef}
                id="item-photo"
                className="upload__input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={onUpload}
              />
              {form.imageUrl ? (
                <div className="upload__details">
                  <span className="upload__status" aria-hidden="true">✓</span>
                  <div className="upload__meta">
                    <strong>{fileName || 'Photo uploaded'}</strong>
                    <small>Ready to publish</small>
                  </div>
                  <button
                    type="button"
                    className="upload__remove"
                    onClick={() => {
                      set({ imageUrl: '' });
                      setFileName('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    aria-label="Remove photo"
                  >
                    Remove
                  </button>
                </div>
              ) : null}
            </div>
        </Field>

        {type === 'found' ? (
          <div className="verify-box">
            <div className="verify-box__head">
              <h3>🛡 Ownership verification questions</h3>
              <p className="muted small">
                Ask something only the real owner would know (a detail not visible in your description or photo).
                Claimants’ answers are scored automatically.
              </p>
            </div>

            {questions.map((q, index) => (
              <div className="verify-row" key={index}>
                <input
                  className="input"
                  placeholder={`Question ${index + 1}, e.g. “What colour tape is near the plug?”`}
                  value={q.question}
                  onChange={(e) =>
                    setQuestions((prev) => prev.map((item, i) => (i === index ? { ...item, question: e.target.value } : item)))
                  }
                />
                <input
                  className="input"
                  placeholder="Expected answer"
                  value={q.answer}
                  onChange={(e) =>
                    setQuestions((prev) => prev.map((item, i) => (i === index ? { ...item, answer: e.target.value } : item)))
                  }
                />
                {questions.length > 1 ? (
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Remove question"
                    onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== index))}
                  >
                    ✕
                  </button>
                ) : null}
              </div>
            ))}

            {questions.length < 5 ? (
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
              >
                ➕ Add another question
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="form__footer">
          <p className="muted small">
            Posting as a {type} report on {formatDate(form.dateOccurred)} at {form.location}.
          </p>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Publishing…' : 'Publish listing'}
          </button>
        </div>
      </form>
    </div>
  );
}
