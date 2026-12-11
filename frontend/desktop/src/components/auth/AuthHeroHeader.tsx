import { Badge, BrandLogo, Flex, Heading, Stack, Text } from '@mp/dying';
import { Sparkles } from 'lucide-react';

export interface AuthHeroHeaderProps {
  mode: 'login' | 'register' | 'forgot' | 'reset';
}

const SUBTITLES: Record<AuthHeroHeaderProps['mode'], string> = {
  login: 'Sign in to sync your playlists and radio mixes.',
  register: 'Create an account to save equalizer presets & favorites.',
  forgot: 'Enter your account email and we will send you a password reset link.',
  reset: 'Choose a new password for your GaneGan account.',
};

export function AuthHeroHeader({ mode }: AuthHeroHeaderProps) {
  return (
    <Stack gap="2" align="center" className="text-center pb-3">
      <Flex align="center" gap="2" justify="center">
        <BrandLogo variant="app-icon" size={36} />
        <Heading level={2} className="text-2xl font-extrabold tracking-tight">
          <BrandLogo variant="wordmark" size="lg" />
        </Heading>
      </Flex>

      <Badge variant="glass" size="sm">
        <Flex align="center" gap="1">
          <Sparkles size={11} className="shrink-0 text-brand-primary" />
          <span>Ad-Free InnerTube Streaming</span>
        </Flex>
      </Badge>

      <Text size="xs" color="secondary" className="mt-0.5">
        {SUBTITLES[mode]}
      </Text>
    </Stack>
  );
}
