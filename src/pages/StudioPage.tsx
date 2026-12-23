import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useMotionValue,
  useSpring,
  useTransform,
  animate,
  motionValue,
  type MotionValue,
} from 'framer-motion';
import { useMetaTags } from '@/hooks/useMetaTags';
import { Glitch } from '@/components/art/Glitch';
import { Tile, type Item } from '@/components/art/Tile';
import { previewBlob } from '@/components/art/mediaPreview';
import { Queue } from '@/components/art/Queue';
import { DropDetail } from '@/components/art/DropDetail';
import * as api from '@/components/art/artApi';
import { Backdrop } from '@/components/art/Backdrop';
import { Star } from '@/components/art/Star';
import { DetailsModal } from '@/components/art/Details';
import { Welcome, Coach, type Step } from '@/components/art/Tour';
import { loadDraft, saveDraft, clearDraft } from '@/components/art/draft';
import { usePointerHeat } from '@/components/art/heat';
import { fromDrop, fromList, type Incoming } from '@/components/art/files';
import { WorkspaceHeader, StudioHelp } from '@/components/art/Workspace';
import { useHashRoute, type StudioView } from '@/components/art/route';
import { makeThumb } from '@/components/art/thumbs';
import {
  arrange,
  fileProblem,
  formatBytes,
  needsAttention,
  workerOnline,
  type WorkerHeartbeat,
} from '@/components/art/studioModel';

const Insights = lazy(() => import('@/components/art/insights/Insights'));
const Library = lazy(() => import('@/components/art/library/Library'));
import '@/components/art/studio.css';

/**
 * /studio — Imanol's drop box. Unlisted, noindex, key-gated.
 * Files land in R2 inbox/<id>/; the laptop runner publishes them to a preview,
 * and Imanol holds to ship from the queue below.
 */

const EASE = [0.22, 1, 0.36, 1] as const;
const STILL = motionValue(0);
/** DROP stays clean — the cursor glitch lives in the backdrop only. */
const INK = '#C9C8C7';

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const store = (kind: 'local' | 'session') => ({
  get: (k: string) => {
    try {
      return (kind === 'local' ? localStorage : sessionStorage).getItem(k) ?? '';
    } catch {
      return '';
    }
  },
  set: (k: string, v: string) => {
    try {
      const s = kind === 'local' ? localStorage : sessionStorage;
      if (v) s.setItem(k, v);
      else s.removeItem(k);
    } catch {
      /* private mode */
    }
  },
});
const local = store('local');
const sess = store('session');
const TOKEN = 'art-token';
const BIO = 'art-bio';
const BIO_NO = 'art-bio-no';
const WELCOMED = 'studio-welcomed';

/** A short transition keeps sign-in and sign-out immediate. */
const Shutter = ({ children, k }: { children: ReactNode; k: string }) => (
  <motion.div
    key={k}
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.12 }}
    className="min-h-[100svh]"
  >
    {children}
  </motion.div>
);

// ─── lock ──────────────────────────────────────────────────────────────────

/** Face-ID-style glyph: corner brackets that close in while scanning. */
const BioGlyph = ({ scanning }: { scanning: boolean }) => (
  <svg
    viewBox="0 0 48 48"
    className="h-full w-full"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
  >
    {[
      'M4 15V8a4 4 0 0 1 4-4h7',
      'M33 4h7a4 4 0 0 1 4 4v7',
      'M44 33v7a4 4 0 0 1-4 4h-7',
      'M15 44H8a4 4 0 0 1-4-4v-7',
    ].map((d, i) => (
      <motion.path
        key={i}
        d={d}
        animate={scanning ? { pathLength: [1, 0.35, 1] } : { pathLength: 1 }}
        transition={scanning ? { duration: 0.9, repeat: Infinity, delay: i * 0.08 } : undefined}
      />
    ))}
    <path d="M17 18v3M31 18v3M24 19v8h-2M18 33c3.5 3 8.5 3 12 0" />
  </svg>
);

