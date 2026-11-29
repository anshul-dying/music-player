'use client';

import React from 'react';
import { Badge, Box, Stack, Text } from '@mp/dying';
import type { SearchSuggestion } from '@mp/player-core';
import { ArrowUpRight, Disc3, Search } from 'lucide-react';

export interface SearchSuggestionsDropdownProps {
  open: boolean;
  suggestions: SearchSuggestion[];
  activeIndex: number;
  onSelect: (suggestion: SearchSuggestion) => void;
  onHoverIndex: (index: number) => void;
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
    <Box
      role="listbox"
      aria-label="Search suggestions"
      className="absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl border border-border-subtle bg-surface p-1.5 shadow-2xl"
    >
      <Stack gap="0">
        {suggestions.map((item, idx) => {
          const isActive = idx === activeIndex;
          return (
            <Box
              key={`${item.type}-${item.text}-${idx}`}
              role="option"
              aria-selected={isActive}
              onMouseEnter={() => onHoverIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(item);
              }}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-none ${
                isActive ? 'bg-surface-active text-text-primary' : 'text-text-secondary hover:bg-surface-hover'
              }`}
            >
              {item.thumbnail ? (
                <img
                  src={item.thumbnail}
                  alt=""
                  className="h-8 w-8 shrink-0 rounded-lg object-cover bg-surface-active"
                />
              ) : (
                <Box className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-active text-text-tertiary">
                  {item.type === 'entity' ? <Disc3 className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                </Box>
              )}

              <Stack gap="0" className="min-w-0 flex-1">
                <Text size="sm" weight="medium" className="truncate text-text-primary">
                  {item.text}
                </Text>
                {item.subtitle && (
                  <Text size="xs" color="tertiary" className="truncate">
                    {item.subtitle}
                  </Text>
                )}
              </Stack>

              {item.type === 'entity' ? (
                <Badge variant="glass" size="xs">
                  Jump
                </Badge>
              ) : (
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-text-tertiary" />
              )}
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}
