import { useEffect, useState } from 'react';
import { Keyboard, RotateCcw } from 'lucide-react';
import { settingsUi } from '@/pages/settingsStyles';
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_ACTIONS,
  findShortcutConflict,
  formatShortcut,
  readShortcutBindings,
  shortcutFromEvent,
  writeShortcutBindings,
  type ShortcutAction,
  type ShortcutBindings,
} from './shortcuts';

/** Editable global keyboard bindings. Changes are persisted locally on this device. */
export function ShortcutSettings() {
  const [bindings, setBindings] = useState<ShortcutBindings>(() => readShortcutBindings());
  const [recording, setRecording] = useState<ShortcutAction | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!recording) return;
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') {
        setRecording(null);
        setMessage('Shortcut recording cancelled.');
        return;
      }
      const candidate = shortcutFromEvent(event);
      if (!candidate) return;
      const conflict = findShortcutConflict(bindings, recording, candidate);
      if (conflict) {
        const label = SHORTCUT_ACTIONS.find((item) => item.id === conflict)?.label ?? conflict;
        setMessage(`That shortcut is already assigned to ${label}.`);
        return;
      }
      const next = { ...bindings, [recording]: candidate };
      setBindings(next);
      writeShortcutBindings(next);
      setRecording(null);
      setMessage('Shortcut saved.');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [bindings, recording]);

  const reset = () => {
    const next = { ...DEFAULT_SHORTCUTS };
    setBindings(next);
    writeShortcutBindings(next);
    setRecording(null);
    setMessage('Default shortcuts restored.');
  };

  return (
    <section className={settingsUi.group}>
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2 text-primary">
          <Keyboard size={18} />
          <span className="type-body font-medium">Keyboard shortcuts</span>
        </div>
        <button type="button" onClick={reset} className="flex items-center gap-1.5 rounded-full px-2 py-1 text-secondary type-[500_12px/16px] hover:bg-quinary">
          <RotateCcw size={13} /> Reset
        </button>
      </div>
      <div className="divide-y divide-separator">
        {SHORTCUT_ACTIONS.map(({ id, label, description }) => (
          <div key={id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <div className="type-body text-primary">{label}</div>
              <div className="type-[400_12px/16px] text-secondary">{description}</div>
            </div>
            <button
              type="button"
              aria-label={`Change shortcut for ${label}`}
              onClick={() => { setRecording(id); setMessage('Press a key combination. Press Escape to cancel.'); }}
              className={`shrink-0 rounded-lg border px-3 py-2 type-[500_12px/16px] ${recording === id ? 'border-key bg-key/10 text-primary' : 'border-separator bg-page text-primary hover:bg-quinary'}`}
            >
              {recording === id ? 'Press keys…' : formatShortcut(bindings[id])}
            </button>
          </div>
        ))}
      </div>
      {message && <p className="px-4 pb-3 type-[400_12px/16px] text-secondary" role="status">{message}</p>}
    </section>
  );
}
