export const SHORTCUTS_KEY = 'bitchord:keyboard-shortcuts:v1';

export const SHORTCUT_ACTIONS = [
  { id: 'playPause', label: 'Play / pause', description: 'Toggle playback' },
  { id: 'next', label: 'Next track', description: 'Skip forward in the queue' },
  { id: 'previous', label: 'Previous track', description: 'Go to the previous track' },
  { id: 'lyrics', label: 'Toggle lyrics', description: 'Open or close the lyrics panel' },
  { id: 'mute', label: 'Mute', description: 'Toggle audio mute' },
  { id: 'fullScreen', label: 'Full-screen player', description: 'Open or close the full-screen player' },\n  { id: 'miniPlayer', label: 'Floating mini-player', description: 'Show or hide the separate floating player window' },
] as const;

export type ShortcutAction = (typeof SHORTCUT_ACTIONS)[number]['id'];
export type ShortcutBindings = Record<ShortcutAction, string>;

export const DEFAULT_SHORTCUTS: ShortcutBindings = {
  playPause: 'Space',
  next: 'Ctrl+ArrowRight',
  previous: 'Ctrl+ArrowLeft',
  lyrics: 'l',
  mute: 'm',
  fullScreen: 'f',\n  miniPlayer: 'Ctrl+Shift+m',
};

const MODIFIER_ORDER = ['Ctrl', 'Alt', 'Shift', 'Meta'] as const;

function normalizeKey(key: string): string {
  if (key === ' ') return 'Space';
  if (key.length === 1) return key.toLowerCase();
  return key;
}

export function shortcutFromEvent(event: KeyboardEvent): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(event.key)) return null;
  const parts: string[] = [];
  if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Meta');
  parts.push(normalizeKey(event.key));
  return parts.join('+');
}

export function matchesShortcut(event: KeyboardEvent, binding: string): boolean {
  return Boolean(binding) && shortcutFromEvent(event) === binding;
}

export function formatShortcut(binding: string): string {
  return binding.split('+').map((part) => {
    if (part === 'Ctrl') return 'Ctrl';
    if (part === 'Meta') return '⌘';
    if (part === 'ArrowLeft') return '←';
    if (part === 'ArrowRight') return '→';
    if (part === 'ArrowUp') return '↑';
    if (part === 'ArrowDown') return '↓';
    if (part === 'Space') return 'Space';
    return part.length === 1 ? part.toUpperCase() : part;
  }).join(' + ');
}

export function readShortcutBindings(): ShortcutBindings {
  try {
    const raw = localStorage.getItem(SHORTCUTS_KEY);
    if (!raw) return { ...DEFAULT_SHORTCUTS };
    const parsed = JSON.parse(raw) as Partial<ShortcutBindings>;
    return Object.fromEntries(
      SHORTCUT_ACTIONS.map(({ id }) => [id, typeof parsed[id] === 'string' ? parsed[id] : DEFAULT_SHORTCUTS[id]]),
    ) as ShortcutBindings;
  } catch {
    return { ...DEFAULT_SHORTCUTS };
  }
}

export function writeShortcutBindings(bindings: ShortcutBindings): void {
  localStorage.setItem(SHORTCUTS_KEY, JSON.stringify(bindings));
}

export function findShortcutConflict(bindings: ShortcutBindings, action: ShortcutAction, candidate: string): ShortcutAction | null {
  return SHORTCUT_ACTIONS.find(({ id }) => id !== action && bindings[id] === candidate)?.id ?? null;
}
