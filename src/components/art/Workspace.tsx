import { useEffect, useRef, useState } from 'react';
import { workerOnline, type WorkerHeartbeat } from './studioModel';
import type { StudioView } from './route';

export type { StudioView };

export function WorkspaceHeader({
  view,
  onView,
  attention,
  draftCount,
  worker,
  connected,
  onRefresh,
  onOut,
  onBio,
  busy,
}: {
  view: StudioView;
  onView: (v: StudioView) => void;
  attention: number;
  draftCount: number;
  worker: WorkerHeartbeat | null;
  connected: boolean | null;
  onRefresh: () => void;
  onOut: () => void | Promise<void>;
  onBio?: () => void;
  busy: boolean;
}) {
  const account = useRef<HTMLDetailsElement>(null);
  const [leaving, setLeaving] = useState(false);
  const [accountError, setAccountError] = useState('');
  const online = workerOnline(worker);
  const workerLabel =
    connected === false
      ? 'Connection lost'
      : connected === null
        ? 'Checking…'
        : !worker
          ? 'Status unavailable'
          : online
            ? worker.state === 'working'
              ? 'Making a preview'
              : 'Ready'
            : 'Offline';
  const showStatus =
    connected === false ||
    (connected === true && !!worker && (!online || worker.state === 'working'));
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (account.current && !account.current.contains(event.target as Node))
        account.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && account.current?.open) {
        account.current.open = false;
        account.current.querySelector('summary')?.focus();
      }
    };
    window.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  const signOut = async () => {
    if (busy || leaving) return;
    setLeaving(true);
    setAccountError('');
    try {
      await onOut();
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : 'Could not sign out. Try again.');
    } finally {
      setLeaving(false);
    }
  };
  return (
    <>
      <header className="studio-header">
        <a
          href="https://www.imanolvillagomez.com"
          target="_blank"
          rel="noreferrer"
          className="studio-brand"
          aria-label="NOL website"
        >
          <span>NOL</span>
          <span>Studio</span>
        </a>
        <div className="studio-header-actions">
          {showStatus && (
            <span
              className={`studio-header-status${connected === false || !online ? ' is-problem' : ''}`}
              role="status"
            >
              {workerLabel}
            </span>
          )}
          <a
            href="https://www.imanolvillagomez.com"
            target="_blank"
            rel="noreferrer"
            className="studio-text-link studio-website-link"
          >
            View website <span aria-hidden>↗</span>
          </a>
          <button
            className="studio-text-link studio-help-link"
            aria-current={view === 'help' ? 'page' : undefined}
            onClick={() => onView('help')}
          >
            Help
          </button>
          <details className="studio-account" ref={account}>
            <summary aria-label="Studio account">
              <span className="studio-avatar" aria-hidden>
                N
              </span>
              <span className="studio-account-label">Nol</span>
              <svg
                width="12"
                height="12"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                aria-hidden
              >
                <path d="m4 6 4 4 4-4" />
              </svg>
            </summary>
            <div className="studio-account-panel">
              <p className="studio-account-name">Nol’s studio</p>
              <dl>
                <dt>Studio</dt>
                <dd>{workerLabel}</dd>
              </dl>
              {onBio && (
                <button
                  onClick={() => {
                    if (account.current) account.current.open = false;
                    onBio();
                  }}
                >
                  Set up quick sign-in
                </button>
              )}
              <NotifyToggle />
              <button onClick={signOut} disabled={busy || leaving}>
                {leaving ? (draftCount > 0 ? 'Saving draft…' : 'Signing out…') : 'Sign out'}
              </button>
              {busy && <p className="studio-account-note">Finish uploading before signing out.</p>}
              {accountError && (
                <p className="studio-account-error" role="alert">
                  {accountError}
                </p>
              )}
            </div>
          </details>
        </div>
      </header>
      <nav className="studio-navigation" aria-label="Studio">
        <button
          aria-label={attention > 0 ? `Home, ${attention} need you` : 'Home'}
          aria-current={view === 'drops' ? 'page' : undefined}
          onClick={() => onView('drops')}
        >
          <NavIcon kind="home" />
          <span className="studio-nav-label">Home</span>
          {attention > 0 && <span className="studio-nav-count is-attention">{attention}</span>}
        </button>
        <button
          aria-label={draftCount > 0 ? `Add work, ${draftCount} files not sent yet` : 'Add work'}
          aria-current={view === 'upload' ? 'page' : undefined}
          onClick={() => onView('upload')}
        >
          <NavIcon kind="upload" />
          <span className="studio-nav-label">Add work</span>
          {draftCount > 0 && <span className="studio-nav-count">{draftCount}</span>}
        </button>
        <button
          aria-current={view === 'library' ? 'page' : undefined}
          onClick={() => onView('library')}
        >
          <NavIcon kind="library" />
          <span className="studio-nav-label">Library</span>
        </button>
        <button
          aria-current={view === 'insights' ? 'page' : undefined}
          onClick={() => onView('insights')}
        >
          <NavIcon kind="insights" />
          <span className="studio-nav-label">Insights</span>
        </button>
      </nav>
      {connected === false && (
        <div className="studio-notice is-problem" role="alert">
          Could not refresh your drops. Your draft stays on this device.{' '}
          <button onClick={onRefresh}>Try again</button>
        </div>
      )}
      {worker && !online && connected && (
        <div className="studio-notice">
          The studio is offline right now. You can still send work: it waits safely and starts when
          the studio is back. Text Ian if this stays here.
        </div>
      )}
    </>
  );
}