const Lock = ({
  heat,
  onOpen,
}: {
  heat: MotionValue<number>;
  onOpen: (via: 'key' | 'bio') => void;
}) => {
  const [v, setV] = useState('');
  const [bad, setBad] = useState(false);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [bio] = useState(() => !!local.get(BIO));
  const input = useRef<HTMLInputElement>(null);
  const x = useMotionValue(0);

  // typing always goes to the key, even when the face button is the focus
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (
        e.key.length === 1 &&
        !e.metaKey &&
        !e.ctrlKey &&
        document.activeElement !== input.current
      )
        input.current?.focus();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const reject = async () => {
    setBad(true);
    navigator.vibrate?.([20, 40, 20]);
    await animate(x, [0, -26, 22, -14, 9, -4, 0], { duration: 0.5, ease: 'easeOut' });
    setV('');
    setBad(false);
  };

  const go = async () => {
    if (!v || busy) return;
    setBusy(true);
    try {
      sess.set(TOKEN, await api.unlock(v));
      onOpen('key');
    } catch (e) {
      if (e instanceof api.Locked) setLocked(true);
      await reject();
    } finally {
      setBusy(false);
    }
  };

  // fetch the Face ID challenge before the tap — Safari needs the tap to call it directly
  const [prepared, setPrepared] = useState<Awaited<ReturnType<typeof api.prepareUnlock>>>(null);
  const [bioErr, setBioErr] = useState('');
  const prepare = useCallback(() => {
    if (bio) api.prepareUnlock().then(setPrepared);
  }, [bio]);
  useEffect(prepare, [prepare]);

  const face = async () => {
    if (scanning || !prepared) return;
    setScanning(true);
    setBioErr('');
    try {
      sess.set(TOKEN, await api.passkeyUnlock(prepared));
      onOpen('bio');
    } catch (e) {
      setBioErr(api.passkeyError(e));
      setPrepared(null);
      prepare(); // challenges are single-use
      input.current?.focus();
    } finally {
      setScanning(false);
    }
  };

  return (
    <div
      className="relative z-10 flex min-h-[100svh] cursor-text flex-col items-center justify-center px-4"
      onClick={() => input.current?.focus()}
    >
      <input
        ref={input}
        autoFocus={!bio}
        type="password"
        autoComplete="current-password"
        aria-label="key"
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && go()}
        className="absolute h-px w-px opacity-0"
      />
      <motion.div style={{ x }} className="flex h-[22vw] max-h-[180px] items-center md:h-[12vw]">
        <AnimatePresence initial={false}>
          {[...v].map((_, i) => (
            <motion.span
              key={i}
              initial={{ scale: 0, y: 20 }}
              animate={{ scale: 1, y: 0, backgroundColor: bad ? '#dc2626' : INK }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 26 }}
              className="mx-[0.6vw] block h-[3.2vw] max-h-7 min-h-3 w-[3.2vw] min-w-3 max-w-7 rounded-full shadow-[0_0_24px_rgba(201,200,199,.35)]"
            />
          ))}
        </AnimatePresence>
        <motion.span
          aria-hidden
          className="ml-[1vw] block h-[14vw] max-h-[120px] w-[0.9vw] min-w-[4px] max-w-[8px] bg-[#dc2626] shadow-[0_0_30px_4px_rgba(220,38,38,.6)] md:h-[8vw]"
          animate={{ opacity: busy ? [1, 0.2, 1] : [1, 1, 0, 0] }}
          transition={{
            duration: busy ? 0.4 : 1.05,
            repeat: Infinity,
            times: busy ? undefined : [0, 0.5, 0.5, 1],
          }}
        />
      </motion.div>

      <AnimatePresence>
        {locked && (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-6 font-mono text-[11px] uppercase tracking-[0.3em] text-[#dc2626]"
          >
            locked · 15m
          </motion.p>
        )}
      </AnimatePresence>

      {bio && prepared && (
        <motion.button
          type="button"
          aria-label={api.bioName()}
          onClick={(e) => {
            e.stopPropagation();
            face();
          }}
          initial={{ opacity: 0, scale: 0.6, filter: 'blur(8px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          transition={{ delay: 0.5, type: 'spring', stiffness: 200, damping: 18 }}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          className="relative mt-10 h-16 w-16 text-[#C9C8C7] md:h-14 md:w-14"
        >
          <motion.span
            aria-hidden
            className="absolute -inset-4 rounded-full border border-[#dc2626]/50"
            animate={{ scale: [0.8, 1.25], opacity: [0.8, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
          <BioGlyph scanning={scanning} />
        </motion.button>
      )}
      <AnimatePresence>
        {bioErr && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-4 font-mono text-[11px] uppercase tracking-[0.3em] text-[#C9C8C7]/50"
          >
            {bioErr} · type the key
          </motion.p>
        )}
      </AnimatePresence>

      <div className="pointer-events-none fixed bottom-8 left-1/2 -translate-x-1/2">
        <Star heat={heat} className="h-9 w-9 md:h-10 md:w-10" />
      </div>
    </div>
  );
};

/** One-time offer after a password unlock: save this device's biometric. */
const SaveBio = ({ onDone }: { onDone: () => void }) => {
  const [state, setState] = useState<'ask' | 'busy' | 'saved'>('ask');
  const [err, setErr] = useState('');
  const [prepared, setPrepared] = useState<Awaited<ReturnType<typeof api.prepareSave>> | null>(
    null
  );
  const name = api.bioName();
  const prepare = useCallback(() => {
    api.prepareSave().then(setPrepared, () => setErr('offline'));
  }, []);
  useEffect(prepare, [prepare]);

  const save = async () => {
    if (!prepared) return;
    setState('busy');
    setErr('');
    try {
      local.set(BIO, await api.savePasskey(prepared));
      setState('saved');
      setTimeout(onDone, 1400);
    } catch (e) {
      setErr(api.passkeyError(e));
      setState('ask');
      setPrepared(null);
      prepare();
    }
  };
  return (
    <motion.div
      initial={{ y: -80, opacity: 0, filter: 'blur(10px)' }}
      animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
      exit={{ y: -80, opacity: 0, filter: 'blur(10px)' }}
      transition={{ type: 'spring', stiffness: 220, damping: 22, delay: 0.9 }}
      className="fixed left-1/2 top-4 z-40 flex -translate-x-1/2 items-center gap-1 border border-[#C9C8C7]/15 bg-black/70 p-1 font-mono text-[11px] uppercase tracking-[0.2em] text-[#C9C8C7] backdrop-blur-xl"
    >
      <button
        type="button"
        onClick={save}
        disabled={state !== 'ask' || !prepared}
        className="group flex items-center gap-2.5 px-3 py-2 transition-colors hover:bg-[#dc2626] hover:text-black"
      >
        <span className="h-4 w-4">
          <BioGlyph scanning={state === 'busy'} />
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={state}
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -8, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {state === 'saved' ? 'saved' : err ? `${err}, retry` : prepared ? `save ${name}` : '…'}
          </motion.span>
        </AnimatePresence>
      </button>
      {state === 'ask' && (
        <button
          type="button"
          aria-label="not now"
          onClick={() => {
            local.set(BIO_NO, '1');
            onDone();
          }}
          className="px-3 py-2 text-[#C9C8C7]/40 transition-colors hover:text-[#C9C8C7]"
        >
          ×
        </button>
      )}
    </motion.div>
  );
};

/**
 * Cmd/Ctrl+0 opens the add menu. It shadows the browser's reset-zoom, but only
 * while /art is open — the rest of the site keeps the normal shortcut.
 */
const useAddShortcut = (toggle: () => void) => {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        !e.shiftKey &&
        (e.key === '0' || e.code === 'Digit0')
      ) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [toggle]);
};

/**
 * Empties the workspace. Two taps: the first arms it (turns red, says so), the
 * second clears. It disarms itself after a few seconds.
 */
const ClearAll = ({ onClear }: { onClear: () => void }) => {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <motion.button
      type="button"
      layout
      onClick={() => (armed ? (setArmed(false), onClear()) : setArmed(true))}
      whileTap={{ scale: 0.94 }}
      className={`studio-button whitespace-nowrap ${armed ? 'studio-button-danger' : 'studio-button-ghost'}`}
    >
      {armed ? 'Tap to clear all' : 'Clear all'}
    </motion.button>
  );
};

/** One + for everything: tap it, pick files or a whole folder. */
const Add = ({ onFiles, onFolder }: { onFiles: () => void; onFolder: () => void }) => {
  const [open, setOpen] = useState(false);
  useAddShortcut(useCallback(() => setOpen((o) => !o), []));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div ref={ref} className="relative flex items-center justify-center">
      <AnimatePresence>
        {open &&
          (
            [
              ['files', onFiles, -1],
              ['folder', onFolder, 1],
            ] as const
          ).map(([label, fn, dir]) => (
            <motion.button
              key={label}
              type="button"
              onClick={pick(fn)}
              initial={{ opacity: 0, x: 0, scale: 0.6 }}
              animate={{ opacity: 1, x: dir * 92, scale: 1 }}
              exit={{ opacity: 0, x: 0, scale: 0.6 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="studio-add-option absolute whitespace-nowrap"
            >
              {label === 'files' ? 'Files' : 'Folder'}
            </motion.button>
          ))}
      </AnimatePresence>
      <motion.button
        type="button"
        aria-label="add files or a folder"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.92 }}
        animate={{ rotate: open ? 45 : 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 22 }}
        className="studio-add-fab relative z-10 flex items-center justify-center rounded-full"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        >
          <path d="M12 4v16M4 12h16" />
        </svg>
      </motion.button>
    </div>
  );
};

