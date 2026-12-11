import { useEffect, useRef } from 'react';
import { useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';

export interface UseShortcutsOptions {
  focusSearch: () => void;
  toggleLyrics?: () => void;
  toggleFullPlayer?: () => void;
  toggleShortcuts?: () => void;
  closeModals?: () => void;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function isInsideMenu(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[role="menu"]') !== null;
}

/**
 * Global keyboard shortcuts matching Web (`useKeyboardShortcuts`) plus Desktop history navigation
 * (`Cmd+[` / `Cmd+]`, `Cmd+ArrowLeft` / `Cmd+ArrowRight`).
 */
export function useShortcuts(options: UseShortcutsOptions) {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isInsideMenu(e.target)) return;

      const player = usePlayerStore.getState();
      const nav = useNavStore.getState();
      const cmd = e.metaKey || e.ctrlKey;

      if (e.key === 'Escape') {
        if (e.target instanceof HTMLElement) e.target.blur();
        if (optionsRef.current.closeModals) {
          e.preventDefault();
          optionsRef.current.closeModals();
        }
        return;
      }

      if (cmd && !e.altKey && e.key === '[') {
        e.preventDefault();
        nav.back();
        return;
      }
      if (cmd && !e.altKey && e.key === ']') {
        e.preventDefault();
        nav.forward();
        return;
      }
      if (cmd && !e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        player.next();
        return;
      }
      if (cmd && !e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        player.previous();
        return;
      }

      if (isTyping(e.target)) return;

      if (e.key === '/' && !e.shiftKey && !cmd && !e.altKey) {
        e.preventDefault();
        optionsRef.current.focusSearch();
        return;
      }

      if ((e.key === '?' || (e.code === 'Slash' && e.shiftKey)) && !cmd && !e.altKey && optionsRef.current.toggleShortcuts) {
        e.preventDefault();
        optionsRef.current.toggleShortcuts();
        return;
      }

      if (
        (e.code === 'Space' || e.key === ' ' || e.code === 'KeyK' || e.key === 'k' || e.key === 'K' || e.key === 'MediaPlayPause') &&
        !cmd &&
        !e.altKey
      ) {
        e.preventDefault();
        player.togglePlay();
        return;
      }

      if ((e.key === 'MediaTrackNext' || ((e.code === 'KeyN' || e.key === 'N') && e.shiftKey)) && !cmd && !e.altKey) {
        e.preventDefault();
        player.next();
        return;
      }

      if ((e.key === 'MediaTrackPrevious' || ((e.code === 'KeyP' || e.key === 'P') && e.shiftKey)) && !cmd && !e.altKey) {
        e.preventDefault();
        player.previous();
        return;
      }

      if (e.key === 'ArrowLeft' || (!cmd && !e.altKey && (e.code === 'KeyJ' || e.key === 'j' || e.key === 'J'))) {
        e.preventDefault();
        const step = e.code === 'KeyJ' || e.key === 'j' || e.key === 'J' ? 10 : e.shiftKey ? 15 : 5;
        void player.seek(Math.max(0, player.currentTime - step));
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const step = e.shiftKey ? 15 : 5;
        void player.seek(Math.min(player.duration, player.currentTime + step));
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        void player.setVolume(Math.min(1, Math.round((player.volume + 0.05) * 100) / 100));
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        void player.setVolume(Math.max(0, Math.round((player.volume - 0.05) * 100) / 100));
        return;
      }

      if ((e.code === 'KeyM' || e.key === 'm' || e.key === 'M') && !cmd && !e.altKey) {
        e.preventDefault();
        void player.toggleMute();
        return;
      }

      if ((e.code === 'KeyL' || e.key === 'l' || e.key === 'L') && !cmd && !e.altKey && optionsRef.current.toggleLyrics) {
        e.preventDefault();
        optionsRef.current.toggleLyrics();
        return;
      }

      if ((e.code === 'KeyF' || e.key === 'f' || e.key === 'F') && !cmd && !e.altKey && optionsRef.current.toggleFullPlayer) {
        e.preventDefault();
        optionsRef.current.toggleFullPlayer();
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, []);
}
