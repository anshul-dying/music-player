import { BottomNav, BottomNavItem } from '@mp/dying';
import { Compass, Home, Library, Search } from 'lucide-react';
import { useNavStore } from '../stores/nav';

/** Responsive bottom navigation bar for narrow desktop window widths (`< md`). */
export function ShellBottomNav() {
  const route = useNavStore((s) => s.route);
  const navigate = useNavStore((s) => s.navigate);

  return (
    <BottomNav>
      <BottomNavItem
        icon={<Home className="h-5 w-5" />}
        label="Home"
        active={route.name === 'home'}
        onClick={() => navigate({ name: 'home' })}
      />
      <BottomNavItem
        icon={<Compass className="h-5 w-5" />}
        label="Explore"
        active={route.name === 'explore'}
        onClick={() => navigate({ name: 'explore' })}
      />
      <BottomNavItem
        icon={<Search className="h-5 w-5" />}
        label="Search"
        active={route.name === 'search'}
        onClick={() => navigate({ name: 'search', query: '' })}
      />
      <BottomNavItem
        icon={<Library className="h-5 w-5" />}
        label="Library"
        active={route.name === 'library'}
        onClick={() => navigate({ name: 'library' })}
      />
    </BottomNav>
  );
}