/** Ask for notifications only when Imanol taps; browsers block unprompted requests. */
function NotifyToggle() {
  const supported = typeof Notification !== 'undefined';
  const [state, setState] = useState(supported ? Notification.permission : 'denied');
  if (!supported) return null;
  if (state === 'granted')
    return <p className="studio-account-note">Notifications are on for this browser.</p>;
  if (state === 'denied')
    return (
      <p className="studio-account-note">Notifications are blocked in this browser's settings.</p>
    );
  return (
    <button onClick={() => Notification.requestPermission().then(setState, () => {})}>
      Notify me when a preview is ready
    </button>
  );
}

export function StudioHelp({
  onPractice,
  onNewDrop,
}: {
  onPractice: () => void;
  onNewDrop: () => void;
}) {
  return (
    <section className="studio-help">
      <div className="studio-section-head">
        <div>
          <h1>From new work to your website.</h1>
          <p className="studio-muted">
            You decide what goes live. The studio handles the preparation.
          </p>
        </div>
      </div>
      <ol className="studio-help-steps">
        <li>
          <h2>Add your work</h2>
          <p>
            Choose photos, videos, a ZIP, or a whole folder. Tap Put in order, then tap them first
            to last. That is the order on your site, so there is no need to write it out.
          </p>
        </li>
        <li>
          <h2>Say who it is</h2>
          <p>
            Review & send asks for the artist and the city. It goes to the top of the page unless
            you choose Anywhere. Keep this tab open until the upload finishes.
          </p>
        </li>
        <li>
          <h2>Check your preview</h2>
          <p>
            Home tells you when it is ready. Open the preview, then publish it, or choose Needs
            changes to get another version.
          </p>
        </li>
      </ol>
      <div className="studio-help-notes studio-card">
        <h2>A few useful things</h2>
        <ul>
          <li>
            Several artists? Send them in one drop, so there is one preview to check instead of one
            each. Choose Add artist, name each one, and use the arrows to put the top artist first.
          </li>
          <li>
            Up to 200 files per drop, and 5 GB per file. Split larger collections into multiple
            drops.
          </li>
          <li>
            Unsent work is saved on this device when browser storage is available. Drafts are not
            shared across devices or website addresses.
          </li>
          <li>Uploads need this tab open. Once it says Sent, you can leave and come back.</li>
          <li>A failed drop can be retried without uploading all your files again.</li>
        </ul>
      </div>
      <div className="studio-actions">
        <button className="studio-button studio-button-primary" onClick={onNewDrop}>
          Add new work
        </button>
        <button className="studio-button" onClick={onPractice}>
          Try a practice drop
        </button>
      </div>
    </section>
  );
}

function NavIcon({ kind }: { kind: 'home' | 'upload' | 'library' | 'insights' }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {kind === 'upload' ? (
        <path d="M12 16V4m-4 4 4-4 4 4M5 15v5h14v-5" />
      ) : kind === 'insights' ? (
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      ) : kind === 'library' ? (
        <path d="M4 5h6v14H4zM14 5h6v14h-6zM4 9h6M14 9h6" />
      ) : (
        <path d="m4 11 8-7 8 7v9h-5v-6H9v6H4z" />
      )}
    </svg>
  );
}