interface UploadActions {
  onFiles: () => void;
  onFolder: () => void;
  onArtist: () => void;
}

/** The add-work box, on Home when nothing is waiting and on Add work. */
const UploadTarget = ({ onFiles, onFolder, onArtist }: UploadActions) => (
  <div className="studio-upload-target">
    <div className="studio-file-mark" aria-hidden>
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.3">
        <path d="M13 6h15l8 8v28H13zM28 6v9h8M19 28h11M24.5 22.5v11" />
      </svg>
    </div>
    <h2>Add photos and videos</h2>
    <p>
      <span className="hidden md:inline">Drop them anywhere on this page. </span>
      You’ll see a preview before anything goes live.
    </p>
    <div className="studio-actions">
      <button className="studio-button studio-button-primary" onClick={onFiles}>
        Choose files
      </button>
      <button className="studio-button" onClick={onFolder}>
        Choose folder
      </button>
    </div>
    <button className="studio-text-link studio-upload-artist" onClick={onArtist}>
      More than one artist? <span>Send them together</span>
    </button>
    <p className="studio-upload-limit">200 files per drop · 5 GB per file</p>
  </div>
);

/** The empty Add work page; detailed guidance lives in Help. */
const DropWord = (actions: UploadActions) => {
  useAddShortcut(actions.onFiles);
  return (
    <section className="studio-upload-empty">
      <div className="studio-page-heading">
        <h1>Add work</h1>
      </div>
      <UploadTarget {...actions} />
    </section>
  );
};

// ─── room ──────────────────────────────────────────────────────────────────

type Phase = 'idle' | 'sending' | 'sent' | 'error';

/** A folder in the drop — usually one artist/client. */
interface Group {
  id: string;
  name: string;
  note: string;
}

const uid = () => Math.random().toString(36).slice(2, 9);

/** Same alphabet the server allows for a folder, so what he sees is what lands. */
const folderName = (n: string) =>
  n
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+/, '')
    .trim()
    .slice(0, 80);

