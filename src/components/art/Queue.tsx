import { useEffect, useMemo, useState, type ReactNode } from 'react';
import * as api from './artApi';
import { byNeed, inProgress, needsAttention, previewLink, requestTitle } from './studioModel';

/** First few thumbnails per drop, signed links cached until shortly before they expire. */
const stripCache = new Map<string, { at: number; urls: string[] }>();
function useStrip(r: api.ArtRequest) {
  const names = r.files
    .filter((f) => r.thumbs?.[f.name])
    .slice(0, 4)
    .map((f) => f.name);
  const key = `${r.id}:${names.join('|')}`;
  const [urls, setUrls] = useState<string[]>(() => stripCache.get(key)?.urls ?? []);
  useEffect(() => {
    if (!names.length || r.id.startsWith('practice-')) return;
    const hit = stripCache.get(key);
    if (hit && Date.now() - hit.at < 8 * 60_000) return setUrls(hit.urls);
    let live = true;
    api.urls(r.id, names, 'thumb').then(
      (u) => {
        const list = names.map((n) => u[n]).filter(Boolean);
        stripCache.set(key, { at: Date.now(), urls: list });
        if (live) setUrls(list);
      },
      () => {}
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return urls;
}

/** Previews opened in this tab: the next step moves from looking at it to publishing it. */
const openedPreviews = new Set<string>();
function usePreview(r: api.ArtRequest) {
  const [, redraw] = useState(0);
  const link = previewLink(r);
  return {
    link,
    opened: !!link && openedPreviews.has(link),
    onOpened: () => {
      if (link) openedPreviews.add(link);
      redraw((n) => n + 1);
    },
  };
}
const primaryIf = (yes: boolean) => `studio-button${yes ? ' studio-button-primary' : ''}`;

const LABEL: Record<api.ArtStatus, string> = {
  pending: 'In line',
  working: 'Preparing preview',
  question: 'Needs your answer',
  preview: 'Ready to review',
  approved: 'Publishing',
  live: 'Live',
  failed: 'Needs attention',
  removed: 'Removed',
};
const EXPLAIN: Partial<Record<api.ArtStatus, string>> = {
  pending: 'Your files are safe. The studio checks for new work every two minutes.',
  working: 'Your work is being prepared. You can close this tab and come back later.',
  approved: 'Your approved preview is being published to the website.',
  failed: 'This drop could not be completed. Try again, or text Ian if it happens again.',
  live: 'Published to your website.',
};
const date = (iso: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));

type Action = 'approve' | 'remove' | 'revise' | 'retry' | 'reply';

/** Send the preview to an artist: the phone's share sheet, or copy the link. */
function SharePreview({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${title} — preview`, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      /* the person closed the share sheet */
    }
  };
  return (
    <button className="studio-button studio-button-ghost" onClick={share} aria-live="polite">
      {copied ? 'Link copied' : 'Share preview'}
    </button>
  );
}

export function DropRow({
  r,
  onChange,
  onOpen,
  inDetail = false,
  workerDown = false,
}: {
  r: api.ArtRequest;
  onChange: (r: api.ArtRequest) => void;
  onOpen?: () => void;
  inDetail?: boolean;
  workerDown?: boolean;
}) {
  const strip = useStrip(r);
  const preview = usePreview(r);
  const [confirm, setConfirm] = useState<'approve' | 'remove' | null>(null);
  const [feedback, setFeedback] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<Action | null>(null);
  const [error, setError] = useState('');
  const practice = r.id.startsWith('practice-');
  const run = async (action: Action) => {
    if (busy) return;
    setBusy(action);
    setError('');
    try {
      const next = practice
        ? {
            ...r,
            status: (action === 'approve'
              ? 'live'
              : action === 'remove'
                ? 'removed'
                : 'pending') as api.ArtStatus,
          }
        : await (action === 'approve'
            ? api.approve(r.id)
            : action === 'remove'
              ? api.remove(r.id)
              : action === 'revise'
                ? api.revise(r.id, text)
                : action === 'retry'
                  ? api.retry(r.id)
                  : api.reply(r.id, text));
      onChange(next);
      setText('');
      setConfirm(null);
      setFeedback(false);
    } catch (e) {
      setError(
        e instanceof api.Unauthorized
          ? 'Your session expired. Sign in again; your drop is safe.'
          : e instanceof Error && e.message
            ? e.message
            : 'Could not connect. Please try again.'
      );
    } finally {
      setBusy(null);
    }
  };
  const removable = ['pending', 'question', 'preview', 'failed', 'live'].includes(r.status);
  return (
    <article
      className={`studio-drop${needsAttention(r.status) ? ' studio-drop-attention' : ''}${inDetail ? ' is-detail' : ''}`}
      aria-label={requestTitle(r)}
    >
      <header className="studio-drop-head">
        <div className="studio-drop-titles">
          <h3>{requestTitle(r)}</h3>
          <p className="studio-drop-meta">
            {r.files.length} {r.files.length === 1 ? 'file' : 'files'}
            {r.city ? ` · ${r.city}` : ''} · {date(r.createdAt)}
          </p>
        </div>
        <span className={`studio-status studio-status-${r.status}`}>{LABEL[r.status]}</span>
      </header>
      {!inDetail && strip.length > 0 && (
        <button className="studio-strip" onClick={onOpen} aria-label={`View ${requestTitle(r)}`}>
          {strip.map((u) => (
            <img key={u} src={u} alt="" loading="lazy" decoding="async" />
          ))}
          {r.files.length > strip.length && (
            <span className="studio-strip-more">+{r.files.length - strip.length}</span>
          )}
        </button>
      )}
      {r.status === 'pending' && workerDown && !r.siteChanged ? (
        <p className="studio-drop-explain">
          Waiting for the studio to come back. Your files are safe and Ian has been told.
        </p>
      ) : r.siteChanged && (r.status === 'pending' || r.status === 'working') ? (
        <p className="studio-drop-explain">
          Other work went live since your preview, so a fresh preview is on its way. You'll approve
          the new one.
        </p>
      ) : (
        EXPLAIN[r.status] && <p className="studio-drop-explain">{EXPLAIN[r.status]}</p>
      )}
      {r.status === 'question' && (
        <div className="studio-reply">
          <h4>A quick question before we continue</h4>
          <ul>
            {r.questions?.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
          <label htmlFor={`answer-${r.id}`}>Your answer</label>
          <textarea
            id={`answer-${r.id}`}
            autoFocus={inDetail}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="Tell us what you have in mind…"
            disabled={!!busy}
          />
          <button
            className="studio-button studio-button-primary"
            disabled={!text.trim() || !!busy}
            onClick={() => run('reply')}
          >
            {busy === 'reply' ? 'Sending…' : 'Send answer'}
          </button>
        </div>
      )}
      {r.status === 'preview' && (
        <>
          {r.summary && <p className="studio-drop-explain">{r.summary}</p>}
          <div className="studio-actions">
            {practice ? (
              <span className="studio-muted">Practice preview — nothing was uploaded</span>
            ) : preview.link ? (
              <>
                <a
                  className={primaryIf(!preview.opened)}
                  href={preview.link}
                  target="_blank"
                  rel="noreferrer"
                  onClick={preview.onOpened}
                >
                  Open preview <span aria-hidden>↗</span>
                </a>
                {inDetail && <SharePreview url={preview.link} title={requestTitle(r)} />}
              </>
            ) : (
              <span className="studio-muted">
                Preview link unavailable. Text Ian before publishing.
              </span>
            )}
            {(practice || r.previewUrl) && (
              <button
                className={primaryIf(practice || preview.opened)}
                disabled={!!busy}
                onClick={() => {
                  setConfirm('approve');
                  setFeedback(false);
                }}
              >
                Publish to website
              </button>
            )}
            {!practice && (
              <button
                className="studio-button"
                disabled={!!busy}
                onClick={() => {
                  setFeedback((v) => !v);
                  setConfirm(null);
                }}
              >
                Needs changes
              </button>
            )}
          </div>
        </>
      )}
      {feedback && r.status === 'preview' && (
        <div className="studio-reply">
          <label htmlFor={`feedback-${r.id}`}>What should change in this preview?</label>
          <textarea
            id={`feedback-${r.id}`}
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="For example: put the second photo first and change the city to Chicago."
            disabled={!!busy}
          />
          <div className="studio-actions">
            <button
              className="studio-button studio-button-primary"
              disabled={!text.trim() || !!busy}
              onClick={() => run('revise')}
            >
              {busy === 'revise' ? 'Sending…' : 'Send changes'}
            </button>
            <button className="studio-button" disabled={!!busy} onClick={() => setFeedback(false)}>
              Cancel
            </button>
          </div>
          <p className="studio-muted">
            You will get a new preview to approve. Nothing goes live yet.
          </p>
        </div>
      )}
      {r.status === 'failed' && (
        <div className="studio-actions">
          <button
            className="studio-button studio-button-primary"
            disabled={!!busy}
            onClick={() => run('retry')}
          >
            {busy === 'retry' ? 'Starting…' : 'Try this drop again'}
          </button>
        </div>
      )}
      {r.status === 'live' && r.summary && <p className="studio-drop-explain">{r.summary}</p>}
      {r.status === 'live' && (
        <div className="studio-actions">
          <a
            className="studio-button"
            href="https://www.imanolvillagomez.com/work"
            target="_blank"
            rel="noreferrer"
          >
            View website <span aria-hidden>↗</span>
          </a>
        </div>
      )}
      {confirm && (
        <div
          className="studio-confirm"
          role="group"
          aria-label={confirm === 'approve' ? 'Confirm publish' : 'Confirm delete'}
          data-tone={confirm === 'approve' ? undefined : 'danger'}
        >
          <strong>
            {confirm === 'approve'
              ? 'Ready to put this version on your website?'
              : r.status === 'live'
                ? 'Delete this drop from your list?'
                : 'Delete this drop and its uploaded files?'}
          </strong>
          <p>
            {confirm === 'approve'
              ? 'Publish only after you have checked the preview.'
              : r.status === 'live'
                ? 'Your work stays on your website. The uploaded originals are deleted.'
                : "This can't be undone. Nothing is published."}
          </p>
          <div className="studio-actions">
            <button
              className={`studio-button ${confirm === 'approve' ? 'studio-button-primary' : 'studio-button-danger'}`}
              disabled={!!busy}
              onClick={() => run(confirm)}
            >
              {busy
                ? 'Please wait…'
                : confirm === 'approve'
                  ? 'Yes, publish this version'
                  : 'Delete drop'}
            </button>
            <button className="studio-button" disabled={!!busy} onClick={() => setConfirm(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="studio-error">
          {error}
        </p>
      )}
      {inDetail && removable && (
        <div className="studio-drop-foot">
          <button
            className="studio-button studio-button-ghost studio-danger"
            disabled={!!busy}
            onClick={() => setConfirm('remove')}
          >
            Delete drop
          </button>
        </div>
      )}
      {!inDetail && (
        <div className="studio-drop-foot">
          <details className="studio-drop-details">
            <summary>
              <span>Files &amp; notes</span>
              <span className="studio-details-toggle" aria-hidden>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M3 8h10M8 3v10" />
                </svg>
              </span>
            </summary>
            <div className="studio-details-body">
              {r.note && <p className="studio-preserve">{r.note}</p>}
              <ul>
                {r.files.map((f, i) => (
                  <li key={`${f.key}-${i}`}>
                    {f.label || f.name}
                    {f.note ? ` — ${f.note}` : ''}
                  </li>
                ))}
              </ul>
              {r.revisions?.map((v) => (
                <p key={v.at}>
                  <strong>Changes requested:</strong> {v.text}
                </p>
              ))}
              {r.answers?.map((a) => (
                <p key={a.at}>
                  <strong>Your answer:</strong> {a.text}
                </p>
              ))}
              <p className="studio-muted">Last update: {date(r.updatedAt)}</p>
              {removable && (
                <button
                  className="studio-text-link studio-danger"
                  disabled={!!busy}
                  onClick={() => setConfirm('remove')}
                >
                  Delete drop
                </button>
              )}
            </div>
          </details>
          {onOpen && (
            <button className="studio-button studio-button-ghost studio-view-drop" onClick={onOpen}>
              View drop <span aria-hidden>→</span>
            </button>
          )}
        </div>
      )}
    </article>
  );
}

const STEPS = ['Sent', 'Preparing', 'Your review', 'Live'] as const;
const STEP: Record<api.ArtStatus, number> = {
  pending: 1,
  working: 1,
  question: 1,
  failed: 1,
  preview: 2,
  approved: 3,
  live: 3,
  removed: 0,
};

/** "5 min", "3 h", "2 days" since an ISO time. */
function since(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'}`;
}

/** When the drop reached its current state. */
const stateSince = (r: api.ArtRequest) => r.history?.[r.history.length - 1]?.at ?? r.updatedAt;

/** One plain sentence: where the drop is and what happens next. */
function nextLine(r: api.ArtRequest, workerDown: boolean) {
  const t = since(stateSince(r));
  switch (r.status) {
    case 'pending':
      return workerDown
        ? 'Waiting for the studio to come back. Your files are safe.'
        : r.siteChanged
          ? 'Your site changed since the last preview, so a fresh one is on its way.'
          : 'In line. The studio starts it within a couple of minutes.';
    case 'working':
      return `Preparing your preview · ${t} so far`;
    case 'question':
      return r.questions?.length
        ? `${r.questions[0]}${r.questions.length > 1 ? ` (+${r.questions.length - 1} more)` : ''}`
        : 'The studio has a question before it can continue.';
    case 'preview':
      return 'Your preview is ready. Check it, then publish or ask for changes.';
    case 'failed':
      return "It couldn't be finished. Try again, or text Ian if it happens twice.";
    case 'approved':
      return `Publishing to your website · ${t} so far`;
    case 'live':
      return `Live on your website · ${r.liveAt ? date(r.liveAt) : date(r.updatedAt)}`;
    default:
      return '';
  }
}

function Stepper({ r }: { r: api.ArtRequest }) {
  const at = STEP[r.status];
  const tone = r.status === 'failed' ? 'failed' : r.status === 'question' ? 'attention' : 'ok';
  return (
    <ol className="studio-stepper" aria-label={`Progress: ${STEPS[at]}`}>
      {STEPS.map((label, i) => (
        <li
          key={label}
          className={
            i < at || r.status === 'live' ? 'is-done' : i === at ? `is-now is-${tone}` : ''
          }
          aria-current={i === at ? 'step' : undefined}
        >
          <span className="studio-step-dot" aria-hidden />
          <span className="studio-step-label">
            {i !== at || tone === 'ok' ? label : tone === 'failed' ? 'Stopped' : 'Your answer'}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Cover({ r, className = '' }: { r: api.ArtRequest; className?: string }) {
  const [first] = useStrip(r);
  const ext = r.files[0]?.name.split('.').pop()?.toUpperCase().slice(0, 4);
  return (
    <span className={`studio-cover ${className}`} aria-hidden>
      {first ? (
        <img src={first} alt="" loading="lazy" decoding="async" />
      ) : (
        <span>{ext || 'DROP'}</span>
      )}
      {r.files.length > 1 && <span className="studio-cover-count">{r.files.length}</span>}
    </span>
  );
}

/** A drop in the list: what it is, where it stands, and the one thing to do next. */
function DropCard({
  r,
  onOpen,
  onChange,
  workerDown,
}: {
  r: api.ArtRequest;
  onOpen?: () => void;
  onChange: (r: api.ArtRequest) => void;
  workerDown: boolean;
}) {
  const preview = usePreview(r);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const retry = async () => {
    setBusy(true);
    setError('');
    try {
      onChange(await api.retry(r.id));
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Could not connect. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const tone = needsAttention(r.status) ? 'is-attention' : inProgress(r.status) ? 'is-working' : '';
  return (
    <article className={`studio-drop-card ${tone}`} aria-label={requestTitle(r)}>
      <button
        className="studio-drop-card-main"
        onClick={onOpen}
        aria-label={`${requestTitle(r)}, ${LABEL[r.status]}. Open details`}
      >
        <Cover r={r} />
        <span className="studio-drop-card-text">
          <span className="studio-drop-card-title">
            {r.kind === 'edit' && <span className="studio-kind-tag">Site change</span>}
            {requestTitle(r)}
          </span>
          <span className="studio-muted">
            {r.files.length
              ? `${r.files.length} ${r.files.length === 1 ? 'file' : 'files'} · `
              : ''}
            {r.city ? `${r.city} · ` : ''}sent {since(r.createdAt)} ago
          </span>
          <Stepper r={r} />
          <span className="studio-drop-card-next">{nextLine(r, workerDown)}</span>
        </span>
      </button>
      {(r.status === 'preview' || r.status === 'question' || r.status === 'failed') && (
        <div className="studio-drop-card-actions">
          {r.status === 'preview' && (
            <>
              {preview.link && (
                <a
                  className={primaryIf(!preview.opened)}
                  href={preview.link}
                  target="_blank"
                  rel="noreferrer"
                  onClick={preview.onOpened}
                >
                  Open preview <span aria-hidden>↗</span>
                </a>
              )}
              <button className={primaryIf(preview.opened || !preview.link)} onClick={onOpen}>
                Review & publish
              </button>
            </>
          )}
          {r.status === 'question' && (
            <button className="studio-button studio-button-primary" onClick={onOpen}>
              Answer
            </button>
          )}
          {r.status === 'failed' && (
            <>
              <button
                className="studio-button studio-button-primary"
                disabled={busy}
                onClick={retry}
              >
                {busy ? 'Starting…' : 'Try again'}
              </button>
              <button className="studio-button" onClick={onOpen}>
                Details
              </button>
            </>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="studio-error">
          {error}
        </p>
      )}
    </article>
  );
}

/** Finished work as a gallery: covers are quicker to recognise than names. */
function LiveTile({ r, onOpen }: { r: api.ArtRequest; onOpen?: () => void }) {
  return (
    <li>
      <button className="studio-live-tile" onClick={onOpen} aria-label={`${requestTitle(r)}, live`}>
        <Cover r={r} className="is-large" />
        <span className="studio-live-title">{requestTitle(r)}</span>
        <span className="studio-muted">{date(r.liveAt ?? r.updatedAt)}</span>
      </button>
    </li>
  );
}

const things = (n: number) => (n === 1 ? '1 drop needs you' : `${n} drops need you`);

/** Home: what needs Imanol first, then what's moving, then finished work. */
export function Queue({
  requests,
  onChange,
  onOpen,
  onOlder,
  upload,
  draftCount = 0,
  sending = false,
  onDraft,
  workerDown = false,
  loading = false,
  unknown = false,
}: {
  requests: api.ArtRequest[];
  onChange: (r: api.ArtRequest) => void;
  onOpen?: (id: string) => void;
  /** loads the next older page; absent when there is none */
  onOlder?: () => Promise<void>;
  /** the add-work box, shown here when nothing else is waiting */
  upload?: ReactNode;
  /** files in the drop he hasn't sent yet */
  draftCount?: number;
  /** those files are uploading right now */
  sending?: boolean;
  onDraft?: () => void;
  workerDown?: boolean;
  /** first load still in flight: show placeholders, not the empty state */
  loading?: boolean;
  /** the last check failed, so never claim he's caught up */
  unknown?: boolean;
}) {
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState('');
  const [search, setSearch] = useState('');
  const needs = requests.filter((r) => needsAttention(r.status)).sort(byNeed);
  const going = requests.filter((r) => inProgress(r.status));
  const live = useMemo(() => requests.filter((r) => r.status === 'live'), [requests]);
  const found = useMemo(
    () =>
      live.filter((r) =>
        `${requestTitle(r)} ${r.city} ${r.files.map((f) => f.name).join(' ')}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ),
    [live, search]
  );
  const card = (r: api.ArtRequest) => (
    <DropCard
      key={r.id}
      r={r}
      onChange={onChange}
      onOpen={onOpen ? () => onOpen(r.id) : undefined}
      workerDown={workerDown}
    />
  );
  const [title, line] = loading
    ? ['Home', 'Checking your drops…']
    : needs.length
      ? [things(needs.length), needs.length > 1 ? 'Start at the top.' : '']
      : unknown
        ? ["Your drops couldn't be checked", 'You can still add work.']
        : draftCount
          ? sending
            ? ['Sending your drop', 'Keep this page open until it finishes.']
            : ['Pick up where you left off', '']
          : going.length
            ? ['Nothing needs you right now', 'The studio is working on it.']
            : ["You're all caught up", ''];
  return (
    <section className="studio-queue" aria-labelledby="drops-heading">
      <div className="studio-section-head">
        <div>
          <h1 id="drops-heading">{title}</h1>
          {line && <p className="studio-muted">{line}</p>}
        </div>
      </div>
      {loading && !requests.length ? (
        <div className="studio-drop-list" role="status" aria-label="Loading your drops">
          {[0, 1, 2].map((n) => (
            <div key={n} className="studio-drop-card studio-drop-skeleton" aria-hidden>
              <span className="studio-skeleton" style={{ width: 72, height: 72 }} />
              <span className="studio-skeleton-row">
                <span className="studio-skeleton" style={{ width: '45%', height: 16 }} />
                <span className="studio-skeleton" style={{ width: '70%', height: 12 }} />
              </span>
            </div>
          ))}
        </div>
      ) : (
        <>
          {(needs.length > 0 || draftCount > 0) && (
            <div className="studio-drop-list">
              {needs.map(card)}
              {draftCount > 0 && (
                <article className="studio-drop-card studio-draft-card" aria-label="Unsent drop">
                  <div>
                    <strong>{sending ? 'Sending…' : 'Not sent yet'}</strong>
                    <p className="studio-muted">
                      {draftCount} {draftCount === 1 ? 'file' : 'files'}{' '}
                      {sending ? 'uploading' : 'waiting for you to send'}
                    </p>
                  </div>
                  <button className={primaryIf(!needs.length && !sending)} onClick={onDraft}>
                    {sending ? 'See progress' : 'Finish it'}
                  </button>
                </article>
              )}
            </div>
          )}
          {!needs.length && !draftCount && upload}
          {going.length > 0 && (
            <section className="studio-drop-section" aria-labelledby="going-heading">
              <h2 id="going-heading">On its way</h2>
              <div className="studio-drop-list">{going.map(card)}</div>
            </section>
          )}
          {live.length > 0 && (
            <section className="studio-drop-section" aria-labelledby="live-heading">
              <h2 id="live-heading">On your website</h2>
              {(live.length > 3 || onOlder) && (
                <div className="studio-queue-tools">
                  <div className="studio-search">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      aria-hidden
                    >
                      <circle cx="11" cy="11" r="6.5" />
                      <path d="m16 16 4 4" />
                    </svg>
                    <input
                      type="search"
                      aria-label="Search finished drops"
                      placeholder="Find an artist or city…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                </div>
              )}
              {found.length ? (
                <ul className="studio-live-grid">
                  {found.map((r) => (
                    <LiveTile key={r.id} r={r} onOpen={onOpen ? () => onOpen(r.id) : undefined} />
                  ))}
                </ul>
              ) : (
                <p className="studio-muted" role="status">
                  Nothing matches “{search.trim()}”.{onOlder ? ' Try showing older drops.' : ''}
                </p>
              )}
            </section>
          )}
        </>
      )}
      {onOlder && (
        <div className="studio-older">
          <button
            className="studio-button"
            disabled={loadingOlder}
            onClick={async () => {
              setLoadingOlder(true);
              setOlderError('');
              try {
                await onOlder();
              } catch {
                setOlderError('Could not load older drops. Try again.');
              } finally {
                setLoadingOlder(false);
              }
            }}
          >
            {loadingOlder ? 'Loading…' : 'Show older drops'}
          </button>
          {olderError && (
            <p role="alert" className="studio-error">
              {olderError}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
