import {
  Badge,
  Box,
  Button,
  Flex,
  Select,
  Slider,
  Stack,
  Switch,
  Text,
} from '@mp/dying';
import { RotateCcw } from 'lucide-react';
import { EQ_PRESETS, usePlayerStore, type EqPresetName } from '../../stores/player';

const EQ_BAND_LABELS = ['32Hz', '64Hz', '125Hz', '250Hz', '500Hz', '1kHz', '2kHz', '4kHz', '8kHz', '16kHz'] as const;
const EQ_MIN_DB = -12;
const EQ_MAX_DB = 12;

const PRESET_NAMES: EqPresetName[] = [
  'Flat',
  'Bass Boost',
  'Vocal',
  'Late Night',
  'Electronic',
  'Custom',
];

function formatDb(val: number): string {
  const rounded = Math.round(val);
  return rounded > 0 ? `+${rounded}` : String(rounded);
}

export function EqualizerPanel() {
  const eqEnabled = usePlayerStore((s) => s.eqEnabled);
  const eqPreset = usePlayerStore((s) => s.eqPreset);
  const eqBands = usePlayerStore((s) => s.eqBands);
  const setEqEnabled = usePlayerStore((s) => s.setEqEnabled);
  const setEqPreset = usePlayerStore((s) => s.setEqPreset);
  const setEqBand = usePlayerStore((s) => s.setEqBand);
  const resetEq = usePlayerStore((s) => s.resetEq);

  return (
    <Stack gap="4" className="py-3">
      <Flex justify="between" align="center" className="gap-4 flex-wrap">
        <Flex align="center" gap="3">
          <Switch
            checked={eqEnabled}
            onCheckedChange={setEqEnabled}
            aria-label="Enable 10-band equalizer"
          />
          <Stack gap="0">
            <Text size="sm" weight="semibold" className="whitespace-nowrap">
              10-Band Parametric EQ
            </Text>
            <Text size="xs" color="secondary" className="whitespace-nowrap">
              {eqEnabled ? 'Active · 32Hz – 16kHz' : 'Bypassed'}
            </Text>
          </Stack>
        </Flex>

        <Flex align="center" gap="2" className="shrink-0">
          <Select
            value={eqPreset}
            onChange={(e) => setEqPreset(e.target.value as EqPresetName)}
            wrapperClassName="w-40"
            aria-label="Equalizer preset"
          >
            {PRESET_NAMES.map((name) => (
              <option key={name} value={name} disabled={name === 'Custom' && eqPreset !== 'Custom'}>
                {name}
              </option>
            ))}
          </Select>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            onClick={resetEq}
            disabled={eqPreset === 'Flat' && eqBands.every((v) => v === 0)}
          >
            Reset
          </Button>
        </Flex>
      </Flex>

      <Box className="rounded-2xl border border-border-subtle bg-surface-elevated p-4 sm:p-5">
        <Flex align="stretch" gap="3">
          <Flex
            direction="col"
            justify="between"
            className="hidden sm:flex py-7 pr-1 text-[10px] font-mono text-text-tertiary select-none shrink-0"
          >
            <Text size="xs" color="tertiary" className="font-mono">+12</Text>
            <Text size="xs" color="tertiary" className="font-mono">0 dB</Text>
            <Text size="xs" color="tertiary" className="font-mono">-12</Text>
          </Flex>

          <Flex justify="between" align="center" className="flex-1 gap-2">
            {EQ_BAND_LABELS.map((label, idx) => {
              const db = eqBands[idx] ?? EQ_PRESETS.Flat[idx];
              return (
                <Stack key={label} align="center" gap="2" className="flex-1 min-w-0">
                  <Badge
                    variant={db !== 0 && eqEnabled ? 'accent' : 'glass'}
                    size="xs"
                    className="font-mono text-[10px] tabular-nums min-w-[30px] justify-center"
                  >
                    {formatDb(db)}
                  </Badge>
                  <Box className="h-36 flex items-center justify-center py-1">
                    <Slider
                      orientation="vertical"
                      min={EQ_MIN_DB}
                      max={EQ_MAX_DB}
                      step={1}
                      size="sm"
                      value={[db]}
                      disabled={!eqEnabled}
                      onValueChange={(val) => setEqBand(idx, val[0] ?? 0)}
                      aria-label={`${label} gain in dB`}
                      className="h-32"
                    />
                  </Box>
                  <Text size="xs" color="tertiary" className="text-[10px] font-mono whitespace-nowrap">
                    {label}
                  </Text>
                </Stack>
              );
            })}
          </Flex>
        </Flex>
      </Box>
    </Stack>
  );
}
