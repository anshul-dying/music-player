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
import { Activity, ChevronDown, ChevronUp, Copy, Gauge, Moon, SlidersHorizontal } from 'lucide-react';
import { usePlayerStore, type SleepTimerMode } from '../../stores/player';
import { EqualizerPanel } from './EqualizerPanel';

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
  const [copied, setCopied] = useState(false);

  const isTimerActive = sleepTimerMode !== 'off';
  const videoId = currentTrack?.videoId || currentTrack?.id || 'N/A';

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
              <Stack gap="2" className="rounded-xl bg-surface/60 p-3 border border-border-subtle">
                <Flex justify="between" align="center">
                  <Text size="xs" color="secondary">Video ID</Text>
                  <Flex align="center" gap="1">
                    <Text size="xs" weight="medium">{videoId}</Text>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => {
                        void navigator.clipboard.writeText(videoId);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                    >
                      <Copy className="h-3 w-3" />
                      {copied ? 'Copied' : 'Copy'}
                    </Button>
                  </Flex>
                </Flex>
                <Flex justify="between">
                  <Text size="xs" color="secondary">State</Text>
                  <Text size="xs" weight="medium">{playbackState}</Text>
                </Flex>
                <Flex justify="between">
                  <Text size="xs" color="secondary">Audio Backend</Text>
                  <Text size="xs" weight="medium">libmpv (Native Desktop)</Text>
                </Flex>
                <Flex justify="between">
                  <Text size="xs" color="secondary">Client</Text>
                  <Text size="xs" weight="medium">VISIONOS</Text>
                </Flex>
              </Stack>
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
