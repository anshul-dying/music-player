import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell, useToast } from '@mp/dying';
import { AppHeader } from './components/AppHeader';
import { AppSidebar } from './components/AppSidebar';
import { PlayerDock } from './components/PlayerDock';
import { QueuePanel } from './components/QueuePanel';
import { useShortcuts } from './hooks/useShortcuts';
import { useNavStore } from './stores/nav';
import { usePlayerStore } from './stores/player';
import { AlbumView, ArtistView, PlaylistView } from './views/CollectionViews';
import { FeedView } from './views/FeedView';
import { LoginView } from './views/LoginView';
import { SearchView } from './views/SearchView';
import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link';
import { useAuthStore } from './stores/auth';

function RouteView() {
  const route = useNavStore((s) => s.route);
  switch (route.name) {
    case 'home':
    case 'explore':
      return <FeedView key={route.name} feed={route.name} />;
    case 'search':
      return <SearchView query={route.query} />;
    case 'album':
      return <AlbumView id={route.id} />;
    case 'artist':
      return <ArtistView id={route.id} />;
    case 'playlist':
      return <PlaylistView id={route.id} />;
    case 'login':
    case 'reset-password':
      return null;
  }
}

function usePlayerErrorToast() {
  const { toast } = useToast();
  const error = usePlayerStore((s) => s.error);
  useEffect(() => {
    if (!error) return;
    toast({ title: "Couldn't play this song", description: error, variant: 'error' });
    usePlayerStore.getState().clearError();
  }, [error, toast]);
}

export default function App() {
  const routeName = useNavStore((s) => s.route.name);
  const searchRef = useRef<HTMLInputElement>(null);
  const [showQueue, setShowQueue] = useState(false);
  const toggleQueue = useCallback(() => setShowQueue((open) => !open), []);
  const focusSearch = useCallback(() => {
    searchRef.current?.focus();
    searchRef.current?.select();
  }, []);

  useShortcuts({ focusSearch });
  usePlayerErrorToast();

  useEffect(() => {
    const auth = useAuthStore.getState();
    void auth.initializeSession();

    void getCurrent().then((urls) => {
      if (!urls) return;
      for (const url of urls) {
        void auth.handleDeepLinkCallback(url);
      }
    });

    let unlisten: (() => void) | undefined;
    void onOpenUrl((urls) => {
      for (const url of urls) {
        void auth.handleDeepLinkCallback(url);
      }
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, []);

  if (routeName === 'login' || routeName === 'reset-password') {
    return <LoginView />;
  }

  return (
    <>
      <AppShell
        sidebar={<AppSidebar showQueue={showQueue} onQueueToggle={toggleQueue} onSearch={focusSearch} />}
        header={<AppHeader ref={searchRef} />}
        playerDock={<PlayerDock showQueue={showQueue} onQueueToggle={toggleQueue} />}
        playerDockVariant="docked"
      >
        <RouteView />
      </AppShell>
      {showQueue && <QueuePanel onClose={() => setShowQueue(false)} />}
    </>
  );
}
