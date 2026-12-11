import { Box, Flex, GlassPanel, Stack, Text } from '@mp/dying';
import type { SearchSuggestion } from '@mp/player-core/native';
import { Disc3, Play, Search } from 'lucide-react';

export interface SearchSuggestionsDropdownProps {
  open: boolean;
  suggestions: SearchSuggestion[];
  activeIndex: number;
  onSelect: (item: SearchSuggestion) => void;
  onHoverIndex: (idx: number) => void;
}

export function SearchSuggestionsDropdown({
  open,
  suggestions,
  activeIndex,
  onSelect,
  onHoverIndex,
}: SearchSuggestionsDropdownProps) {
  if (!open || suggestions.length === 0) return null;

  return (
    <GlassPanel
      variant="elevated"
      className="absolute left-0 right-0 top-full mt-2 z-50 p-1.5 rounded-2xl shadow-2xl border border-border-subtle max-h-96 overflow-y-auto"
    >
      <Stack gap="0">
        {suggestions.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <Box
              key={`${item.text}-${item.videoId || item.route || idx}`}
              role="option"
              aria-selected={isActive}
              tabIndex={0}
              onMouseEnter={() => onHoverIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(item);
              }}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl cursor-pointer transition-colors ${
                isActive ? 'bg-surface-active text-text-primary' : 'hover:bg-surface-hover text-text-primary'
              }`}
            >
              {item.thumbnail ? (
                <img src={item.thumbnail} alt="" className="h-9 w-9 rounded-lg object-cover shrink-0" />
              ) : (
                <Flex align="center" justify="center" className="h-9 w-9 rounded-lg bg-surface-active shrink-0">
                  {item.videoId ? <Play size={14} /> : item.route ? <Disc3 size={14} /> : <Search size={14} />}
                </Flex>
              )}
              <Stack gap="0" className="min-w-0 flex-1">
                <Text size="sm" weight="medium" className="truncate">
                  {item.text}
                </Text>
                {item.subtitle && (
                  <Text size="xs" color="secondary" className="truncate">
                    {item.subtitle}
                  </Text>
                )}
              </Stack>
            </Box>
          );
        })}
      </Stack>
    </GlassPanel>
  );
}
