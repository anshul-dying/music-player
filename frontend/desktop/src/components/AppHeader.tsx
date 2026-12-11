import { forwardRef, useState } from 'react';
import { Badge, Box, Flex, IconButton, Input, ThemeSwitcher, Tooltip } from '@mp/dying';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useNavStore } from '../stores/nav';
import { AccountMenu } from './auth/AccountMenu';

/** Back and forward buttons, centered search pill, theme switcher, and account menu. */
export const AppHeader = forwardRef<HTMLInputElement>(function AppHeader(_props, searchRef) {
  const { back, forward, navigate } = useNavStore.getState();
  const canGoBack = useNavStore((s) => s.backStack.length > 0);
  const canGoForward = useNavStore((s) => s.forwardStack.length > 0);
  const [query, setQuery] = useState('');

  const submit = () => {
    const q = query.trim();
    if (q) navigate({ name: 'search', query: q });
  };

  return (
    <Flex justify="between" align="center" gap="4" className="h-16 px-4 md:px-8 select-none">
      <Flex align="center" gap="1" className="shrink-0">
        <IconButton
          aria-label="Back"
          variant="ghost"
          size="sm"
          shape="circle"
          icon={<ChevronLeft className="h-4 w-4" />}
          disabled={!canGoBack}
          onClick={back}
        />
        <IconButton
          aria-label="Forward"
          variant="ghost"
          size="sm"
          shape="circle"
          icon={<ChevronRight className="h-4 w-4" />}
          disabled={!canGoForward}
          onClick={forward}
        />
      </Flex>

      <Box className="relative flex-1 max-w-2xl mx-auto">
        <Input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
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
                  onClick={() => setQuery('')}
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
      </Box>

      <Flex gap="2" align="center" className="shrink-0">
        <Tooltip content="Appearance (System / Light / Dark)">
          <ThemeSwitcher size="sm" />
        </Tooltip>
        <AccountMenu />
      </Flex>
    </Flex>
  );
});
