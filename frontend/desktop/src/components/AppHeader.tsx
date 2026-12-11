import { forwardRef, useEffect, useRef, useState } from 'react';
import { Badge, Box, Flex, IconButton, Input, ThemeSwitcher, Tooltip } from '@mp/dying';
import type { SearchSuggestion } from '@mp/player-core/native';
import { Cast, Github, Search, X } from 'lucide-react';
import { openUrl } from '@tauri-apps/plugin-opener';
import { engine } from '../lib/engine';
import { routeForBrowseId, useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';
import { AccountMenu } from './auth/AccountMenu';
import { SearchSuggestionsDropdown } from './SearchSuggestionsDropdown';

/** Centered live-search pill, cast/github/theme actions, and account menu. */
export const AppHeader = forwardRef<HTMLInputElement>(function AppHeader(_props, searchRef) {
  const { navigate } = useNavStore.getState();
  const playWithRadio = usePlayerStore((s) => s.playWithRadio);

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setSuggestions([]);
      setActiveIndex(-1);
      return;
    }
    const seq = ++reqSeqRef.current;
    const timer = setTimeout(() => {
      engine
        .getSearchSuggestions(q)
        .then((res) => {
          if (reqSeqRef.current === seq) {
            setSuggestions(res.slice(0, 7));
            setActiveIndex(-1);
          }
        })
        .catch(() => {
          if (reqSeqRef.current === seq) setSuggestions([]);
        });
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const submit = () => {
    const q = query.trim();
    if (q) {
      setIsOpen(false);
      navigate({ name: 'search', query: q });
    }
  };

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    setIsOpen(false);
    setActiveIndex(-1);
    if (item.videoId) {
      void playWithRadio({
        id: item.videoId,
        videoId: item.videoId,
        title: item.text,
        artist: item.subtitle?.replace(/^Song\s*·\s*/i, '') || 'YouTube Music',
        duration: 0,
        thumbnail: item.thumbnail || '',
      });
      return;
    }
    if (item.route) {
      const id = item.route.split('/').pop() || '';
      const r = routeForBrowseId(id);
      if (r) {
        navigate(r);
        return;
      }
    }
    setQuery(item.query);
    navigate({ name: 'search', query: item.query });
  };

  return (
    <Flex justify="between" align="center" gap="4" className="h-16 px-4 md:px-8 select-none">
      <Box className="relative flex-1 max-w-2xl mx-auto">
        <Input
          ref={searchRef}
          value={query}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setTimeout(() => setIsOpen(false), 120)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && suggestions.length > 0) {
              e.preventDefault();
              setIsOpen(true);
              setActiveIndex((prev) => (prev + 1) % suggestions.length);
            } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
              e.preventDefault();
              setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
            } else if (e.key === 'Escape') {
              setIsOpen(false);
              setActiveIndex(-1);
            } else if (e.key === 'Enter') {
              if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
                e.preventDefault();
                handleSelectSuggestion(suggestions[activeIndex]);
              } else {
                submit();
              }
            }
          }}
          placeholder="Search songs, albums, artists, podcasts"
          aria-label="Search"
          leftIcon={<Search className="h-4 w-4 text-text-tertiary" />}
          rightIcon={
            query ? (
              <Flex gap="1" align="center">
                <IconButton
                  aria-label="Submit search"
                  variant="ghost"
                  size="xs"
                  shape="circle"
                  icon={<Search size={14} />}
                  onClick={submit}
                />
                <IconButton
                  aria-label="Clear search"
                  variant="ghost"
                  size="xs"
                  shape="circle"
                  icon={<X size={14} />}
                  onClick={() => {
                    setQuery('');
                    setSuggestions([]);
                  }}
                />
              </Flex>
            ) : (
              <Badge variant="glass" size="sm" className="pointer-coarse:hidden">
                ⌘K
              </Badge>
            )
          }
          className="rounded-full bg-surface/80 border-border-subtle focus:bg-surface text-sm"
        />
        <SearchSuggestionsDropdown
          open={isOpen && Boolean(query.trim())}
          suggestions={suggestions}
          activeIndex={activeIndex}
          onSelect={handleSelectSuggestion}
          onHoverIndex={setActiveIndex}
        />
      </Box>

      <Flex gap="2" align="center" className="shrink-0">
        <Tooltip content="Cast / AirPlay">
          <IconButton
            aria-label="Cast audio"
            variant="ghost"
            size="md"
            shape="circle"
            icon={<Cast size={18} />}
            onClick={() => alert('AirPlay / Cast device selector')}
          />
        </Tooltip>

        <Tooltip content="GitHub">
          <IconButton
            aria-label="GitHub repository"
            variant="ghost"
            size="md"
            shape="circle"
            icon={<Github size={18} />}
            onClick={() => void openUrl('https://github.com/anshul-dying/music-player')}
          />
        </Tooltip>

        <Tooltip content="Appearance (System / Light / Dark)">
          <ThemeSwitcher size="sm" />
        </Tooltip>
        <AccountMenu />
      </Flex>
    </Flex>
  );
});
