import { forwardRef, useState } from 'react';
import { Flex, IconButton, SearchInput, Box } from '@mp/dying';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavStore } from '../stores/nav';
import { AccountMenu } from './auth/AccountMenu';

/** Back and forward buttons plus the search box. Cmd+K focuses the box (see useShortcuts). */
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
    <Flex align="center" gap="3" className="px-6 py-3">
      <IconButton
        aria-label="Back"
        variant="ghost"
        size="sm"
        icon={<ChevronLeft className="h-4 w-4" />}
        disabled={!canGoBack}
        onClick={back}
      />
      <IconButton
        aria-label="Forward"
        variant="ghost"
        size="sm"
        icon={<ChevronRight className="h-4 w-4" />}
        disabled={!canGoForward}
        onClick={forward}
      />
      <SearchInput
        ref={searchRef}
        value={query}
        onChange={setQuery}
        onClear={() => setQuery('')}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
        }}
        placeholder="Search songs, albums, artists"
        aria-label="Search"
        shortcutBadge="⌘K"
        containerClassName="max-w-xl flex-1"
      />
      <Box className="ml-auto">
        <AccountMenu />
      </Box>
    </Flex>
  );
});
