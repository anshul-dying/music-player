import { useEffect, useState } from 'react';
import {
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandPalette,
  useTheme,
  type ResolvedTheme,
} from '@mp/dying';
import {
  Compass,
  EyeOff,
  Home,
  Keyboard,
  Library,
  Mic2,
  Palette,
  Pause,
  Play,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  User,
} from 'lucide-react';
import { useModalStore } from '../stores/modals';
import { useNavStore, type Route } from '../stores/nav';
import { usePlayerStore } from '../stores/player';

export interface ShellCommandPaletteProps {
  onOpenPlaybackOptions?: () => void;
  onOpenShortcuts?: () => void;
}

const THEME_CYCLE: ResolvedTheme[] = ['dark', 'oled', 'light'];

/** Global Cmd/Ctrl+K command palette matching Web's navigation, playback, and appearance actions. */
export function ShellCommandPalette({ onOpenPlaybackOptions, onOpenShortcuts }: ShellCommandPaletteProps) {
  const [open, setOpen] = useState(false);

  const navigate = useNavStore((s) => s.navigate);
  const playbackState = usePlayerStore((s) => s.playbackState);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const toggleNowPlayingLyrics = () => {
    const modals = useModalStore.getState();
    if (modals.nowPlayingOpen && modals.nowPlayingTab === 'lyrics') {
      modals.closeNowPlaying();
    } else {
      modals.openNowPlaying('lyrics');
    }
  };

  const {
    resolvedTheme,
    setTheme,
    dynamicAccentEnabled,
    setDynamicAccentEnabled,
    reduceTransparency,
    setReduceTransparency,
  } = useTheme();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  const go = (route: Route) => {
    setOpen(false);
    navigate(route);
  };

  const isPlaying = playbackState === 'playing';
  const nextTheme = THEME_CYCLE[(THEME_CYCLE.indexOf(resolvedTheme) + 1) % THEME_CYCLE.length];

  return (
    <CommandPalette open={open} onOpenChange={setOpen} label="App command palette">
      <CommandInput placeholder="Type a command or jump to..." />
      <CommandList>
        <CommandGroup heading="Navigation">
          <CommandItem icon={<Home className="h-4 w-4" />} keywords={['home', 'discover']} onSelect={() => go({ name: 'home' })}>
            Home
          </CommandItem>
          <CommandItem icon={<Compass className="h-4 w-4" />} keywords={['explore', 'charts', 'moods']} onSelect={() => go({ name: 'explore' })}>
            Explore
          </CommandItem>
          <CommandItem icon={<Search className="h-4 w-4" />} keywords={['search', 'find']} onSelect={() => go({ name: 'search', query: '' })}>
            Search
          </CommandItem>
          <CommandItem icon={<Library className="h-4 w-4" />} keywords={['library', 'playlists', 'liked']} onSelect={() => go({ name: 'library' })}>
            Library
          </CommandItem>
          <CommandItem icon={<User className="h-4 w-4" />} keywords={['profile', 'stats', 'analytics', 'heatmap', 'history']} onSelect={() => go({ name: 'profile' })}>
            Profile &amp; Stats
          </CommandItem>
          <CommandItem icon={<Settings className="h-4 w-4" />} keywords={['settings', 'preferences', 'audio', 'account']} onSelect={() => go({ name: 'settings' })}>
            Settings
          </CommandItem>
        </CommandGroup>

        <CommandGroup heading="Playback">
          <CommandItem
            icon={isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            shortcut="Space"
            keywords={['play', 'pause', 'toggle']}
            onSelect={() => {
              setOpen(false);
              togglePlay();
            }}
          >
            {isPlaying ? 'Pause' : 'Play'}
          </CommandItem>
          <CommandItem
            icon={<SkipForward className="h-4 w-4" />}
            shortcut="Shift+N"
            keywords={['next', 'skip']}
            onSelect={() => {
              setOpen(false);
              next();
            }}
          >
            Next Track
          </CommandItem>
          <CommandItem
            icon={<SkipBack className="h-4 w-4" />}
            shortcut="Shift+P"
            keywords={['previous', 'back']}
            onSelect={() => {
              setOpen(false);
              previous();
            }}
          >
            Previous Track
          </CommandItem>
          <CommandItem
            icon={<Mic2 className="h-4 w-4" />}
            shortcut="L"
            keywords={['lyrics', 'sing']}
            onSelect={() => {
              setOpen(false);
              toggleNowPlayingLyrics();
            }}
          >
            Toggle Lyrics
          </CommandItem>
          {onOpenPlaybackOptions && (
            <CommandItem
              icon={<SlidersHorizontal className="h-4 w-4" />}
              keywords={['equalizer', 'eq', 'sleep', 'speed', 'options']}
              onSelect={() => {
                setOpen(false);
                onOpenPlaybackOptions();
              }}
            >
              Playback Options &amp; Equalizer
            </CommandItem>
          )}
        </CommandGroup>

        <CommandGroup heading="Appearance">
          <CommandItem
            icon={<Palette className="h-4 w-4" />}
            keywords={['theme', 'dark', 'oled', 'light']}
            onSelect={() => {
              setOpen(false);
              setTheme(nextTheme);
            }}
          >
            Switch Theme to {nextTheme.toUpperCase()}
          </CommandItem>
          <CommandItem
            icon={<Sparkles className="h-4 w-4" />}
            keywords={['accent', 'color', 'dynamic', 'album']}
            onSelect={() => {
              setOpen(false);
              setDynamicAccentEnabled(!dynamicAccentEnabled);
            }}
          >
            {dynamicAccentEnabled ? 'Disable' : 'Enable'} Dynamic Album Accent
          </CommandItem>
          <CommandItem
            icon={<EyeOff className="h-4 w-4" />}
            keywords={['transparency', 'glass', 'blur', 'accessibility']}
            onSelect={() => {
              setOpen(false);
              setReduceTransparency(!reduceTransparency);
            }}
          >
            {reduceTransparency ? 'Enable' : 'Reduce'} Transparency
          </CommandItem>
        </CommandGroup>

        {onOpenShortcuts && (
          <CommandGroup heading="Help">
            <CommandItem
              icon={<Keyboard className="h-4 w-4" />}
              shortcut="?"
              keywords={['shortcuts', 'keyboard', 'hotkeys', 'help', 'keys']}
              onSelect={() => {
                setOpen(false);
                onOpenShortcuts();
              }}
            >
              Keyboard Shortcuts
            </CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </CommandPalette>
  );
}
