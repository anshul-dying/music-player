import { useState } from 'react';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Flex,
  Separator,
  Stack,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
} from '@mp/dying';
import { Activity, ChevronDown, ChevronUp, Gauge, Moon, SlidersHorizontal } from 'lucide-react';
import { audioDriver } from '../../lib/engine';
import { usePlayerStore, type SleepTimerMode } from '../../stores/player';
import { EqualizerPanel } from './EqualizerPanel';
import { StatsForNerdsPanel } from './StatsForNerdsPanel';

export interface PlaybackOptionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0] as const;

const TIMER_PRESETS: { label: string; mode: SleepTimerMode }[] = [
  { label: '15m', mode: '15m' },
  { label: '30m', mode: '30m' },
  { label: '45m', mode: '45m' },
  { label: '60m', mode: '60m' },
  { label: 'End of Song', mode: 'end_of_track' },
  { label: 'Off', mode: 'off' },
];

function formatCountdown(totalSeconds: number | null): string {
  if (totalSeconds === null || totalSeconds <= 0) return '0:00';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${seconds < 10 ? '0' : ''}${seconds}s`;
}

export function PlaybackOptionsModal({ open, onOpenChange }: PlaybackOptionsModalProps) {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const playbackState = usePlayerStore((s) => s.playbackState);
  const playbackRate = usePlayerStore((s) => s.playbackRate);
  const setPlaybackRate = usePlayerStore((s) => s.setPlaybackRate);
  const sleepTimerMode = usePlayerStore((s) => s.sleepTimerMode);
  const sleepTimerRemaining = usePlayerStore((s) => s.sleepTimerRemaining);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const loudnessNormalization = usePlayerStore((s) => s.loudnessNormalization);
  const setLoudnessNormalization = usePlayerStore((s) => s.setLoudnessNormalization);

  const [showStats, setShowStats] = useState(false);

  const isTimerActive = sleepTimerMode !== 'off';
  const videoId = currentTrack?.videoId || currentTrack?.id || 'N/A';
  const trackTitle = currentTrack?.title || 'No active track';
  const trackArtist = currentTrack?.artist || 'Unknown artist';
  const stats = open ? audioDriver.getStreamDiagnostics() : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl select-none">
        <DialogHeader>
          <Flex align="center" gap="2">
            <SlidersHorizontal className="h-5 w-5 text-accent" />
            <Stack gap="0">
              <DialogTitle className="text-lg font-bold text-text-primary">Playback Options</DialogTitle>
              <DialogDescription className="text-xs text-text-secondary">
                Audio tempo, sleep timer, and technical diagnostics.
              </DialogDescription>
            </Stack>
          </Flex>
        </DialogHeader>

        <Tabs defaultValue="playback" variant="underline">
          <TabsList>
            <TabsTrigger value="playback">Playback</TabsTrigger>
            <TabsTrigger value="equalizer">Equalizer</TabsTrigger>
          </TabsList>

          <TabsContent value="playback">
            <Stack gap="4" className="py-2">
          <Stack gap="2">
            <Flex justify="between" align="center">
              <Flex align="center" gap="2">
                <Gauge className="h-4 w-4 text-text-secondary" />
                <Text size="sm" weight="semibold">Playback Speed</Text>
              </Flex>
              <Badge variant="glass" size="sm">{playbackRate.toFixed(2).replace(/\.00$/, '.0')}x</Badge>
            </Flex>
            <Flex gap="1" wrap="wrap">
              {SPEED_OPTIONS.map((rate) => (
                <Button
                  key={rate}
                  variant={playbackRate === rate ? 'primary' : 'secondary'}
                  size="sm"
                  className="rounded-full"
                  onClick={() => setPlaybackRate(rate)}
                >
                  {rate}x
                </Button>
              ))}
            </Flex>
          </Stack>

          <Separator />

          <Stack gap="2">
            <Flex justify="between" align="center">
              <Flex align="center" gap="2">
                <Moon className="h-4 w-4 text-text-secondary" />
                <Text size="sm" weight="semibold">Sleep Timer</Text>
              </Flex>
              {isTimerActive && (
                <Badge variant="accent" size="sm">
                  {sleepTimerMode === 'end_of_track' ? 'End of Song' : formatCountdown(sleepTimerRemaining)}
                </Badge>
              )}
            </Flex>
            <Flex gap="1" wrap="wrap">
              {TIMER_PRESETS.map((preset) => (
                <Button
                  key={preset.mode}
                  variant={sleepTimerMode === preset.mode ? 'primary' : 'secondary'}
                  size="sm"
                  className="rounded-full"
                  onClick={() => setSleepTimer(preset.mode)}
                >
                  {preset.label}
                </Button>
              ))}
            </Flex>
          </Stack>

          <Separator />

          <Flex justify="between" align="center" gap="3">
            <Stack gap="0">
              <Text size="sm" weight="semibold">Loudness Normalization</Text>
              <Text size="xs" color="secondary">Target -14 LUFS using track loudness</Text>
            </Stack>
            <Switch
              checked={loudnessNormalization}
              onCheckedChange={setLoudnessNormalization}
              aria-label="Enable ReplayGain loudness normalization"
            />
          </Flex>

          <Separator />

          <Stack gap="2">
            <Flex
              role="button"
              tabIndex={0}
              justify="between"
              align="center"
              onClick={() => setShowStats((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setShowStats((v) => !v);
                }
              }}
              className="cursor-pointer rounded-lg px-1 py-1.5 select-none hover:bg-surface/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <Flex align="center" gap="2">
                <Activity className="h-4 w-4 text-text-secondary" />
                <Text size="sm" weight="semibold">Stats for Nerds</Text>
              </Flex>
              <Flex align="center" gap="2">
                <Badge variant={playbackState === 'playing' ? 'success' : 'glass'} size="sm">
                  {playbackState.toUpperCase()}
                </Badge>
                {showStats ? (
                  <ChevronUp className="h-4 w-4 text-text-tertiary" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-text-tertiary" />
                )}
              </Flex>
            </Flex>
            {showStats && (
              <StatsForNerdsPanel
                videoId={videoId}
                trackTitle={trackTitle}
                trackArtist={trackArtist}
                stats={stats}
              />
            )}
          </Stack>
        </Stack>
          </TabsContent>

          <TabsContent value="equalizer">
            <EqualizerPanel />
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
