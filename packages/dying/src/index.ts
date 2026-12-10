// Tokens & Theming
export {
  dyingTokens,
  primitiveTokens,
  semanticTokens,
  componentTokens,
  ThemeProvider,
  useTheme,
  extractDynamicPalette,
  computeDynamicPaletteFromHex,
  getContrastRatio,
  type Theme,
  type ResolvedTheme,
  type ThemeProviderProps,
  type ThemeContextValue,
  type DynamicPalette,
  type PrimitiveTokens,
  type SemanticTokens,
  type ComponentTokens,
} from "./tokens/index";

// Design & Layout Primitives
export {
  GlassPanel,
  type GlassPanelProps,
  GlassCard,
  type GlassCardProps,
  OledBase,
  type OledBaseProps,
  ScrubSlider,
  type ScrubSliderProps,
  SpringButton,
  type SpringButtonProps,
  Box,
  type BoxProps,
  Flex,
  type FlexProps,
  Stack,
  type StackProps,
  Grid,
  type GridProps,
  Container,
  type ContainerProps,
  Text,
  type TextProps,
  Heading,
  type HeadingProps,
  Separator,
  type SeparatorProps,
  VisuallyHidden,
  type VisuallyHiddenProps,
} from "./primitives/index";

// Foundational UI Components
export {
  BrandLogo,
  GaneGanLogo,
  BrandSymbolMark,
  type BrandLogoProps,
  type BrandLogoVariant,
  type BrandLogoSize,
  type BrandLogoColor,
  type BrandSymbolMarkProps,
  Button,
  type ButtonProps,
  IconButton,
  type IconButtonProps,
  ButtonGroup,
  type ButtonGroupProps,
  ThemeSwitcher,
  type ThemeSwitcherProps,
  Spinner,
  type SpinnerProps,
  Badge,
  type BadgeProps,
  Skeleton,
  type SkeletonProps,
  EmptyState,
  type EmptyStateProps,
  Alert,
  type AlertProps,
  Card,
  type CardProps,
  CardHeader,
  type CardHeaderProps,
  CardTitle,
  type CardTitleProps,
  CardDescription,
  type CardDescriptionProps,
  CardContent,
  type CardContentProps,
  CardFooter,
  type CardFooterProps,
  Avatar,
  type AvatarProps,
  Label,
  type LabelProps,
  Input,
  type InputProps,
  Textarea,
  type TextareaProps,
  Select,
  type SelectProps,
  FormField,
  type FormFieldProps,
  Form,
  type FormProps,
  Checkbox,
  type CheckboxProps,
  Switch,
  type SwitchProps,
  Tooltip,
  type TooltipProps,
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogClose,
  DialogOverlay,
  DialogContent,
  type DialogContentProps,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  type DropdownMenuItemProps,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  ToastProvider,
  useToast,
  type ToastVariant,
  type ToastAction,
  type ToastOptions,
  type ToastProps,
  type ToastProviderProps,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  SegmentedControl,
  type TabsVariant,
  type TabsProps,
  type TabsListProps,
  type TabsTriggerProps,
  type TabsContentProps,
  type SegmentedControlOption,
  type SegmentedControlProps,
  BottomSheet,
  BottomSheetTrigger,
  BottomSheetClose,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
  BottomSheetDescription,
  ResponsiveSheet,
  type BottomSheetContentProps,
  type ResponsiveSheetProps,
  ProgressBar,
  ProgressRing,
  type ProgressBarProps,
  type ProgressRingProps,
  Slider,
  type SliderProps,
  CommandPalette,
  CommandInput,
  CommandList,
  CommandGroup,
  CommandItem,
  type CommandPaletteProps,
  type CommandInputProps,
  type CommandListProps,
  type CommandGroupProps,
  type CommandItemProps,
} from "./components/index";

// Layout Components
export {
  AppShell,
  type AppShellProps,
  Sidebar,
  type SidebarProps,
  SidebarBrand,
  type SidebarBrandProps,
  SearchInput,
  type SearchInputProps,
  SidebarNav,
  type SidebarNavProps,
  SidebarNavItem,
  type SidebarNavItemProps,
  SidebarFooter,
  type SidebarFooterProps,
  FloatingPlayerPill,
  type FloatingPlayerPillProps,
  BottomNav,
  type BottomNavProps,
  BottomNavItem,
  type BottomNavItemProps,
} from "./layout/index";

// Effects
export { AmbientAura, type AmbientAuraProps } from "./effects/AmbientAura";
export { DustGrainBackdrop, type DustGrainBackdropProps } from "./effects/DustGrainBackdrop";
export { Grainient, type GrainientProps } from "./effects/Grainient";
export { TiltSpotlightCard, type TiltSpotlightCardProps } from "./effects/TiltSpotlightCard";
export { SoundWave, type SoundWaveProps } from "./effects/SoundWave";
export {
  ActivityHeatmap,
  MetricBarChart,
  type ActivityHeatmapDay,
  type ActivityHeatmapProps,
  type MetricBarDatum,
  type MetricBarChartProps,
} from "./effects/DataViz";

// Media Components
export { PageHeader, type PageHeaderProps } from "./media/PageHeader";
export {
  HeroBannerCard,
  type HeroBannerCardProps,
} from "./media/HeroBannerCard";
export { HeroCarousel, type HeroCarouselProps } from "./media/HeroCarousel";
export { MediaShelf, type MediaShelfProps } from "./media/MediaShelf";
export { MediaCard, type MediaCardProps } from "./media/MediaCard";
export { MoodChip, type MoodChipProps } from "./media/MoodChip";
export {
  MoodChipBar,
  type MoodChipBarProps,
  type MoodChipData,
} from "./media/MoodChipBar";
export {
  QuickPicksGrid,
  type QuickPicksGridProps,
  QuickPicksColumn,
  type QuickPicksColumnProps,
} from "./media/QuickPicksGrid";
export { QuickPickRow, type QuickPickRowProps } from "./media/QuickPickRow";

// Music Components
export { TrackRow, type TrackRowProps, type TrackData } from "./music/TrackRow";
export { TrackTable, type TrackTableProps } from "./music/TrackTable";
export {
  FullImmersionLyrics,
  type FullImmersionLyricsProps,
} from "./music/FullImmersionLyrics";
export {
  SyncedLyricsView,
  type SyncedLyricsViewProps,
  type LyricLine,
} from "./music/SyncedLyricsView";
export { PlayerBar, type PlayerBarProps } from "./music/PlayerBar";
export {
  FullPlayerView,
  type FullPlayerViewProps,
  type FullPlayerTab,
  type RelatedItem,
} from "./music/FullPlayerView";

// Utilities
export { cn } from "./utils/cn";
export { getHighResArtworkUrl } from "./utils/artwork";
