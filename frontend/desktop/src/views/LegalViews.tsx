import { Button, Card, CardContent, Container, Flex, PageHeader, Separator, Stack, Text } from '@mp/dying';
import { useNavStore } from '../stores/nav';

export function LegalView() {
  const navigate = useNavStore((s) => s.navigate);

  return (
    <Container size="md" className="py-8 px-4 sm:px-6 pb-28">
      <PageHeader title="Legal & Disclaimers" kicker="Compliance" />

      <Card variant="default" className="mt-6 border-border-subtle bg-surface">
        <CardContent className="p-6">
          <Stack gap="5">
            <Stack gap="1">
              <Text size="base" weight="semibold">Non-Affiliation Disclaimer</Text>
              <Text size="sm" color="secondary">
                GaneGan is an independent, clean-room music client. It is not affiliated with, endorsed by, or sponsored by YouTube, Google LLC, or Spotify AB. All trademarks, service marks, and catalog metadata belong to their respective owners.
              </Text>
            </Stack>

            <Separator />

            <Stack gap="1">
              <Text size="base" weight="semibold">Zero Audio Hosting &amp; Client-Side Streaming</Text>
              <Text size="sm" color="secondary">
                GaneGan does not host, store, cache, or redistribute copyrighted audio or video files on its servers. Metadata and media streams are resolved directly between the user&apos;s client and upstream providers. Users are responsible for complying with local copyright laws and upstream terms of service.
              </Text>
            </Stack>

            <Separator />

            <Stack gap="1">
              <Text size="base" weight="semibold">DMCA &amp; Takedown Posture</Text>
              <Text size="sm" color="secondary">
                Because GaneGan indexes public upstream identifiers without hosting media files, copyright removal requests should be directed to the upstream media host. For application-level inquiries or abuse reports regarding this instance, please contact the repository maintainer via GitHub.
              </Text>
            </Stack>

            <Separator />

            <Flex align="center" gap="1">
              <Text size="xs" color="tertiary">See also our</Text>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-brand-primary underline h-auto p-0"
                onClick={() => navigate({ name: 'privacy' })}
              >
                Privacy Policy
              </Button>
            </Flex>
          </Stack>
        </CardContent>
      </Card>
    </Container>
  );
}

export function PrivacyView() {
  const navigate = useNavStore((s) => s.navigate);

  return (
    <Container size="md" className="py-8 px-4 sm:px-6 pb-28">
      <PageHeader title="Privacy Policy" kicker="Your Data" />

      <Card variant="default" className="mt-6 border-border-subtle bg-surface">
        <CardContent className="p-6">
          <Stack gap="5">
            <Stack gap="1">
              <Text size="base" weight="semibold">Account &amp; Library Data (Better Auth)</Text>
              <Text size="sm" color="secondary">
                When you create a GaneGan account, we store your name, email address, hashed credentials (or OAuth identifier), playlists, liked tracks, and play history in PostgreSQL solely to sync your library across devices. You can export all your data as JSON or permanently delete your account at any time from Settings or your Account menu.
              </Text>
            </Stack>

            <Separator />

            <Stack gap="1">
              <Text size="base" weight="semibold">Companion Browser Extension</Text>
              <Text size="sm" color="secondary">
                The GaneGan Companion Extension reads YouTube session cookies locally inside your browser only when you connect YouTube Music, solely to compute client-side SAPISIDHASH headers. Your YouTube cookies are never transmitted to or stored on GaneGan&apos;s servers.
              </Text>
            </Stack>

            <Separator />

            <Stack gap="1">
              <Text size="base" weight="semibold">Spotify OAuth &amp; Playlist Import</Text>
              <Text size="sm" color="secondary">
                If you connect Spotify to import playlists, OAuth tokens are encrypted at rest and used strictly to read your selected playlists/liked tracks and match them to playable tracks.
              </Text>
            </Stack>

            <Separator />

            <Stack gap="1">
              <Text size="base" weight="semibold">Cookies &amp; Local Storage</Text>
              <Text size="sm" color="secondary">
                We use essential session cookies for authentication and local storage for theme preferences, player volume, and guest library state. We do not use third-party advertising trackers.
              </Text>
            </Stack>

            <Separator />

            <Flex align="center" gap="1">
              <Text size="xs" color="tertiary">See also our</Text>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-brand-primary underline h-auto p-0"
                onClick={() => navigate({ name: 'legal' })}
              >
                Legal &amp; Disclaimers
              </Button>
            </Flex>
          </Stack>
        </CardContent>
      </Card>
    </Container>
  );
}
