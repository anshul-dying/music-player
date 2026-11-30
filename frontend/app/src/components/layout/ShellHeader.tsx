'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Flex,
  Box,
  Button,
  IconButton,
  Input,
  Badge,
  Avatar,
  Tooltip,
  ThemeSwitcher,
} from '@mp/dying';
import { Search, Cast, LogIn, X, Github } from 'lucide-react';
import { type UserProfile } from '../../stores/authStore';
import { useYouTubeAuthStore } from '../../stores/youtubeAuthStore';
import { usePlayerStore } from '../../stores/playerStore';
import type { SearchSuggestion } from '@mp/player-core';
import { SearchSuggestionsDropdown } from './SearchSuggestionsDropdown';

export interface ShellHeaderProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onClearSearch: () => void;
  onSubmitSearch?: () => void;
  hasMounted: boolean;
  isAuthenticated: boolean;
  user: UserProfile | null;
  onOpenAccountModal: () => void;
}

export function ShellHeader({
  searchQuery,
  onSearchChange,
  onClearSearch,
  onSubmitSearch,
  hasMounted,
  isAuthenticated,
  user,
  onOpenAccountModal,
}: ShellHeaderProps) {
  const router = useRouter();
  const ytAccount = useYouTubeAuthStore((s) => s.youtubeAccount);
  const getSearchSuggestions = usePlayerStore((s) => s.getSearchSuggestions);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const avatarSrc = user?.image || (user as any)?.avatarUrl || (ytAccount as any)?.avatarUrl || ytAccount?.avatar || undefined;
  const displayName = user?.name || ytAccount?.name || 'User';

  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSuggestions([]);
      setActiveIndex(-1);
      return;
    }
    const seq = ++reqSeqRef.current;
    const timer = setTimeout(() => {
      getSearchSuggestions(q)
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
  }, [searchQuery, getSearchSuggestions]);

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    setIsOpen(false);
    setActiveIndex(-1);
    if (item.videoId) {
      void playTrack({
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
      router.push(item.route);
      return;
    }
    onSearchChange(item.query);
    router.push(`/search?q=${encodeURIComponent(item.query)}&mode=full`);
  };

  return (
    <Flex justify="between" align="center" className="h-16 px-4 md:px-8 gap-4 select-none">
      {/* Centered Large Search Pill */}
      <Box className="relative flex-1 max-w-2xl mx-auto">
        <Input
          value={searchQuery}
          onFocus={() => setIsOpen(true)}
          onBlur={() => setTimeout(() => setIsOpen(false), 120)}
          onChange={(e) => {
            onSearchChange(e.target.value);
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
              } else if (onSubmitSearch) {
                setIsOpen(false);
                onSubmitSearch();
              }
            }
          }}
          placeholder="Search songs, albums, artists, podcasts"
          leftIcon={<Search className="h-4 w-4 text-text-tertiary" />}
          rightIcon={
            searchQuery ? (
              <Flex gap="1" align="center">
                {onSubmitSearch && (
                  <IconButton
                    aria-label="Submit search"
                    variant="ghost"
                    size="xs"
                    shape="circle"
                    icon={<Search size={14} />}
                    onClick={onSubmitSearch}
                  />
                )}
                <IconButton
                  aria-label="Clear search"
                  variant="ghost"
                  size="xs"
                  shape="circle"
                  icon={<X size={14} />}
                  onClick={onClearSearch}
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
          open={isOpen && Boolean(searchQuery.trim())}
          suggestions={suggestions}
          activeIndex={activeIndex}
          onSelect={handleSelectSuggestion}
          onHoverIndex={setActiveIndex}
        />
      </Box>

      {/* Right Action Icons: Cast, GitHub, Theme, User Avatar */}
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
            onClick={() =>
              window.open(
                'https://github.com/anshul-dying/music-player',
                '_blank',
                'noopener,noreferrer'
              )
            }
          />
        </Tooltip>

        <Tooltip content="Appearance (System / Light / Dark)">
          <ThemeSwitcher size="sm" />
        </Tooltip>

        {hasMounted && (isAuthenticated || ytAccount?.name) ? (
          <Tooltip content={isAuthenticated ? `Profile: ${displayName}` : `Account: ${displayName}`}>
            <Avatar
              src={avatarSrc}
              fallback={(displayName || 'U')[0].toUpperCase()}
              size="sm"
              aria-label={isAuthenticated ? `Profile: ${displayName}` : `User Account: ${displayName}`}
              onClick={isAuthenticated ? () => router.push('/profile') : onOpenAccountModal}
              className="cursor-pointer select-none"
            />
          </Tooltip>
        ) : (
          <Button
            variant="primary"
            size="sm"
            leftIcon={<LogIn size={14} />}
            onClick={() => router.push('/login')}
          >
            Sign In
          </Button>
        )}
      </Flex>
    </Flex>
  );
}