const useCols = () => {
  const get = () =>
    typeof window === 'undefined'
      ? 4
      : window.innerWidth < 640
        ? 2
        : window.innerWidth < 1100
          ? 3
          : 4;
  const [c, setC] = useState(get);
  useEffect(() => {
    const on = () => setC(get());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return c;
};

const Field = ({
  value,
  onChange,
  placeholder,
  className = '',
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
  disabled?: boolean;
}) => (
  <input
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    aria-label={placeholder}
    disabled={disabled}
    className={`studio-input min-w-0 ${className}`}
  />
);

const Chip = ({
  children,
  onClick,
  hot,
}: {
  children: ReactNode;
  onClick: () => void;
  hot?: boolean;
}) => (
  <motion.button
    type="button"
    onClick={onClick}
    whileTap={{ scale: 0.94 }}
    className={`studio-chip max-w-[14rem] truncate${hot ? ' is-hot' : ''}`}
  >
    {children}
  </motion.button>
);

export type TourEvent = 'added' | 'details' | 'sent' | 'preview' | 'shipped';

/** Practice drops never touch the API — the tour runs the whole flow locally. */
const isPractice = (id: string) => id.startsWith('practice-');
const SAMPLES = ['2hollis-1.jpeg', 'frostchildren-1.jpeg', 'frostchildren-2.jpeg'];

const Room = ({
  heat,
  onDim,
  practice = false,
  samples = 0,
  onTour,
  onHelp,
  onOut,
  onBio,
}: {
  heat: MotionValue<number>;
  onDim: (d: boolean) => void;
  /** tour mode: sends are simulated, nothing is saved or uploaded */
  practice?: boolean;
  /** bump to drop the sample photos in */
  samples?: number;
  onTour?: (e: TourEvent) => void;
  onHelp: () => void;
  onOut: () => void;
  onBio?: () => void;
}) => {
  const [items, setItems] = useState<Item[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  /** "Put in order": taps number the files instead of selecting them (`selected` keeps tap order) */
  const [ordering, setOrdering] = useState(false);
  const [newFolder, setNewFolder] = useState('');
  const [drag, setDrag] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [title, setTitle] = useState('');
  const [city, setCity] = useState('');
  const [placement, setPlacement] = useState<'top' | 'anywhere'>('top');
  const [note, setNote] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [requests, setRequests] = useState<api.ArtRequest[]>([]);
  const [route, go] = useHashRoute();
  const view = route.view;
  const setView = useCallback((next: StudioView) => go({ view: next }), [go]);
  const [olderCursor, setOlderCursor] = useState<string | undefined>();
  const [worker, setWorker] = useState<WorkerHeartbeat | null>(null);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [draftState, setDraftState] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const folderPicker = useRef<HTMLInputElement>(null);
  /** artist the next picked or dropped files go into (null = sort by folder) */
  const pickInto = useRef<string | null>(null);
  const dropInto = useRef<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  /** artists made with Add artist stay on the canvas while they are still empty */
  const fresh = useRef(new Set<string>());
  const [newArtist, setNewArtist] = useState('');
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const cols = useCols();
  const busy = phase === 'sending';
  const locked = busy || phase === 'sent';

  // ── draft: survive a refresh ──
  const restored = useRef(false);
  useEffect(() => {
    if (practice) return;
    let cancelled = false;
    loadDraft().then((d) => {
      if (cancelled) return;
      if (d?.items.length) {
        setGroups(d.groups);
        setItems(
          d.items.map((i) => ({ ...i, url: URL.createObjectURL(previewBlob(i.file)), loaded: 0 }))
        );
        setTitle(d.title);
        setCity(d.city);
        setPlacement(d.placement);
        setNote(d.note);
        setDraftState('Draft restored from this device');
      }
      restored.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, [practice]);
  useEffect(() => {
    if (practice || !restored.current || phase === 'sending') return;
    if (items.length) setDraftState('Saving draft…');
    const t = setTimeout(() => {
      if (!items.length) clearDraft();
      else
        saveDraft({
          items: items.map(({ id, file, rot, group, label, note: n }) => ({
            id,
            file,
            rot,
            group,
            label,
            note: n,
          })),
          groups,
          title,
          city,
          placement,
          note,
        }).then((saved) =>
          setDraftState(
            saved === undefined
              ? 'Draft could not be saved on this device'
              : 'Draft saved on this device'
          )
        );
    }, 400);
    return () => clearTimeout(t);
  }, [items, groups, title, city, placement, note, phase, practice]);

  const total = items.reduce((s, i) => s + i.file.size, 0);
  const loaded = items.reduce((s, i) => s + i.loaded, 0);
  const pct = useSpring(0, { stiffness: 60, damping: 20 });
  const pctText = useTransform(pct, (p) => String(Math.floor(p)).padStart(2, '0'));
  useEffect(() => pct.set(total ? (loaded / total) * 100 : 0), [loaded, total, pct]);

  // previous status per drop, so a background tab can say what changed
  const seen = useRef<Map<string, api.ArtStatus> | null>(null);
  const refresh = useCallback(
    () =>
      api
        .desk()
        .then(({ requests: list, worker: health, next }) => {
          const before = seen.current;
          seen.current = new Map(list.map((r) => [r.id, r.status]));
          if (before) notifyChanges(before, list);
          // keep older pages Imanol already loaded; refresh only replaces the newest page
          setRequests((cur) => {
            const ids = new Set(list.map((r) => r.id));
            const oldest = list[list.length - 1]?.createdAt ?? '';
            const kept = cur.filter(
              (r) => !isPractice(r.id) && !ids.has(r.id) && r.createdAt < oldest
            );
            return [...cur.filter((r) => isPractice(r.id)), ...list, ...kept];
          });
          setOlderCursor((c) => (c && next && c < next ? c : next));
          setWorker(health ?? null);
          setConnected(true);
        })
        .catch(() => setConnected(false)),
    []
  );
  useEffect(() => {
    refresh();
    const t = setInterval(() => document.visibilityState === 'visible' && refresh(), 20000);
    // coming back to the tab shows what changed now, not up to 20 seconds later
    const back = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', back);
    };
  }, [refresh]);

  useEffect(() => {
    folderPicker.current?.setAttribute('webkitdirectory', '');
  }, []);

  /** Files from a folder join the group of that name (made if new); loose files stay loose. */
  const add = useCallback(
    (incoming: Incoming[], into: string | null = null) => {
      if (!incoming.length || busy) return;
      const problem = fileProblem(
        incoming.map((i) => i.file),
        items.length
      );
      if (problem) {
        setUploadError(problem);
        return;
      }
      setUploadError('');
      setView('upload');
      const gs = [...groupsRef.current];
      const groupFor = (folder: string) => {
        if (!folder) return null;
        let g = gs.find((x) => x.name.toLowerCase() === folder.toLowerCase());
        if (!g) gs.push((g = { id: uid(), name: folder, note: '' }));
        return g.id;
      };
      const next: Item[] = incoming.map(({ file, folder }) => ({
        id: `${file.name}-${file.size}-${uid()}`,
        file,
        url: URL.createObjectURL(previewBlob(file)),
        rot: (Math.random() - 0.5) * 3,
        loaded: 0,
        group: into ?? groupFor(folder),
        label: '',
        note: '',
      }));
      setGroups(gs);
      setItems((cur) => [...cur, ...next]);
    },
    [busy, items.length, setView]
  );

  // folders with nothing left in them disappear (a freshly added artist waits for files)
  useEffect(() => {
    setGroups((gs) => {
      gs.forEach((g) => items.some((i) => i.group === g.id) && fresh.current.delete(g.id));
      const kept = gs.filter((g) => fresh.current.has(g.id) || items.some((i) => i.group === g.id));
      return kept.length === gs.length ? gs : kept;
    });
    setSelected((sel) => {
      const kept = new Set([...sel].filter((id) => items.some((i) => i.id === id)));
      return kept.size === sel.size ? sel : kept;
    });
  }, [items]);

  // whole window is the drop target — files or whole folders
  useEffect(() => {
    let depth = 0;
    const enter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (depth++ === 0) setDrag(true);
    };
    const leave = () => {
      if (--depth <= 0) {
        depth = 0;
        setDrag(false);
        setDragOver(null);
      }
    };
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      e.preventDefault();
      depth = 1;
      leave();
      // an empty artist's drop zone marks itself first (React handles the event before window)
      const into = dropInto.current;
      dropInto.current = null;
      fromDrop(e.dataTransfer).then((list) => add(list, into));
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [add]);

  const stopSelecting = useCallback(() => {
    setSelected(new Set());
    setOrdering(false);
  }, []);
  const saveOrder = () => {
    setItems((cur) => arrange(cur, selected));
    stopSelecting();
  };

  // esc lets go of the selection
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && stopSelecting();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [stopSelecting]);

  const remove = (id: string) =>
    setItems((cur) => {
      const it = cur.find((i) => i.id === id);
      if (it) URL.revokeObjectURL(it.url);
      return cur.filter((i) => i.id !== id);
    });

  const patchItem = (id: string, patch: Partial<Item>) =>
    setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const patchGroup = (id: string, patch: Partial<Group>) =>
    setGroups((cur) => cur.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const moveGroup = (id: string, by: -1 | 1) =>
    setGroups((cur) => {
      const i = cur.findIndex((g) => g.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= cur.length) return cur;
      const next = [...cur];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const toggle = (id: string) =>
    setSelected((cur) => {
      const n = new Set(cur);
      if (!n.delete(id)) n.add(id);
      return n;
    });

  /** Put the selection into a folder (null = loose). */
  const moveTo = (group: string | null) => {
    setItems((cur) => cur.map((i) => (selected.has(i.id) ? { ...i, group } : i)));
    setSelected(new Set());
  };

  const makeFolder = () => {
    const name = newFolder.trim();
    const existing = groups.find((g) => name && g.name.toLowerCase() === name.toLowerCase());
    if (existing) return (moveTo(existing.id), setNewFolder(''));
    const g = { id: uid(), name, note: '' };
    setGroups((cur) => [...cur, g]);
    moveTo(g.id);
    setNewFolder('');
  };

  /** Remove an artist; its files stay, without an artist. */
  const ungroup = (id: string) => {
    fresh.current.delete(id);
    setGroups((cur) => cur.filter((g) => g.id !== id));
    setItems((cur) => cur.map((i) => (i.group === id ? { ...i, group: null } : i)));
  };
  const addArtist = () => {
    const g = { id: uid(), name: '', note: '' };
    fresh.current.add(g.id);
    setGroups((cur) => [...cur, g]);
    setNewArtist(g.id);
  };
  const pickFiles = (into: string | null = null) => {
    pickInto.current = into;
    picker.current?.click();
  };

  const reset = () => {
    items.forEach((i) => URL.revokeObjectURL(i.url));
    setItems([]);
    setGroups([]);
    setTitle('');
    setCity('');
    setNote('');
    setPlacement('top');
    stopSelecting();
    setPhase('idle');
    if (!practice) clearDraft();
  };

  /** The tour's send: fake the upload, then walk a local drop through the queue. */
  const sendPractice = async () => {
    const ms = 2600;
    const t0 = performance.now();
    await new Promise<void>((done) => {
      const tick = () => {
        const p = Math.min((performance.now() - t0) / ms, 1);
        setItems((cur) => cur.map((i) => ({ ...i, loaded: i.file.size * p })));
        if (p < 1) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    const now = new Date().toISOString();
    const req: api.ArtRequest = {
      id: `practice-${uid()}`,
      createdAt: now,
      updatedAt: now,
      status: 'pending',
      title: title || 'practice drop',
      city,
      placement,
      note,
      files: items.map((i) => ({
        name: i.file.name,
        key: '',
        size: i.file.size,
        type: i.file.type,
      })),
    };
    setRequests((r) => [req, ...r]);
    changeView('drops');
    setPhase('sent');
    onTour?.('sent');
    setTimeout(reset, 1900);
    const step = (status: api.ArtStatus, extra: Partial<api.ArtRequest> = {}) =>
      setRequests((cur) => cur.map((c) => (c.id === req.id ? { ...c, status, ...extra } : c)));
    setTimeout(() => step('working'), 4200);
    setTimeout(() => {
      step('preview', { summary: 'Practice run. Nothing was uploaded or published.' });
      onTour?.('preview');
    }, 8200);
  };

  const send = async () => {
    if (!items.length || busy) return;
    const problem = fileProblem(items.map((i) => i.file));
    if (problem) {
      setUploadError(problem);
      return;
    }
    setUploadError('');
    setPhase('sending');
    stopSelecting();
    setItems((cur) => cur.map((i) => ({ ...i, loaded: 0 })));
    if (practice) return sendPractice();
    try {
      // each group gets its own folder in the drop; names kept unique
      const used = new Set<string>();
      const folderOf = new Map<string, string>();
      groups.forEach((g, n) => {
        const base = folderName(g.name) || `folder ${n + 1}`;
        let f = base;
        for (let k = 2; used.has(f.toLowerCase()); k++) f = `${base} ${k}`;
        used.add(f.toLowerCase());
        folderOf.set(g.id, f);
      });
      const folderFor = (i: Item) => (i.group ? (folderOf.get(i.group) ?? '') : '');

      const { id, uploads } = await api.start(
        items.map((i) => ({ file: i.file, folder: folderFor(i) }))
      );
      if (uploads.length !== items.length)
        throw new Error('The upload could not reserve every file. Please try again.');
      let next = 0;
      const worker = async () => {
        while (next < items.length) {
          const n = next++;
          const it = items[n];
          await api.put(uploads[n], it.file, (b) =>
            setItems((cur) => cur.map((c) => (c.id === it.id ? { ...c, loaded: b } : c)))
          );
        }
      };
      // Thumbnails ride along one at a time; a slow or failed one never holds up the drop.
      const thumbs: Record<string, string> = {};
      let stopThumbs = false;
      const thumbWork = (async () => {
        for (let n = 0; n < items.length && !stopThumbs; n++) {
          const blob = await makeThumb(items[n].file);
          if (blob && !stopThumbs && (await api.putBlob(uploads[n].thumbUrl, blob)))
            thumbs[uploads[n].name] = uploads[n].thumbKey;
        }
      })();
      await Promise.all([worker(), worker(), worker()]);
      await Promise.race([thumbWork, new Promise((r) => setTimeout(r, 90_000))]);
      stopThumbs = true;
      const req = await api.submit({
        thumbs,
        id,
        title:
          title.trim() ||
          groups
            .filter((g) => items.some((i) => i.group === g.id))
            .map((g) => g.name.trim())
            .filter(Boolean)
            .join(' + '),
        city,
        placement,
        note,
        ordered: true,
        files: uploads.map(({ url: _url, thumbUrl: _t, thumbKey: _k, ...f }, n) => ({
          ...f,
          label: items[n].label.trim(),
          note: items[n].note.trim(),
        })),
        groups: groups
          .map((g) => ({ g, n: items.findIndex((i) => i.group === g.id) }))
          .filter(({ n }) => n >= 0)
          .map(({ g, n }) => ({
            folder: uploads[n].folder ?? '',
            name: g.name.trim(),
            note: g.note.trim(),
          })),
      });
      setRequests((r) => [req, ...r]);
      changeView('drops');
      setPhase('sent');
      setTimeout(reset, 1900);
    } catch (e) {
      setUploadError(
        e instanceof api.Unauthorized
          ? 'Your session expired. Your draft is safe; sign out and sign in again.'
          : 'The upload did not finish. Your files are still here. Check your connection, then try sending again.'
      );
      setPhase('error');
    }
  };

  useEffect(() => onDim(items.length > 0), [items.length, onDim]);
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    // A phone that locks mid-upload stalls it; keep the screen on while files go up.
    let lock: { release: () => Promise<void> } | undefined;
    const wake = (
      navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<typeof lock> } }
    ).wakeLock;
    const hold = () =>
      wake?.request('screen').then(
        (l) => (lock = l),
        () => {}
      );
    hold();
    const back = () => document.visibilityState === 'visible' && hold();
    document.addEventListener('visibilitychange', back);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('visibilitychange', back);
      lock?.release().catch(() => {});
    };
  }, [busy]);

  // ── tour hooks ──
  useEffect(() => {
    if (items.length) onTour?.('added');
  }, [items.length, onTour]);
  useEffect(() => {
    if (detailsOpen) onTour?.('details');
  }, [detailsOpen, onTour]);
  const seenSamples = useRef(samples); // only react to a new press, never on mount
  useEffect(() => {
    if (!practice || samples === seenSamples.current) return;
    seenSamples.current = samples;
    Promise.all(
      SAMPLES.map(async (n) => {
        const b = await fetch(`/images/${n}`).then((r) => r.blob());
        return { file: new File([b], n, { type: b.type || 'image/jpeg' }), folder: 'PRACTICE' };
      })
    ).then(add, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [samples]);

  const sections = [
    ...groups.map((g) => ({ g, list: items.filter((i) => i.group === g.id) })),
    { g: null, list: items.filter((i) => !i.group) },
  ].filter((s) => s.g || s.list.length);
  const selecting = selected.size > 0;
  const selGroups = new Set(items.filter((i) => selected.has(i.id)).map((i) => i.group));

  const AddTiles = () => (
    <motion.div layout className="flex justify-center pb-6 pt-10">
      <Add onFiles={() => pickFiles()} onFolder={() => folderPicker.current?.click()} />
    </motion.div>
  );

  const persistDraft = async () => {
    if (practice || !items.length) return true;
    return (await saveDraft({ items, groups, title, city, placement, note })) !== undefined;
  };
  const uploadActions: UploadActions = {
    onFiles: () => pickFiles(),
    onFolder: () => folderPicker.current?.click(),
    onArtist: () => {
      addArtist();
      setView('upload');
    },
  };
  const updateRequest = (r: api.ArtRequest) => {
    setRequests((cur) =>
      r.status === 'removed'
        ? cur.filter((c) => c.id !== r.id)
        : cur.map((c) => (c.id === r.id ? r : c))
    );
    if (isPractice(r.id) && r.status === 'live') onTour?.('shipped');
  };
  const changeView = (next: StudioView) => {
    setView(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className="studio-room" data-dragging={drag || undefined}>
      <WorkspaceHeader
        view={view}
        onView={changeView}
        attention={requests.filter((r) => needsAttention(r.status)).length}
        draftCount={items.length}
        worker={worker}
        connected={connected}
        onRefresh={refresh}
        busy={busy}
        onOut={async () => {
          if (!(await persistDraft()))
            throw new Error(
              'Your draft could not be saved. Keep this tab open and send it before signing out.'
            );
          onOut();
        }}
        onBio={onBio}
      />
      {practice && (
        <div className="studio-notice">
          Practice mode. These files and actions never upload or publish anything.
        </div>
      )}
      {uploadError && (
        <p className="studio-error" role="alert">
          {uploadError}
        </p>
      )}
      {view === 'help' && (
        <StudioHelp
          onPractice={async () => {
            if (!(await persistDraft())) {
              setUploadError('Your draft could not be saved. Send it before starting practice.');
              return;
            }
            onHelp();
          }}
          onNewDrop={() => changeView('upload')}
        />
      )}
      <div className="studio-content" hidden={view !== 'upload'}>
        {items.length > 0 && (
          <div className="studio-draft-state">
            <span>
              {items.length} files · {formatBytes(total)}
            </span>
            <span role="status">
              {practice ? 'Practice draft' : busy ? 'Uploading — keep this tab open' : draftState}
            </span>
          </div>
        )}
        <input
          ref={picker}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            add(fromList(e.target.files), pickInto.current);
            pickInto.current = null;
            e.target.value = '';
          }}
        />
        <input
          ref={folderPicker}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            add(fromList(e.target.files));
            e.target.value = '';
          }}
        />

        {/* empty: the word is the button */}
        <AnimatePresence mode="wait">
          {!items.length && !groups.length ? (
            <motion.div
              key="empty"
              exit={{
                opacity: 0,
                scale: 0.94,
                filter: 'blur(14px)',
                transition: { duration: 0.45, ease: EASE },
              }}
              className="relative"
            >
              <DropWord {...uploadActions} />
            </motion.div>
          ) : (
            <motion.div
              key="grid"
              className="studio-file-grid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              <div className="studio-canvas-bar">
                <p className="studio-muted">
                  {ordering
                    ? 'Tap your photos in the order you want them. Tap again to undo one.'
                    : items.length > 1
                      ? `They go on your site in this order${groups.length > 1 ? ', top artist first' : ''}.`
                      : ''}
                </p>
                {!locked && !ordering && (
                  <div className="studio-actions">
                    {sections.some((s) => s.list.length > 1) && (
                      <button
                        type="button"
                        className="studio-button"
                        onClick={() => {
                          setSelected(new Set());
                          setOrdering(true);
                        }}
                      >
                        Put in order
                      </button>
                    )}
                    <button type="button" className="studio-button" onClick={addArtist}>
                      <span aria-hidden>+</span> Add artist
                    </button>
                  </div>
                )}
              </div>
              {sections.map(({ g, list }, si) => {
                const columns = Array.from({ length: cols }, (_, c) =>
                  list.filter((_, i) => i % cols === c)
                );
                const gi = g ? groups.indexOf(g) : -1;
                const tapped = ordering
                  ? [...selected].filter((id) => list.some((i) => i.id === id))
                  : [];
                return (
                  <motion.section
                    key={g?.id ?? 'loose'}
                    layout
                    className={`studio-artist${g ? '' : ' is-loose'}${si ? ' mt-6 md:mt-8' : ''}`}
                  >
                    {g ? (
                      <div className="studio-artist-head">
                        {groups.length > 1 && (
                          <span className="studio-artist-order" aria-hidden>
                            {gi + 1}
                          </span>
                        )}
                        <input
                          value={g.name}
                          onChange={(e) => patchGroup(g.id, { name: e.target.value })}
                          disabled={locked}
                          placeholder="Artist name"
                          aria-label="artist name"
                          autoFocus={g.id === newArtist}
                          className="studio-artist-name min-w-0 flex-1 basis-[12rem]"
                        />
                        <span className="studio-artist-count">
                          {list.length} {list.length === 1 ? 'file' : 'files'}
                        </span>
                        <Field
                          value={g.note}
                          onChange={(v) => patchGroup(g.id, { note: v })}
                          disabled={locked}
                          placeholder="Instructions for this artist"
                          className="studio-artist-note flex-[2] basis-[16rem]"
                        />
                        {!locked && groups.length > 1 && (
                          <div className="flex gap-1" role="group" aria-label="Folder order">
                            {([-1, 1] as const).map((by) => (
                              <button
                                key={by}
                                type="button"
                                onClick={() => moveGroup(g.id, by)}
                                disabled={gi + by < 0 || gi + by >= groups.length}
                                aria-label={`Move ${g.name || 'artist'} ${by < 0 ? 'up' : 'down'}`}
                                className="studio-icon-button"
                              >
                                <span aria-hidden>{by < 0 ? '↑' : '↓'}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {!locked && (
                          <button
                            type="button"
                            onClick={() => ungroup(g.id)}
                            className="studio-button studio-button-ghost studio-button-sm studio-danger"
                          >
                            Remove artist (keeps files)
                          </button>
                        )}
                      </div>
                    ) : (
                      groups.length > 0 && (
                        <div className="studio-artist-head is-loose">
                          <span className="studio-artist-name">No artist yet</span>
                          <span className="studio-artist-count">
                            {list.length} {list.length === 1 ? 'file' : 'files'}
                          </span>
                          <span className="studio-muted ml-auto hidden md:inline">
                            Select some to move them to an artist
                          </span>
                        </div>
                      )
                    )}
                    {g && !list.length ? (
                      <div
                        className={`studio-artist-drop${dragOver === g.id ? ' is-over' : ''}`}
                        onDragOver={() => dragOver !== g.id && setDragOver(g.id)}
                        onDragLeave={(e) =>
                          !e.currentTarget.contains(e.relatedTarget as Node) && setDragOver(null)
                        }
                        onDrop={() => (dropInto.current = g.id)}
                      >
                        <p>
                          Select photos and choose Move to {g.name.trim() || 'this artist'}, or drop
                          files here
                        </p>
                        {!locked && (
                          <button
                            type="button"
                            className="studio-button studio-button-sm"
                            onClick={() => pickFiles(g.id)}
                          >
                            Choose files
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex gap-3 md:gap-4">
                        {columns.map((col, c) => (
                          <div
                            key={c}
                            className="min-w-0 flex-1"
                            style={{ marginTop: c % 2 ? '2.5rem' : 0 }}
                          >
                            <AnimatePresence mode="popLayout">
                              {col.map((it) => (
                                <Tile
                                  key={it.id}
                                  item={it}
                                  index={items.indexOf(it)}
                                  busy={locked}
                                  selected={selected.has(it.id)}
                                  selecting={selecting}
                                  ordering={ordering}
                                  place={
                                    ordering
                                      ? tapped.indexOf(it.id) + 1
                                      : list.length > 1
                                        ? list.indexOf(it) + 1
                                        : 0
                                  }
                                  inherit={g?.name ?? ''}
                                  onRemove={() => remove(it.id)}
                                  onSelect={() => toggle(it.id)}
                                  onChange={(p) => patchItem(it.id, p)}
                                />
                              ))}
                            </AnimatePresence>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.section>
                );
              })}
              {!locked && <AddTiles />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {/* drag-over takeover */}
      <AnimatePresence>
        {drag && !dragOver && (
          <motion.div
            className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/85 text-[#C9C8C7] backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <motion.div
              className="absolute inset-4 border border-[#dc2626]/60 md:inset-8"
              initial={{ scale: 1.04 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            />
            <Glitch text="DROP" heat={STILL} className="text-[31vw] md:text-[24vw]" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* the sheet: only with the draft in view, or while it uploads so progress stays visible */}
      <AnimatePresence>
        {items.length > 0 && (view === 'upload' || busy) && (
          <motion.section
            initial={{ y: '110%' }}
            animate={{ y: 0 }}
            exit={{ y: '110%' }}
            transition={{ type: 'spring', stiffness: 140, damping: 22 }}
            className="studio-dock"
          >
            <AnimatePresence mode="wait" initial={false}>
              {busy ? (
                <motion.div
                  key="pct"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="studio-upload-progress"
                >
                  <div>
                    <strong>Uploading your work</strong>
                    <p>Keep this tab open until the upload finishes.</p>
                  </div>
                  <span className="studio-progress-number">
                    <motion.span>{pctText}</motion.span>%
                  </span>
                  <progress max={Math.max(total, 1)} value={loaded} aria-label="Upload progress" />
                </motion.div>
              ) : ordering ? (
                <motion.div
                  key="order"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="studio-dock-select"
                >
                  <span className="studio-dock-count is-accent flex-1" role="status">
                    <strong>{selected.size}</strong> of {items.length} in order
                  </span>
                  <button
                    type="button"
                    className="studio-button studio-button-ghost"
                    onClick={stopSelecting}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="studio-button studio-button-primary"
                    disabled={!selected.size}
                    onClick={saveOrder}
                  >
                    Save order
                  </button>
                </motion.div>
              ) : selecting ? (
                <motion.div
                  key="sel"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="studio-dock-select"
                >
                  <span className="studio-dock-count is-accent">
                    <strong>{selected.size}</strong> selected
                  </span>
                  <form
                    className="flex min-w-[15rem] flex-1 items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      makeFolder();
                    }}
                  >
                    <Field
                      value={newFolder}
                      onChange={setNewFolder}
                      placeholder="Artist name"
                      className="flex-1"
                    />
                    <button
                      type="submit"
                      className="studio-button studio-button-primary whitespace-nowrap"
                    >
                      New artist from selection
                    </button>
                  </form>
                  {(groups.length > 0 || !selGroups.has(null)) && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="studio-field-label pr-1">Move to artist</span>
                      {groups.map((g, n) => (
                        <Chip key={g.id} onClick={() => moveTo(g.id)}>
                          {g.name || `Artist ${n + 1}`}
                        </Chip>
                      ))}
                      {[...selGroups].some(Boolean) && (
                        <Chip onClick={() => moveTo(null)}>No artist</Chip>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelected(new Set())}
                    className="studio-button studio-button-ghost"
                  >
                    Done
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="dock"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="studio-dock-main"
                >
                  <span className="studio-dock-count">
                    <strong>{items.length}</strong> {items.length === 1 ? 'file' : 'files'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailsOpen(true)}
                    className="studio-dock-title min-w-0 flex-1 truncate text-left"
                  >
                    {title ? `${title}${city ? ` · ${city}` : ''}` : 'Who is it, and which city?'}
                  </button>
                  <ClearAll onClear={reset} />
                  <motion.button
                    type="button"
                    onClick={() => setDetailsOpen(true)}
                    whileTap={{ scale: 0.97 }}
                    className="studio-button studio-button-primary studio-dock-send"
                  >
                    {phase === 'error' ? 'Try sending again' : 'Review & send'}
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {detailsOpen && !busy && (
          <DetailsModal
            value={{ title, city, placement, note }}
            onChange={(d) => {
              if (d.title !== undefined) setTitle(d.title);
              if (d.city !== undefined) setCity(d.city);
              if (d.placement !== undefined) setPlacement(d.placement);
              if (d.note !== undefined) setNote(d.note);
            }}
            count={items.length}
            artists={groups
              .map((g, n) => ({
                name: g.name.trim() || `Artist ${n + 1}`,
                count: items.filter((i) => i.group === g.id).length,
              }))
              .filter((a) => a.count)}
            error={phase === 'error'}
            remember={!practice}
            onClose={() => setDetailsOpen(false)}
            onSend={() => {
              setDetailsOpen(false);
              send();
            }}
          />
        )}
      </AnimatePresence>

      {/* sent — slam */}
      <AnimatePresence>
        {phase === 'sent' && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black text-[#C9C8C7]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ clipPath: 'inset(50% 0 50% 0)', transition: { duration: 0.7, ease: EASE } }}
          >
            <motion.div
              initial={{ scale: 1.5 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 16 }}
            >
              <Glitch text="SENT" heat={heat} className="text-[30vw] md:text-[22vw]" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {view === 'drops' && (
        <Queue
          requests={requests}
          // a sent drop's files stay in `items` until reset, so for that moment there is no draft
          upload={phase === 'sent' ? undefined : <UploadTarget {...uploadActions} />}
          draftCount={phase === 'sent' ? 0 : items.length}
          sending={busy}
          onDraft={() => changeView('upload')}
          onChange={updateRequest}
          onOpen={(id) => go({ view: 'drops', drop: id })}
          loading={connected === null}
          unknown={connected === false}
          workerDown={connected === true && !!worker && !workerOnline(worker)}
          onOlder={
            olderCursor
              ? async () => {
                  const page = await api.older(olderCursor);
                  setRequests((cur) => [
                    ...cur,
                    ...page.requests.filter((r) => !cur.some((c) => c.id === r.id)),
                  ]);
                  setOlderCursor(page.next);
                }
              : undefined
          }
        />
      )}
      {route.drop && (
        <DropDetail
          key={route.drop}
          id={route.drop}
          initial={requests.find((r) => r.id === route.drop)}
          onClose={() => go({ view: 'drops' })}
          onCreated={(r) => {
            setRequests((cur) => [r, ...cur]);
            go({ view: 'drops', drop: r.id });
          }}
          onChange={(r) => {
            updateRequest(r);
            if (r.status === 'removed') go({ view: 'drops' }, true);
          }}
        />
      )}
      {view === 'library' && (
        <Suspense fallback={<p className="studio-muted">Loading library…</p>}>
          <Library
            tab={route.arg}
            onTab={(tab) => go({ view: 'library', arg: tab }, true)}
            onEditSent={(r) => {
              setRequests((cur) => [r, ...cur]);
              go({ view: 'drops', drop: r.id });
            }}
          />
        </Suspense>
      )}
      {view === 'insights' && (
        <Suspense
          fallback={
            <div className="studio-detail-loading" role="status">
              <span className="sr-only">Loading insights…</span>
              <span className="studio-skeleton" style={{ width: 160, height: 24 }} aria-hidden />
              <span
                className="studio-skeleton"
                style={{ width: '100%', height: 180 }}
                aria-hidden
              />
            </div>
          }
        >
          <Insights
            range={route.arg}
            onRange={(range) => go({ view: 'insights', arg: range }, true)}
          />
        </Suspense>
      )}
    </div>
  );
};

const NOTIFY: Partial<Record<api.ArtStatus, string>> = {
  preview: 'is ready to review',
  question: 'has a question for you',
  live: 'is live on your website',
  failed: 'needs attention',
};
/** Only when the tab is in the background and Imanol turned notifications on. */
function notifyChanges(before: Map<string, api.ArtStatus>, list: api.ArtRequest[]) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  if (document.visibilityState === 'visible') return;
  for (const r of list) {
    const was = before.get(r.id);
    const what = NOTIFY[r.status];
    if (!what || !was || was === r.status) continue;
    try {
      const n = new Notification(`${r.title || 'Your drop'} ${what}`, {
        tag: `drop-${r.id}-${r.status}`,
      });
      n.onclick = () => {
        window.focus();
        window.location.hash = `#drop/${r.id}`;
        n.close();
      };
    } catch {
      /* some browsers only allow notifications from a service worker */
    }
  }
}

// ─── page ──────────────────────────────────────────────────────────────────

export const StudioPage = () => {
  useMetaTags({ title: 'studio', description: '', noindex: true });
  const { heat, field } = usePointerHeat();
  const [open, setOpen] = useState(false);
  const [offerBio, setOfferBio] = useState(false);
  const [canBio, setCanBio] = useState(false);
  useEffect(() => {
    api.canPasskey().then(setCanBio);
  }, []);
  const [, setDim] = useState(false);

  // a live session in this tab skips the lock
  useEffect(() => {
    const t = sess.get(TOKEN);
    if (!t) return;
    api.setToken(t);
    api.list().then(
      () => setOpen(true),
      () => sess.set(TOKEN, '')
    );
  }, []);

  // ── first visit: welcome screen, then a guided practice run ──
  const [welcome, setWelcome] = useState(false);
  const [tour, setTour] = useState<number | null>(null); // step index while touring
  const [samples, setSamples] = useState(0);
  const [roomKey, setRoomKey] = useState(0); // remount Room to throw practice state away

  const offerBioIfNew = async () => {
    if (!local.get(BIO) && !local.get(BIO_NO) && (await api.canPasskey())) setOfferBio(true);
  };

  const onOpen = async (via: 'key' | 'bio') => {
    setOpen(true);
    if (via === 'key') offerBioIfNew();
  };

  const endTour = () => {
    local.set(WELCOMED, '1');
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    setWelcome(false);
    setTour(null);
    setSamples(0);
    setRoomKey((k) => k + 1);
    offerBioIfNew();
  };

  const steps: Step[] = [
    {
      title: 'drop your work',
      body: 'Choose files or a whole folder (or press ⌘0). No files handy? Use the samples.',
      action: { label: 'use samples', run: () => setSamples((n) => n + 1) },
    },
    {
      title: 'shape it',
      body: 'The numbers are the order on your site. Tap Put in order, then tap your photos first to last. Each folder is its own artist.',
      next: true,
    },
    {
      title: 'the details',
      body: 'Tap Review & send at the bottom. Say who it is and which city. Your past answers come back as shortcuts.',
    },
    {
      title: 'send it',
      body: 'Hit send in the details. This is practice, so nothing actually uploads.',
    },
    {
      title: 'watch it land',
      body: 'It shows on Home while the preview is made. If anything is unclear, you get a question here instead.',
    },
    {
      title: 'ship it',
      body: 'With a real drop you open the preview first. Tap Review & publish, then Publish to website, then confirm. Try it now.',
    },
    {
      title: "you're ready",
      body: 'That was the whole thing. From here every drop is real.',
    },
  ];
  // real actions move the tour on — only forward, never back
  const onTour = useCallback((e: TourEvent) => {
    const at: Record<TourEvent, number> = { added: 1, details: 3, sent: 4, preview: 5, shipped: 6 };
    setTour((cur) => (cur === null ? cur : Math.max(cur, at[e])));
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-[100svh] overflow-x-hidden bg-black text-[#C9C8C7] selection:bg-[#dc2626] selection:text-black">
        {!open && <Backdrop field={field} intensity={1} />}
        <AnimatePresence mode="wait">
          {open ? (
            <Shutter key="room" k="room">
              <Room
                key={roomKey}
                heat={heat}
                onDim={setDim}
                practice={tour !== null}
                samples={samples}
                onTour={onTour}
                onHelp={() => setWelcome(true)}
                onOut={() => {
                  sess.set(TOKEN, '');
                  api.setToken('');
                  setOpen(false);
                  setWelcome(false);
                  setTour(null);
                  setOfferBio(false);
                }}
                onBio={canBio && !local.get(BIO) ? () => setOfferBio(true) : undefined}
              />
            </Shutter>
          ) : (
            <Shutter key="lock" k="lock">
              <Lock heat={heat} onOpen={onOpen} />
            </Shutter>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {offerBio && <SaveBio onDone={() => setOfferBio(false)} />}
        </AnimatePresence>
        <AnimatePresence>
          {welcome && tour === null && (
            <Welcome
              onStart={() => {
                window.location.hash = '#upload'; // the practice run starts on Add work
                setWelcome(false);
                setTour(0);
                setRoomKey((k) => k + 1); // start the practice run on a clean slate
              }}
              onSkip={endTour}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {tour !== null && (
            <Coach
              steps={steps}
              step={tour}
              onNext={() => setTour((t) => (t === null ? t : t + 1))}
              onSkip={endTour}
              onFinish={endTour}
            />
          )}
        </AnimatePresence>
        {/* film grain */}
        <motion.div
          aria-hidden
          className="pointer-events-none fixed -inset-[50%] z-[60] opacity-[0.07] mix-blend-screen"
          style={{ backgroundImage: GRAIN, display: open ? 'none' : undefined }}
          animate={{ x: ['0%', '-4%', '3%', '-2%', '0%'], y: ['0%', '3%', '-4%', '2%', '0%'] }}
          transition={{ duration: 0.5, repeat: Infinity, ease: (t: number) => (t < 1 ? 0 : 1) }}
        />
      </div>
    </MotionConfig>
  );
};
