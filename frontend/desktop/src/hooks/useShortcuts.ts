import { useEffect } from 'react';
import { useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/**
 * Mac shortcuts, matching Apple Music where one exists: Space plays or pauses,
 * Cmd+Right and Cmd+Left skip, Cmd+[ and Cmd+] go back and forward, Cmd+K searches.
 */
export function useShortcuts({ focusSearch }: { focusSearch: () => void }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const player = usePlayerStore.getState();
      const nav = useNavStore.getState();
      const cmd = e.metaKey || e.ctrlKey;

      if (cmd && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        focusSearch();
      } else if (cmd && e.key === 'ArrowRight') {
        e.preventDefault();
        player.next();
      } else if (cmd && e.key === 'ArrowLeft') {
        e.preventDefault();
        player.previous();
      } else if (cmd && e.key === '[') {
        e.preventDefault();
        nav.back();
      } else if (cmd && e.key === ']') {
        e.preventDefault();
        nav.forward();
      } else if (e.key === ' ' && !cmd && !isTyping(e.target)) {
        e.preventDefault();
        player.togglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusSearch]);
}
