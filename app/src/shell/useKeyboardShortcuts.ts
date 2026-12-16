import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { desktop } from '@/desktop';
import { nextVolumeFromWheel } from './wheelVolume';
import { matchesShortcut, readShortcutBindings } from './shortcuts';

/** Typing in a field shouldn't trigger the player. */
function typing(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  return Boolean(element.isContentEditable || (typeof element.tagName === 'string' && /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName)));
}

function closestMatch(target: EventTarget | null, selector: string): boolean {
  return typeof (target as Element | null)?.closest === 'function' && Boolean((target as Element).closest(selector));
}

function inBlockingControl(target: EventTarget | null): boolean {
  return closestMatch(target, '[role="menu"], [role="alertdialog"]');
}

function focusSearch(navigate: ReturnType<typeof useNavigate>) {
  const field = document.querySelector<HTMLInputElement>('input[type="search"]');
  if (field) return field.focus();
  navigate('/search');
  const started = performance.now();
  const attempt = () => {
    const field = document.querySelector<HTMLInputElement>('input[type="search"]');
    if (field) field.focus();
    else if (performance.now() - started < 3000) setTimeout(attempt, 50);
  };
  attempt();
}

/** Global shortcuts, with user-editable playback and player bindings. */
export function useKeyboardShortcuts() {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const player = usePlayer.getState();
      const ui = useUi.getState();
      const bindings = readShortcutBindings();

      // Keep the conventional search binding separate from playback shortcuts.
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        return focusSearch(navigate);
      }
      if (typing(event.target)) return;

      if (matchesShortcut(event, bindings.miniPlayer)) {
        event.preventDefault();
        void desktop?.floatingPlayer?.toggle();
        return;
      }

      if (matchesShortcut(event, bindings.playPause)) {
        if (inBlockingControl(event.target)) return;
        event.preventDefault();
        return player.togglePlay();
      }
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        return focusSearch(navigate);
      }
      if (event.key === 'Escape') {
        if (closestMatch(event.target, '[role="menu"], [role="dialog"]:not([data-full-screen])')) return;
        if (ui.fullScreen) ui.setFullScreen(false);
        else if (ui.sidePanel) ui.closeSidePanel();
        return;
      }

      if (matchesShortcut(event, bindings.mute)) {
        if (inBlockingControl(event.target)) return;
        event.preventDefault();
        ui.revealVolume();
        return player.toggleMute();
      }
      if (matchesShortcut(event, bindings.fullScreen)) {
        if (closestMatch(event.target, '[role="menu"], [role="dialog"]:not([data-full-screen]), [role="alertdialog"]')) return;
        if (!player.nowPlaying && !ui.fullScreen) return;
        event.preventDefault();
        return ui.setFullScreen(!ui.fullScreen);
      }
      if (matchesShortcut(event, bindings.lyrics)) {
        if (closestMatch(event.target, '[role="menu"], [role="dialog"]:not([data-full-screen]), [role="alertdialog"]')) return;
        event.preventDefault();
        if (ui.fullScreen) return ui.setFullScreenPanel(ui.fullScreenPanel === 'lyrics' ? null : 'lyrics');
        return ui.toggleSidePanel('lyrics');
      }

      if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && !event.shiftKey && !event.altKey && !event.metaKey) {
        if (closestMatch(event.target, '[role="menu"], [role="listbox"], [role="combobox"], [role="slider"], [role="alertdialog"]')) return;
        event.preventDefault();
        ui.revealVolume();
        return player.setVolume(nextVolumeFromWheel(player.volume, event.key === 'ArrowUp' ? -1 : 1));
      }

      if (matchesShortcut(event, bindings.next)) {
        event.preventDefault();
        return player.next();
      }
      if (matchesShortcut(event, bindings.previous)) {
        event.preventDefault();
        return player.previous();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (event.key !== ' ' && event.code !== 'Space') return;
      if (typing(event.target) || inBlockingControl(event.target)) return;
      if (closestMatch(event.target, 'button, a, [role="button"], [role="slider"]')) event.preventDefault();
    };

    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [navigate]);
}
