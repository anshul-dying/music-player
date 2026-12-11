import { create } from 'zustand';

/** The desktop app has no URL bar, so routes are plain state with back and forward stacks. */
export type Route =
  | { name: 'home' }
  | { name: 'explore' }
  | { name: 'library' }
  | { name: 'search'; query: string }
  | { name: 'album'; id: string }
  | { name: 'artist'; id: string }
  | { name: 'playlist'; id: string }
  | { name: 'cloud-playlist'; id: string }
  | { name: 'profile' }
  | { name: 'settings' }
  | { name: 'legal' }
  | { name: 'privacy' }
  | { name: 'login' }
  | { name: 'reset-password'; token: string; error?: string };

interface NavState {
  route: Route;
  backStack: Route[];
  forwardStack: Route[];
  navigate: (route: Route) => void;
  back: () => void;
  forward: () => void;
}

function sameRoute(a: Route, b: Route): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export const useNavStore = create<NavState>((set, get) => ({
  route: { name: 'home' },
  backStack: [],
  forwardStack: [],

  navigate: (route) => {
    const { route: current, backStack } = get();
    if (sameRoute(current, route)) return;
    set({ route, backStack: [...backStack, current], forwardStack: [] });
  },

  back: () => {
    const { route, backStack, forwardStack } = get();
    const previous = backStack.at(-1);
    if (!previous) return;
    set({ route: previous, backStack: backStack.slice(0, -1), forwardStack: [route, ...forwardStack] });
  },

  forward: () => {
    const { route, backStack, forwardStack } = get();
    const [nextRoute, ...rest] = forwardStack;
    if (!nextRoute) return;
    set({ route: nextRoute, backStack: [...backStack, route], forwardStack: rest });
  },
}));

/** Maps a YouTube Music browse id to the page that shows it. */
export function routeForBrowseId(browseId: string): Route | null {
  if (browseId.startsWith('UC')) return { name: 'artist', id: browseId };
  if (browseId.startsWith('MPREb_')) return { name: 'album', id: browseId };
  if (/^(VL|PL|RD|OLAK)/.test(browseId)) return { name: 'playlist', id: browseId };
  return null;
}
