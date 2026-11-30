/**
 * useListenAlong.ts — the one recording behind a listen-along list (E66).
 *
 * ONE `<audio>`, ONE TIMELINE. A row press moves the long player to the row's start and
 * plays on from there to the end of the recording; the player's own progress bar shows
 * the jump. The lit row is always the one whose slice holds the current time. While the
 * player plays, the time is read every animation frame, not only on `timeupdate`: at
 * about four ticks a second, the light and the speaker's ring would lag a short letter.
 *
 * THE SPEAKER. The speaker of the row being heard shows as playing; pressing it pauses
 * the player. Any other row's speaker jumps there and plays on.
 *
 * ONE CLIP AT A TIME. The element is registered with AudioManager; starting it stops
 * every other clip (`stopAll({ except })`), as `AudioClip`'s native player does.
 *
 * HYDRATION. Nothing is lit until the player has been used (`started`), so the server
 * and the first client render agree; every later change comes from a media event.
 *
 * Spec: docs/specs/2026-11-20-listen-along-design.md §2, §6 (row press plays on, D5).
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import AudioManager from '@/audio/AudioManager';
import { prefersReducedMotion } from '@/lib/prefers-reduced-motion';
import { rowAt, rowSlices, sliceProgress, type Slice } from './listen-along-timing';

export interface ListenAlongPlayer {
  readonly audioRef: RefObject<HTMLAudioElement | null>;
  readonly rootRef: RefObject<HTMLElement | null>;
  /** Spread on the `<audio>`. */
  readonly audioEvents: {
    readonly onPlay: () => void;
    readonly onPause: () => void;
    readonly onSeeking: () => void;
    readonly onSeeked: () => void;
    readonly onTimeUpdate: () => void;
    readonly onDurationChange: () => void;
  };
  readonly litRow: number | null;
  readonly playingRow: number | null;
  /** 0 to 1: how much of the playing row's slice has played. */
  readonly playingProgress: number;
  readonly playRow: (row: number) => void;
}

export function useListenAlong(starts: readonly number[], end?: number): ListenAlongPlayer {
  const audioRef = useRef<HTMLAudioElement>(null);
  const rootRef = useRef<HTMLElement>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState<number | undefined>(undefined);
  const [started, setStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const slicesRef = useRef<readonly Slice[]>([]);
  const frameRef = useRef<number | null>(null);
  /** The row a press jumped to: already in view, so it is not scrolled to. */
  const pressedRowRef = useRef<number | null>(null);

  const slices = rowSlices(starts, end, duration);
  useEffect(() => {
    slicesRef.current = slices;
  });

  const cancelFrame = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
  }, []);

  const syncTime = useCallback(() => {
    const audio = audioRef.current;
    if (audio !== null) setTime(audio.currentTime);
  }, []);

  /** Each frame while playing: follow the time. */
  const followTime = useCallback(() => {
    const tick = () => {
      frameRef.current = null;
      const audio = audioRef.current;
      if (audio === null || audio.paused) return;
      setTime(audio.currentTime);
      frameRef.current = requestAnimationFrame(tick);
    };
    cancelFrame();
    frameRef.current = requestAnimationFrame(tick);
  }, [cancelFrame]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio === null) return undefined;
    AudioManager.registerElement(audio, () => {
      cancelFrame();
      audio.pause();
    });
    return () => {
      cancelFrame();
      AudioManager.unregisterElement(audio);
    };
  }, [cancelFrame]);

  const playRow = useCallback(
    (row: number) => {
      const audio = audioRef.current;
      const slice = slicesRef.current[row];
      if (audio === null || slice === undefined) return;
      if (!audio.paused && rowAt(slicesRef.current, audio.currentTime) === row) {
        audio.pause();
        return;
      }
      AudioManager.stopAll({ except: audio });
      pressedRowRef.current = row;
      audio.currentTime = slice.start;
      setStarted(true);
      setTime(slice.start);
      audio.play().catch(() => {
        cancelFrame();
      });
      followTime();
    },
    [cancelFrame, followTime],
  );

  const audioEvents = {
    onPlay: () => {
      AudioManager.stopAll({ except: audioRef.current });
      setStarted(true);
      setIsPlaying(true);
      followTime();
    },
    onPause: () => {
      setIsPlaying(false);
      cancelFrame();
      syncTime();
    },
    onSeeking: () => {
      setStarted(true);
      syncTime();
    },
    onSeeked: syncTime,
    onTimeUpdate: syncTime,
    onDurationChange: () => {
      const seconds = audioRef.current?.duration;
      setDuration(seconds !== undefined && Number.isFinite(seconds) ? seconds : undefined);
    },
  };

  const litRow = !started ? null : rowAt(slices, time);
  const playingRow = isPlaying ? litRow : null;
  const playingSlice = playingRow === null ? undefined : slices[playingRow];

  // Playback keeps the lit row in view; the row a press jumped to already is (spec §6).
  useEffect(() => {
    if (!isPlaying || litRow === null || litRow === pressedRowRef.current) return;
    pressedRowRef.current = null;
    if (prefersReducedMotion()) return;
    rootRef.current
      ?.querySelector(`[data-listen-along-row="${litRow}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [isPlaying, litRow]);

  return {
    audioRef,
    rootRef,
    audioEvents,
    litRow,
    playingRow,
    playingProgress: playingSlice === undefined ? 0 : sliceProgress(playingSlice, time),
    playRow,
  };
}
