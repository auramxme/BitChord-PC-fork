import { useEffect, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, Captions, X } from 'lucide-react';
import { desktop } from '@/desktop';

interface Snapshot {
  title: string | null;
  artist: string | null;
  artworkUrl: string | null;
  status: string;
  positionSec: number;
  durationSec: number;
}

const empty: Snapshot = {
  title: null,
  artist: null,
  artworkUrl: null,
  status: 'idle',
  positionSec: 0,
  durationSec: 0,
};

function isSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Snapshot>;
  return (s.title === null || typeof s.title === 'string') &&
    (s.artist === null || typeof s.artist === 'string') &&
    (s.artworkUrl === null || typeof s.artworkUrl === 'string') &&
    typeof s.status === 'string' &&
    typeof s.positionSec === 'number' &&
    typeof s.durationSec === 'number';
}

function time(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  const seconds = Math.floor(value);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The isolated Electron floating window. Playback remains owned by the main app renderer. */
export function FloatingPlayerWindow() {
  const [snapshot, setSnapshot] = useState<Snapshot>(empty);
  const [seekDraft, setSeekDraft] = useState<number | null>(null);
  useEffect(() => desktop?.floatingPlayer?.onSnapshot((value) => {
    if (isSnapshot(value)) setSnapshot(value);
  }), []);

  const send = (action: 'togglePlay' | 'next' | 'previous' | 'lyrics' | 'close' | 'seek', positionSec?: number) =>
    desktop?.floatingPlayer?.command(action, positionSec);
  const progress = snapshot.durationSec > 0
    ? Math.min(100, Math.max(0, snapshot.positionSec / snapshot.durationSec * 100))
    : 0;

  return (
    <main className="flex h-screen w-screen select-none flex-col overflow-hidden rounded-xl border border-white/10 bg-[#17191e] p-3 text-white shadow-2xl">
      <header className="flex min-w-0 items-center justify-between" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50">BitChord</span>
        <button aria-label="Close mini player" onClick={() => send('close')} className="rounded-md p-1 text-white/55 hover:bg-white/10 hover:text-white" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <X size={15} />
        </button>
      </header>
      <section className="flex min-h-0 flex-1 items-center gap-3 py-2">
        <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-white/10">
          {snapshot.artworkUrl && <img src={snapshot.artworkUrl} alt="" className="size-full object-cover" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{snapshot.title ?? 'Nothing playing'}</div>
          <div className="truncate text-xs text-white/55">{snapshot.artist ?? 'Choose a track in BitChord'}</div>
          <input
            aria-label="Seek playback position"
            type="range"
            min={0}
            max={Math.max(0, snapshot.durationSec)}
            step={0.1}
            value={Math.min(snapshot.durationSec, Math.max(0, seekDraft ?? snapshot.positionSec))}
            disabled={!snapshot.durationSec}
            onPointerDown={(event) => setSeekDraft(Number(event.currentTarget.value))}
            onChange={(event) => setSeekDraft(Number(event.currentTarget.value))}
            onPointerUp={(event) => {
              send('seek', Number(event.currentTarget.value));
              setSeekDraft(null);
            }}
            onPointerCancel={() => setSeekDraft(null)}
            onKeyUp={(event) => {
              send('seek', Number(event.currentTarget.value));
              setSeekDraft(null);
            }}
            className="mt-2 h-1 w-full cursor-pointer accent-white disabled:cursor-default disabled:opacity-40"
          />
          <div className="mt-1 flex justify-between text-[10px] tabular-nums text-white/40">
            <span>{time(snapshot.positionSec)}</span><span>{time(snapshot.durationSec)}</span>
          </div>
        </div>
      </section>
      <footer className="flex items-center justify-center gap-5">
        <button aria-label="Previous track" onClick={() => send('previous')} className="rounded-full p-2 text-white/75 hover:bg-white/10"><SkipBack size={17} /></button>
        <button aria-label={snapshot.status === 'playing' ? 'Pause' : 'Play'} onClick={() => send('togglePlay')} className="grid size-9 place-items-center rounded-full bg-white text-black hover:bg-white/85">
          {snapshot.status === 'playing' ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
        <button aria-label="Next track" onClick={() => send('next')} className="rounded-full p-2 text-white/75 hover:bg-white/10"><SkipForward size={17} /></button>
        <button aria-label="Show lyrics in BitChord" onClick={() => send('lyrics')} className="rounded-full p-2 text-white/65 hover:bg-white/10"><Captions size={18} /></button>
      </footer>
    </main>
  );
}
