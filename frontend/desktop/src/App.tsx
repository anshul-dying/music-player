import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell, useToast } from '@mp/dying';
import { getCurrent, onOpenUrl } from '@tauri-apps/plugin-deep-link';
import { AppHeader } from './components/AppHeader';
import { AppSidebar } from './components/AppSidebar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PlayerDock } from './components/PlayerDock';
import { ShellBottomNav } from './components/ShellBottomNav';
import { ShellCommandPalette } from './components/ShellCommandPalette';
import { ShellDynamicAccentSync } from './components/ShellDynamicAccentSync';
import { ShortcutsCheatSheetModal } from './components/ShortcutsCheatSheetModal';
import { SpotifyImportModal } from './components/SpotifyImportModal';
import { AddToPlaylistModal } from './components/library/AddToPlaylistModal';
import { CreatePlaylistDialog } from './components/library/CreatePlaylistDialog';
import { NowPlayingOverlay } from './components/playback/NowPlayingOverlay';
import { PlaybackOptionsModal } from './components/playback/PlaybackOptionsModal';
import { useShortcuts } from './hooks/useShortcuts';
import { useAuthStore } from './stores/auth';
import { useLibraryStore } from './stores/library';
import { useModalStore } from './stores/modals';
import { useNavStore } from './stores/nav';
import { usePlayerStore } from './stores/player';
import { CloudPlaylistView } from './views/CloudPlaylistView';
import { AlbumView, ArtistView, PlaylistView } from './views/CollectionViews';
import { FeedView } from './views/FeedView';
import { LegalView, PrivacyView } from './views/LegalViews';
import { LibraryView } from './views/LibraryView';
import { LoginView } from './views/LoginView';
import { ProfileView } from './views/ProfileView';
import { SearchView } from './views/SearchView';
import { SettingsView } from './views/SettingsView';

function RouteView() {
  const route = useNavStore((s) => s.route);
  switch (route.name) {
    case 'home':
    case 'explore':
      return <FeedView key={route.name} feed={route.name} />;
    case 'library':
      return <LibraryView />;
    case 'search':
      return <SearchView query={route.query} />;
    case 'album':
      return <AlbumView id={route.id} />;
    case 'artist':
      return <ArtistView id={route.id} />;
    case 'playlist':
      return <PlaylistView id={route.id} />;
    case 'cloud-playlist':
      return <CloudPlaylistView id={route.id} />;
    case 'profile':
      return <ProfileView />;
    case 'settings':
      return <SettingsView />;
    case 'legal':
      return <LegalView />;
    case 'privacy':
      return <PrivacyView />;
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
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const {
    createPlaylistOpen,
    addToPlaylistTrack,
    spotifyImportOpen,
    playbackOptionsOpen,
    nowPlayingOpen,
    nowPlayingTab,
    openNowPlaying,
    closeNowPlaying,
    setCreatePlaylistOpen,
    setAddToPlaylistTrack,
    setSpotifyImportOpen,
    setPlaybackOptionsOpen,
  } = useModalStore();

  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const focusSearch = useCallback(() => {
    searchRef.current?.focus();
    searchRef.current?.select();
  }, []);
  const toggleLyrics = useCallback(() => {
    if (nowPlayingOpen && nowPlayingTab === 'lyrics') {
      closeNowPlaying();
    } else {
      openNowPlaying('lyrics');
    }
  }, [nowPlayingOpen, nowPlayingTab, openNowPlaying, closeNowPlaying]);
  const toggleFullPlayer = useCallback(() => {
    if (nowPlayingOpen) closeNowPlaying();
    else openNowPlaying();
  }, [nowPlayingOpen, openNowPlaying, closeNowPlaying]);
  const toggleShortcuts = useCallback(() => {
    setShortcutsOpen((prev) => !prev);
  }, []);
  const closeModals = useCallback(() => {
    if (shortcutsOpen) setShortcutsOpen(false);
    else if (addToPlaylistTrack) setAddToPlaylistTrack(null);
    else if (createPlaylistOpen) setCreatePlaylistOpen(false);
    else if (spotifyImportOpen) setSpotifyImportOpen(false);
    else if (playbackOptionsOpen) setPlaybackOptionsOpen(false);
    else if (nowPlayingOpen) closeNowPlaying();
  }, [
    shortcutsOpen,
    addToPlaylistTrack,
    createPlaylistOpen,
    spotifyImportOpen,
    playbackOptionsOpen,
    nowPlayingOpen,
    setAddToPlaylistTrack,
    setCreatePlaylistOpen,
    setSpotifyImportOpen,
    setPlaybackOptionsOpen,
    closeNowPlaying,
  ]);

  useShortcuts({ focusSearch, toggleLyrics, toggleFullPlayer, toggleShortcuts, closeModals });
  usePlayerErrorToast();

  useEffect(() => {
    const auth = useAuthStore.getState();
    void auth.initializeSession();

    void getCurrent().then((urls) => {
      if (!urls) return;
      for (const url of urls) void auth.handleDeepLinkCallback(url);
    });

    let unlisten: (() => void) | undefined;
    void onOpenUrl((urls) => {
      for (const url of urls) void auth.handleDeepLinkCallback(url);
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    void useLibraryStore.getState().loadLibrary();
  }, [isAuthenticated]);

  if (routeName === 'login' || routeName === 'reset-password') {
    return <LoginView />;
  }

  return (
    <>
      <ShellDynamicAccentSync />
      <AppShell
        sidebar={<AppSidebar />}
        header={<AppHeader ref={searchRef} />}
        bottomNav={<ShellBottomNav />}
        playerDock={<PlayerDock showQueue={false} onQueueToggle={() => {}} />}
        playerDockVariant={nowPlayingOpen ? 'docked' : 'floating'}
        overlay={nowPlayingOpen ? <NowPlayingOverlay /> : null}
      >
        <ErrorBoundary onGoHome={() => useNavStore.getState().navigate({ name: 'home' })}>
          <RouteView />
        </ErrorBoundary>
      </AppShell>
      <ShellCommandPalette
        onOpenPlaybackOptions={() => setPlaybackOptionsOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />
      <ShortcutsCheatSheetModal open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <PlaybackOptionsModal open={playbackOptionsOpen} onOpenChange={setPlaybackOptionsOpen} />
      <CreatePlaylistDialog open={createPlaylistOpen} onOpenChange={setCreatePlaylistOpen} />
      <AddToPlaylistModal
        track={addToPlaylistTrack}
        onClose={() => setAddToPlaylistTrack(null)}
        onOpenCreate={() => setCreatePlaylistOpen(true)}
      />
      <SpotifyImportModal open={spotifyImportOpen} onOpenChange={setSpotifyImportOpen} />
    </>
  );
}
