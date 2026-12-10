import { Box, BrandLogo, Sidebar, SidebarBrand, SidebarNav, SidebarNavItem } from '@mp/dying';
import { Compass, Home, ListMusic, Search } from 'lucide-react';
import { useNavStore } from '../stores/nav';

export interface AppSidebarProps {
  showQueue: boolean;
  onQueueToggle: () => void;
  onSearch: () => void;
}

export function AppSidebar({ showQueue, onQueueToggle, onSearch }: AppSidebarProps) {
  const route = useNavStore((s) => s.route);
  const navigate = useNavStore((s) => s.navigate);

  return (
    <Sidebar>
      <SidebarBrand
        logo={<BrandLogo variant="app-icon" size={28} />}
        title={<BrandLogo variant="wordmark" size="sm" />}
        subtitle="Desktop"
      />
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
            icon={<Search className="h-4 w-4" />}
            label="Search"
            active={route.name === 'search'}
            onClick={onSearch}
          />
          <SidebarNavItem
            icon={<ListMusic className="h-4 w-4" />}
            label="Queue"
            active={showQueue}
            onClick={onQueueToggle}
          />
        </SidebarNav>
      </Box>
    </Sidebar>
  );
}
