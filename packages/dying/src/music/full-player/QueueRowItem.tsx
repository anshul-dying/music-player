import React from "react";
import { ArrowDown, ArrowUp, GripVertical, Music2, Play, Trash2 } from "lucide-react";
import { TrackData } from "../TrackRow";
import { cn } from "../../utils/cn";

export function formatQueueDuration(seconds: number = 0): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export interface QueueRowItemProps {
  queueTrack: TrackData;
  displayIndex: number;
  isReorderable: boolean;
  actualIndex?: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isDragging: boolean;
  isDragOver: boolean;
  onSelectTrack?: (track: TrackData) => void;
  onMoveQueueItem?: (fromIndex: number, toIndex: number) => void;
  onRemoveFromQueue?: (trackId: string) => void;
  onDragStart: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
}

export const QueueRowItem: React.FC<QueueRowItemProps> = ({
  queueTrack,
  displayIndex,
  isReorderable,
  actualIndex,
  canMoveUp,
  canMoveDown,
  isDragging,
  isDragOver,
  onSelectTrack,
  onMoveQueueItem,
  onRemoveFromQueue,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}) => {
  const qThumb = queueTrack.thumbnailUrl || queueTrack.thumbnail;

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={isReorderable}
      onDragStart={(e) => {
        if (!isReorderable) return;
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragOver={(e) => {
        if (!isReorderable) return;
        e.preventDefault();
        onDragOver();
      }}
      onDrop={(e) => {
        if (!isReorderable) return;
        e.preventDefault();
        onDrop();
      }}
      onDragEnd={onDragEnd}
      onClick={() => onSelectTrack?.(queueTrack)}
      onKeyDown={(e) => {
        if (isReorderable && e.altKey && e.key === "ArrowUp" && canMoveUp) {
          e.preventDefault();
          onMoveQueueItem?.(actualIndex!, actualIndex! - 1);
          return;
        }
        if (isReorderable && e.altKey && e.key === "ArrowDown" && canMoveDown) {
          e.preventDefault();
          onMoveQueueItem?.(actualIndex!, actualIndex! + 1);
          return;
        }
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectTrack?.(queueTrack);
        }
      }}
      className={cn(
        "group shrink-0 flex items-center justify-between px-3 py-2 rounded-xl hover:bg-surface-hover/80 transition-all cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
        isDragging && "opacity-45",
        isDragOver && !isDragging && "border-t-2 border-brand-primary"
      )}
    >
      <div className="flex items-center min-w-0 flex-1 mr-3">
        {isReorderable && (
          <GripVertical
            size={14}
            aria-hidden="true"
            className="mr-1.5 shrink-0 text-text-tertiary opacity-40 group-hover:opacity-100 cursor-grab"
          />
        )}
        <span className="font-mono text-xs text-text-tertiary w-6 shrink-0 group-hover:hidden">
          {displayIndex}
        </span>
        <div className="hidden group-hover:flex w-6 shrink-0 items-center justify-start text-white">
          <Play size={14} className="fill-current" />
        </div>

        <div className="relative h-9 w-9 shrink-0 rounded-lg overflow-hidden bg-surface border border-border-subtle mr-3">
          {qThumb ? (
            <img src={qThumb} alt={queueTrack.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/[0.04] text-text-tertiary">
              <Music2 size={14} />
            </div>
          )}
        </div>

        <div className="flex flex-col min-w-0">
          <span className="text-sm font-medium text-text-primary group-hover:text-white truncate">
            {queueTrack.title}
          </span>
          <span className="text-xs text-text-secondary truncate">
            {queueTrack.artist}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {isReorderable && (
          <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 transition-opacity">
            <button
              type="button"
              aria-label={`Move ${queueTrack.title} up`}
              disabled={!canMoveUp}
              onClick={(e) => {
                e.stopPropagation();
                if (canMoveUp) onMoveQueueItem?.(actualIndex!, actualIndex! - 1);
              }}
              className="flex h-6 w-6 items-center justify-center rounded-full text-text-secondary hover:text-white hover:bg-white/[0.08] disabled:opacity-30 cursor-pointer"
            >
              <ArrowUp size={12} />
            </button>
            <button
              type="button"
              aria-label={`Move ${queueTrack.title} down`}
              disabled={!canMoveDown}
              onClick={(e) => {
                e.stopPropagation();
                if (canMoveDown) onMoveQueueItem?.(actualIndex!, actualIndex! + 1);
              }}
              className="flex h-6 w-6 items-center justify-center rounded-full text-text-secondary hover:text-white hover:bg-white/[0.08] disabled:opacity-30 cursor-pointer"
            >
              <ArrowDown size={12} />
            </button>
          </div>
        )}
        {onRemoveFromQueue && (
          <button
            type="button"
            aria-label={`Remove ${queueTrack.title} from queue`}
            onClick={(e) => {
              e.stopPropagation();
              onRemoveFromQueue(queueTrack.id);
            }}
            className="opacity-0 group-hover:opacity-100 flex h-7 w-7 items-center justify-center rounded-full text-text-secondary hover:text-status-error hover:bg-white/[0.08] transition-all cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        )}
        <span className="text-xs font-mono text-text-tertiary">
          {formatQueueDuration(queueTrack.duration)}
        </span>
      </div>
    </div>
  );
};
