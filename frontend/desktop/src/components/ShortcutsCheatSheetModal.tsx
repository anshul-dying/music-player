import {
  Badge,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Flex,
  Grid,
  Separator,
  Stack,
  Text,
} from '@mp/dying';
import { Keyboard } from 'lucide-react';

export interface ShortcutsCheatSheetModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ShortcutEntry {
  label: string;
  keys: string[];
}

interface ShortcutGroup {
  title: string;
  items: ShortcutEntry[];
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Navigation',
    items: [
      { label: 'Command Palette', keys: ['Cmd/Ctrl', 'K'] },
      { label: 'Focus Search', keys: ['/'] },
      { label: 'Navigate Back', keys: ['Cmd/Ctrl', '['] },
      { label: 'Navigate Forward', keys: ['Cmd/Ctrl', ']'] },
    ],
  },
  {
    title: 'Playback',
    items: [
      { label: 'Play / Pause', keys: ['Space', 'K'] },
      { label: 'Next Track', keys: ['Shift', 'N'] },
      { label: 'Next Track (Alt)', keys: ['Cmd/Ctrl', '→'] },
      { label: 'Previous Track', keys: ['Shift', 'P'] },
      { label: 'Previous Track (Alt)', keys: ['Cmd/Ctrl', '←'] },
    ],
  },
  {
    title: 'Seek',
    items: [
      { label: 'Seek Backward 5s', keys: ['←'] },
      { label: 'Seek Forward 5s', keys: ['→'] },
      { label: 'Seek Backward 15s', keys: ['Shift', '←'] },
      { label: 'Seek Forward 15s', keys: ['Shift', '→'] },
      { label: 'Seek Backward 10s', keys: ['J'] },
    ],
  },
  {
    title: 'Volume',
    items: [
      { label: 'Volume Up 5%', keys: ['↑'] },
      { label: 'Volume Down 5%', keys: ['↓'] },
      { label: 'Mute / Unmute', keys: ['M'] },
    ],
  },
  {
    title: 'Overlays',
    items: [
      { label: 'Toggle Now Playing', keys: ['F'] },
      { label: 'Toggle Lyrics', keys: ['L'] },
      { label: 'Keyboard Shortcuts', keys: ['?'] },
      { label: 'Close Modal / Overlay', keys: ['Esc'] },
    ],
  },
];

/** Modal displaying all global keyboard shortcuts grouped by category. */
export function ShortcutsCheatSheetModal({ open, onOpenChange }: ShortcutsCheatSheetModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl select-none max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <Flex align="center" gap="2">
            <Keyboard className="h-5 w-5 text-accent" />
            <Stack gap="0">
              <DialogTitle className="text-lg font-bold text-text-primary">
                Keyboard Shortcuts
              </DialogTitle>
              <DialogDescription className="text-xs text-text-secondary">
                Global controls for navigation, playback, seeking, volume, and overlays.
              </DialogDescription>
            </Stack>
          </Flex>
        </DialogHeader>

        <Grid cols={2} gap="4" className="py-2">
          {SHORTCUT_GROUPS.map((group) => (
            <Stack key={group.title} gap="2" className="rounded-xl border border-border-subtle bg-surface-hover/40 p-3">
              <Text size="xs" weight="semibold" className="uppercase tracking-wider text-text-secondary">
                {group.title}
              </Text>
              <Separator />
              <Stack gap="2">
                {group.items.map((item) => (
                  <Flex key={item.label} align="center" justify="between" gap="2">
                    <Text size="sm" className="text-text-primary">
                      {item.label}
                    </Text>
                    <Flex align="center" gap="1" className="shrink-0">
                      {item.keys.map((keycap) => (
                        <Badge key={keycap} variant="glass" size="xs" className="font-mono">
                          {keycap}
                        </Badge>
                      ))}
                    </Flex>
                  </Flex>
                ))}
              </Stack>
            </Stack>
          ))}
        </Grid>
      </DialogContent>
    </Dialog>
  );
}
