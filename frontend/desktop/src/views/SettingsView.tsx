import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Flex,
  PageHeader,
  SegmentedControl,
  Separator,
  Stack,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
  useTheme,
  useToast,
  type Theme,
} from '@mp/dying';
import { Download, EyeOff, LogOut, Monitor, Moon, Sparkles, Sun, Trash2 } from 'lucide-react';
import { API_BASE_URL, getAuthToken } from '../lib/authClient';
import { useAuthStore } from '../stores/auth';
import { useNavStore } from '../stores/nav';
import { usePlayerStore } from '../stores/player';
import { SettingsDeleteAccountDialog } from '../components/SettingsDeleteAccountDialog';

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0] as const;

export function SettingsView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const {
    theme,
    setTheme,
    dynamicAccentEnabled,
    setDynamicAccentEnabled,
    reduceTransparency,
    setReduceTransparency,
  } = useTheme();

  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavStore((s) => s.navigate);

  const playbackRate = usePlayerStore((s) => s.playbackRate);
  const setPlaybackRate = usePlayerStore((s) => s.setPlaybackRate);
  const infiniteRadio = usePlayerStore((s) => s.infiniteRadio);
  const toggleInfiniteRadio = usePlayerStore((s) => s.toggleInfiniteRadio);

  const [isExporting, setIsExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE_URL}/api/account/export`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ganegan-export.json';
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: 'Data exported', description: 'Saved ganegan-export.json', variant: 'success' });
    } catch (err) {
      toast({ title: 'Export failed', description: err instanceof Error ? err.message : undefined, variant: 'error' });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Stack gap="8" className="max-w-3xl">
      <PageHeader title="Settings" kicker="Preferences & Account" />

      <Tabs defaultValue="appearance" variant="underline">
        <TabsList>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="playback">Playback</TabsTrigger>
          <TabsTrigger value="account">Connections &amp; Data</TabsTrigger>
        </TabsList>

        <TabsContent value="appearance" className="pt-4">
          <Card variant="glass">
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Customize theme, dynamic album accents, and glass transparency.</CardDescription>
            </CardHeader>
            <CardContent>
              <Stack gap="5">
                <Stack gap="2">
                  <Text size="sm" weight="medium">Color Theme</Text>
                  <SegmentedControl
                    value={theme}
                    onValueChange={(v) => setTheme(v as Theme)}
                    options={[
                      { value: 'oled', label: 'OLED', icon: <Sparkles size={14} /> },
                      { value: 'dark', label: 'Dark', icon: <Moon size={14} /> },
                      { value: 'light', label: 'Light', icon: <Sun size={14} /> },
                      { value: 'system', label: 'System', icon: <Monitor size={14} /> },
                    ]}
                  />
                </Stack>
                <Separator />
                <Flex justify="between" align="center" gap="4">
                  <Stack gap="0">
                    <Text size="sm" weight="medium">Dynamic Album Accent</Text>
                    <Text size="xs" color="secondary">Adapt accent colors to the currently playing artwork.</Text>
                  </Stack>
                  <Switch checked={dynamicAccentEnabled} onCheckedChange={setDynamicAccentEnabled} aria-label="Dynamic Album Accent" />
                </Flex>
                <Flex justify="between" align="center" gap="4">
                  <Stack gap="0">
                    <Flex align="center" gap="1">
                      <EyeOff size={14} className="text-text-secondary" />
                      <Text size="sm" weight="medium">Reduce Transparency</Text>
                    </Flex>
                    <Text size="xs" color="secondary">Use solid surfaces instead of translucent glass blur.</Text>
                  </Stack>
                  <Switch checked={reduceTransparency} onCheckedChange={setReduceTransparency} aria-label="Reduce Transparency" />
                </Flex>
              </Stack>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="playback" className="pt-4">
          <Card variant="glass">
            <CardHeader>
              <CardTitle>Playback</CardTitle>
              <CardDescription>Configure playback tempo and continuous radio behavior.</CardDescription>
            </CardHeader>
            <CardContent>
              <Stack gap="5">
                <Stack gap="2">
                  <Text size="sm" weight="medium">Default Playback Speed</Text>
                  <Flex gap="2" wrap="wrap">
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
                <Flex justify="between" align="center" gap="4">
                  <Stack gap="0">
                    <Text size="sm" weight="medium">Infinite Radio / Automix</Text>
                    <Text size="xs" color="secondary">Automatically queue similar songs when starting radio.</Text>
                  </Stack>
                  <Switch checked={infiniteRadio} onCheckedChange={toggleInfiniteRadio} aria-label="Infinite Radio" />
                </Flex>
              </Stack>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="pt-4">
          <Card variant="glass">
            <CardHeader>
              <CardTitle>Account &amp; Data</CardTitle>
              <CardDescription>
                {isAuthenticated && user
                  ? `Signed in as ${user.name} (${user.email})`
                  : 'Sign in to export your cloud library or manage your account.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Stack gap="4">
                <Flex gap="3" wrap="wrap">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      queryClient.clear();
                      toast({ title: 'Local cache cleared', variant: 'success' });
                    }}
                  >
                    Clear Cache
                  </Button>
                  {isAuthenticated ? (
                    <>
                      <Button
                        variant="secondary"
                        leftIcon={<Download size={15} />}
                        isLoading={isExporting}
                        onClick={() => void handleExport()}
                      >
                        Export Library (JSON)
                      </Button>
                      <Button
                        variant="secondary"
                        leftIcon={<LogOut size={15} />}
                        onClick={() => {
                          void logout();
                          navigate({ name: 'home' });
                        }}
                      >
                        Sign Out
                      </Button>
                      <Button variant="danger" leftIcon={<Trash2 size={15} />} onClick={() => setDeleteOpen(true)}>
                        Delete Account
                      </Button>
                    </>
                  ) : (
                    <Button variant="primary" size="sm" onClick={() => navigate({ name: 'login' })}>
                      Sign In
                    </Button>
                  )}
                </Flex>
              </Stack>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <SettingsDeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} />
    </Stack>
  );
}
