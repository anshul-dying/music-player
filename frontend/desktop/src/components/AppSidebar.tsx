import {
  Badge,
  Box,
  BrandLogo,
  IconButton,
  Sidebar,
  SidebarBrand,
  SidebarFooter,
  SidebarNav,
  SidebarNavItem,
} from '@mp/dying';
import { Compass, Heart, Home, Library, Plus, Settings, Youtube } from 'lucide-react';
import { useAuthStore } from '../stores/auth';
import { useLibraryStore } from '../stores/library';
import { useModalStore } from '../stores/modals';
import { useNavStore } from '../stores/nav';

export function AppSidebar() {
  const route = useNavStore((s) => s.route);
  const navigate = useNavStore((s) => s.navigate);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const playlists = useLibraryStore((s) => s.playlists);
  const { setCreatePlaylistOpen } = useModalStore.getState();

  return (
    <Sidebar>
      <Box
        role="button"
        tabIndex={0}
        onClick={() => navigate({ name: 'home' })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate({ name: 'home' });
          }
        }}
        className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus rounded-xl"
      >
        <SidebarBrand
          logo={<BrandLogo variant="app-icon" size={28} />}
          title={<BrandLogo variant="wordmark" size="sm" />}
          subtitle="Desktop"
        />
      </Box>

      <Box className="flex-1 overflow-y-auto">
        <SidebarNav title="Menu">
          <SidebarNavItem
            icon={<Home className="h-4 w-4" />}
            label="Home"
            active={route.name === 'home'}
            onClick={() => navigate({ name: 'home' })}
          />
          <SidebarNavItem
            icon={<Compass className="h-4 w-4" />}
            label="Explore"
            active={route.name === 'explore'}
            onClick={() => navigate({ name: 'explore' })}
          />
          <SidebarNavItem
            icon={<Library className="h-4 w-4" />}
            label="Library"
            active={route.name === 'library'}
            onClick={() => navigate({ name: 'library' })}
          />
        </SidebarNav>

        <SidebarNav
          title="Playlists"
          action={
            <IconButton
              aria-label="Create new playlist"
              variant="ghost"
              size="xs"
              icon={<Plus size={14} />}
              onClick={() => (isAuthenticated ? setCreatePlaylistOpen(true) : navigate({ name: 'login' }))}
            />
          }
        >
          <SidebarNavItem
            icon={<Heart className="h-4 w-4 text-emerald-400" />}
            label="Liked music"
            active={route.name === 'cloud-playlist' && route.id === 'liked'}
            onClick={() => navigate({ name: 'cloud-playlist', id: 'liked' })}
          />
          {playlists.map((pl) => (
            <SidebarNavItem
              key={pl.id}
              icon={pl.source === 'youtube' ? <Youtube className="h-4 w-4 text-red-500" /> : <Library className="h-4 w-4" />}
              label={pl.name}
              badge={
                pl.source === 'youtube' ? (
                  <Badge variant="glass" size="xs">
                    YT
                  </Badge>
                ) : undefined
              }
              active={route.name === 'cloud-playlist' && route.id === pl.id}
              onClick={() => navigate({ name: 'cloud-playlist', id: pl.id })}
            />
          ))}
        </SidebarNav>
      </Box>

      <SidebarFooter className="pb-6">
        <SidebarNavItem
          icon={<Settings className="h-4 w-4" />}
          label="Settings"
          active={route.name === 'settings'}
          onClick={() => navigate({ name: 'settings' })}
        />
      </SidebarFooter>
    </Sidebar>
  );
}
