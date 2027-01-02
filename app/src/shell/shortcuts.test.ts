// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SHORTCUTS,
  findShortcutConflict,
  formatShortcut,
  readShortcutBindings,
  shortcutFromEvent,
  writeShortcutBindings,
} from './shortcuts';

describe('custom keyboard shortcuts', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('uses defaults and persists customized bindings', () => {
    expect(readShortcutBindings()).toEqual(DEFAULT_SHORTCUTS);
    const next = { ...DEFAULT_SHORTCUTS, playPause: 'Ctrl+Shift+p' };
    writeShortcutBindings(next);
    expect(readShortcutBindings()).toEqual(next);
  });

  it('normalizes key combinations consistently', () => {
    const event = new KeyboardEvent('keydown', { key: 'P', ctrlKey: true, shiftKey: true });
    expect(shortcutFromEvent(event)).toBe('Ctrl+Shift+p');
    expect(formatShortcut('Ctrl+ArrowRight')).toBe('Ctrl + →');
    expect(formatShortcut('Space')).toBe('Space');
  });

  it('detects duplicate assignments without flagging the current action', () => {
    expect(findShortcutConflict(DEFAULT_SHORTCUTS, 'next', 'l')).toBe('lyrics');
    expect(findShortcutConflict(DEFAULT_SHORTCUTS, 'lyrics', 'l')).toBeNull();
    expect(findShortcutConflict(DEFAULT_SHORTCUTS, 'next', 'Ctrl+Shift+n')).toBeNull();
  });

  it('recovers safely from malformed saved data', () => {
    localStorage.setItem('bitchord:keyboard-shortcuts:v1', '{bad json');
    expect(readShortcutBindings()).toEqual(DEFAULT_SHORTCUTS);
  });
});
