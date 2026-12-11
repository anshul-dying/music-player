import { useEffect, useState, type FormEvent } from 'react';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Flex,
  Form,
  FormField,
  Input,
  ProgressBar,
  SegmentedControl,
  Stack,
  Text,
} from '@mp/dying';
import { CheckCircle2, Link2, Music2, Sparkles } from 'lucide-react';
import { useAuthStore } from '../stores/auth';
import { useNavStore } from '../stores/nav';
import { useSpotifyImportStore } from '../stores/spotifyImport';

export interface SpotifyImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SpotifyImportModal({ open, onOpenChange }: SpotifyImportModalProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const navigate = useNavStore((s) => s.navigate);
  const {
    configured,
    connected,
    playlists,
    activeJob,
    isLoading,
    error,
    checkStatus,
    connectSpotify,
    disconnectSpotify,
    startImport,
    clearJob,
  } = useSpotifyImportStore();

  const [tab, setTab] = useState<'url' | 'account'>('url');
  const [playlistUrl, setPlaylistUrl] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (open && isAuthenticated) {
      void checkStatus();
    }
  }, [open, isAuthenticated, checkStatus]);

  const handleUrlImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!playlistUrl.trim()) return;
    await startImport({ kind: 'playlists', playlistUrl: playlistUrl.trim() });
  };

  const toggleId = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles size={18} className="text-emerald-400" />
            Import from Spotify
          </DialogTitle>
          <DialogDescription>
            Bring your public Spotify playlists or connected Spotify library into GaneGan.
          </DialogDescription>
        </DialogHeader>

        {!isAuthenticated ? (
          <Stack gap="4" className="py-2">
            <Alert variant="info" title="Sign in required">
              Sign in to your GaneGan account to import and save Spotify playlists to your cloud library.
            </Alert>
            <Button
              variant="primary"
              onClick={() => {
                onOpenChange(false);
                navigate({ name: 'login' });
              }}
            >
              Sign In
            </Button>
          </Stack>
        ) : (
          <Stack gap="4">
            <SegmentedControl
              fullWidth
              value={tab}
              onValueChange={(v) => setTab(v as 'url' | 'account')}
              options={[
                { value: 'url', label: 'Public Playlist URL', icon: <Link2 size={14} /> },
                { value: 'account', label: 'Spotify Account', icon: <Music2 size={14} /> },
              ]}
            />

            {error && (
              <Alert variant="error" title="Import Error" onClose={clearJob}>
                {error}
              </Alert>
            )}

            {activeJob && (
              <Stack gap="2" className="p-3 rounded-xl bg-surface-active border border-border-subtle">
                <Flex justify="between" align="center">
                  <Text size="xs" weight="semibold" className="capitalize">
                    Status: {activeJob.status}
                  </Text>
                  <Badge variant="glass" size="xs">
                    {Math.round(activeJob.progress * 100)}%
                  </Badge>
                </Flex>
                <ProgressBar value={Math.round(activeJob.progress * 100)} />
                <Text size="xs" color="secondary">
                  Matched: {activeJob.matched} · Ambiguous: {activeJob.ambiguous} · Missing: {activeJob.missing}
                </Text>
                {activeJob.status === 'done' && (
                  <Flex align="center" gap="2" className="text-emerald-400">
                    <CheckCircle2 size={14} />
                    <Text size="xs" weight="medium">
                      Import complete! Added to your Library.
                    </Text>
                  </Flex>
                )}
              </Stack>
            )}

            {tab === 'url' ? (
              <Form onSubmit={handleUrlImport}>
                <Stack gap="4">
                  <FormField label="Spotify Playlist URL or URI" id="desktop-spotify-url" required>
                    <Input
                      id="desktop-spotify-url"
                      value={playlistUrl}
                      onChange={(e) => setPlaylistUrl(e.target.value)}
                      placeholder="https://open.spotify.com/playlist/..."
                      leftIcon={<Link2 size={15} />}
                      required
                    />
                  </FormField>
                  <Button type="submit" variant="primary" fullWidth isLoading={isLoading}>
                    Import Playlist
                  </Button>
                </Stack>
              </Form>
            ) : !connected ? (
              <Stack gap="3">
                <Text size="xs" color="secondary">
                  {configured
                    ? 'Connect your Spotify account in your browser to import Liked Songs and private playlists.'
                    : 'Spotify OAuth is not configured on this server; you can still import public playlist URLs.'}
                </Text>
                <Button variant="primary" fullWidth disabled={!configured} isLoading={isLoading} onClick={() => void connectSpotify()}>
                  Connect Spotify Account
                </Button>
              </Stack>
            ) : (
              <Stack gap="3">
                <Flex justify="between" align="center">
                  <Badge variant="glass" size="sm">
                    Spotify Connected
                  </Badge>
                  <Button variant="ghost" size="xs" onClick={() => void disconnectSpotify()}>
                    Disconnect
                  </Button>
                </Flex>
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  isLoading={isLoading}
                  onClick={() => void startImport({ kind: 'liked_songs' })}
                >
                  Import Liked Songs
                </Button>
                {playlists.length > 0 && (
                  <Stack gap="2" className="max-h-48 overflow-y-auto pr-1">
                    {playlists.map((pl) => (
                      <Flex
                        key={pl.id}
                        align="center"
                        justify="between"
                        className="p-2 rounded-lg bg-surface border border-border-subtle"
                      >
                        <Flex align="center" gap="2" className="min-w-0">
                          <Checkbox
                            checked={selectedIds.includes(pl.id)}
                            onCheckedChange={() => toggleId(pl.id)}
                          />
                          <Text size="xs" className="truncate">
                            {pl.name}
                          </Text>
                        </Flex>
                        <Text size="xs" color="tertiary">
                          {pl.trackCount}
                        </Text>
                      </Flex>
                    ))}
                  </Stack>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  disabled={selectedIds.length === 0}
                  isLoading={isLoading}
                  onClick={() => void startImport({ kind: 'playlists', playlistIds: selectedIds })}
                >
                  Import Selected ({selectedIds.length})
                </Button>
              </Stack>
            )}
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
}
