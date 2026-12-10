import type { TopicTimeline, TopicTimelineDay, TopicTimelineEntry } from '@institute/shared';

export type TimelineFilter = 'all' | 'practicing' | 'mastered';
export type TimelineSort = 'longest' | 'chronological' | 'practice-time';
export type TimelineWindow = 'all' | '90d' | '30d';

export type TimelineOptions = {
  filter: TimelineFilter;
  sort: TimelineSort;
  window: TimelineWindow;
};

export type TimelineAxisTick = {
  day: string;
  label: string;
  pct: number;
};

export type TimelineDayNode = TopicTimelineDay & {
  pct: number;
  /** Visual weight 1..3 based on problem count that day. */
  weight: 1 | 2 | 3;
};

export type TimelineRow = {
  entry: TopicTimelineEntry;
  /** Visible start of the topic's span bar (0..100). */
  barStartPct: number;
  /** Visible end of the full span bar (today if practicing, masteredDay if mastered). */
  barEndPct: number;
  /** Visible end of the solid "actively practiced" segment (lastAttemptDay for practicing, masteredDay for mastered). */
  activeEndPct: number;
  /** True when the topic started before the visible window. */
  clippedLeft: boolean;
  /** Position of the mastery diamond if mastered within the visible window. */
  masteryPct: number | null;
  /** Per-day activity nodes inside the visible window. */
  nodes: TimelineDayNode[];
  /** Number of post-mastery spaced-review days logged. */
  reviewDays: number;
};

export type TimelineSummary = {
  practicingCount: number;
  masteredCount: number;
  longestPracticing: TopicTimelineEntry | null;
  medianMasteryDays: number | null;
  totalPracticeMs: number;
  totalActiveDays: number;
};

export type TimelineViewModel = {
  windowStart: string;
  windowEnd: string;
  totalDays: number;
  todayPct: number | null;
  ticks: TimelineAxisTick[];
  rows: TimelineRow[];
  summary: TimelineSummary;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function civilParts(day: string): [number, number, number] {
  const [y, m, d] = day.split('-').map(Number);
  return [y || 1970, m || 1, d || 1];
}

function civilUtcMs(day: string): number {
  const [y, m, d] = civilParts(day);
  return Date.UTC(y, m - 1, d);
}

/** Whole civil days between two YYYY-MM-DD dates (positive when end > start). */
export function dayDiff(startDay: string, endDay: string): number {
  return Math.round((civilUtcMs(endDay) - civilUtcMs(startDay)) / MS_PER_DAY);
}

/** Shift a YYYY-MM-DD civil date by whole days without local-timezone DST drift. */
export function shiftCivilDay(day: string, delta: number): string {
  const stepped = new Date(civilUtcMs(day) + delta * MS_PER_DAY);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${stepped.getUTCFullYear()}-${pad(stepped.getUTCMonth() + 1)}-${pad(stepped.getUTCDate())}`;
}

/** Short human date ("Jul 12", or "Jul 12, 2025" when year differs from reference). */
export function formatShortDay(day: string, referenceDay?: string): string {
  const [y, m, d] = civilParts(day);
  const refYear = referenceDay ? civilParts(referenceDay)[0] : y;
  const base = `${MONTHS[Math.max(0, Math.min(11, m - 1))]} ${d}`;
  return y !== refYear ? `${base}, ${y}` : base;
}

/** Format an active practice duration in readable units (e.g. "45s", "4m 15s", "1h 12m"). */
export function formatDuration(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  if (clamped === 0) return '0m';
  const totalSec = Math.max(1, Math.round(clamped / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  const remSec = totalSec % 60;
  if (totalMin < 60) return remSec ? `${totalMin}m ${remSec}s` : `${totalMin}m`;
  const hours = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  return remMin ? `${hours}h ${remMin}m` : `${hours}h`;
}

/** Compact duration for tight Gantt row summaries ("45s", "6m", "1h 12m"). */
export function formatCompactDuration(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  if (clamped === 0) return '0m';
  const totalSec = Math.max(1, Math.round(clamped / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.round(totalSec / 60);
  if (totalMin < 60) return `${totalMin}m`;
  const hours = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  return remMin ? `${hours}h ${remMin}m` : `${hours}h`;
}

/** Format calendar span ("1 day" vs "14 days"). */
export function formatSpanDays(days: number): string {
  const n = Math.max(1, Math.round(days));
  return n === 1 ? '1 day' : `${n} days`;
}

/** Format recency relative to today ("Today", "Yesterday", "4 days ago"). */
export function formatLastSeen(idleDays: number, lastDay: string, today: string): string {
  if (idleDays <= 0) return 'Today';
  if (idleDays === 1) return 'Yesterday';
  if (idleDays <= 14) return `${idleDays} days ago`;
  return `${formatShortDay(lastDay, today)} (${idleDays}d ago)`;
}

function medianValue(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
}

function dayToPct(day: string, windowStart: string, totalDays: number): number {
  const offset = dayDiff(windowStart, day);
  if (totalDays <= 1) return 50;
  return ((offset + 0.5) / totalDays) * 100;
}

function clampedDayPct(day: string, windowStart: string, totalDays: number): number {
  return Math.max(0, Math.min(100, dayToPct(day, windowStart, totalDays)));
}

function buildTicks(windowStart: string, totalDays: number, today: string): TimelineAxisTick[] {
  const tickCount = Math.min(totalDays, totalDays <= 7 ? totalDays : 5);
  const ticks: TimelineAxisTick[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < tickCount; i++) {
    const offset = tickCount === 1 ? 0 : Math.round((i * (totalDays - 1)) / (tickCount - 1));
    const day = shiftCivilDay(windowStart, offset);
    if (seen.has(day)) continue;
    seen.add(day);
    ticks.push({
      day,
      label: day === today ? 'Today' : formatShortDay(day, today),
      pct: dayToPct(day, windowStart, totalDays),
    });
  }
  return ticks;
}

export function buildTimelineView(timeline: TopicTimeline, options: TimelineOptions): TimelineViewModel {
  const windowEnd = timeline.rangeEnd >= timeline.today ? timeline.rangeEnd : timeline.today;
  let windowStart: string;
  if (options.window === '30d') {
    windowStart = shiftCivilDay(windowEnd, -29);
  } else if (options.window === '90d') {
    windowStart = shiftCivilDay(windowEnd, -89);
  } else {
    const earliest = timeline.rangeStart ?? windowEnd;
    // Keep at least a 7-day axis so single-day histories still read cleanly as a timeline.
    const minSpanStart = shiftCivilDay(windowEnd, -6);
    windowStart = earliest < minSpanStart ? earliest : minSpanStart;
  }

  const totalDays = Math.max(1, dayDiff(windowStart, windowEnd) + 1);
  const todayInWindow = timeline.today >= windowStart && timeline.today <= windowEnd;
  const todayPct = todayInWindow ? dayToPct(timeline.today, windowStart, totalDays) : null;

  // Profile-wide summary stats (independent of zoom/filter so headlines stay stable).
  const practicing = timeline.topics.filter(t => t.state === 'practicing');
  const mastered = timeline.topics.filter(t => t.state === 'mastered');
  const longestPracticing = practicing.reduce<TopicTimelineEntry | null>(
    (best, t) => (!best || t.spanDays > best.spanDays || (t.spanDays === best.spanDays && t.activePracticeMs > best.activePracticeMs) ? t : best),
    null,
  );
  const distinctDays = new Set<string>();
  let totalPracticeMs = 0;
  for (const t of timeline.topics) {
    totalPracticeMs += t.activePracticeMs;
    for (const d of t.days) distinctDays.add(d.day);
  }

  const summary: TimelineSummary = {
    practicingCount: practicing.length,
    masteredCount: mastered.length,
    longestPracticing,
    medianMasteryDays: medianValue(mastered.map(t => t.spanDays)),
    totalPracticeMs,
    totalActiveDays: distinctDays.size,
  };

  // Filter topics by status + window overlap.
  const filtered = timeline.topics.filter(entry => {
    if (options.filter !== 'all' && entry.state !== options.filter) return false;
    if (options.window === 'all') return true;
    if (entry.state === 'practicing') return true;
    const latestTouch = entry.lastAttemptDay > (entry.masteredDay ?? '') ? entry.lastAttemptDay : (entry.masteredDay ?? entry.lastAttemptDay);
    return latestTouch >= windowStart;
  });

  // Sort visible topics.
  const sorted = [...filtered].sort((a, b) => {
    if (options.sort === 'chronological') {
      if (a.startedDay !== b.startedDay) return a.startedDay < b.startedDay ? -1 : 1;
      if (a.startedAt !== b.startedAt) return a.startedAt - b.startedAt;
      return b.spanDays - a.spanDays;
    }
    if (options.sort === 'practice-time') {
      if (b.activePracticeMs !== a.activePracticeMs) return b.activePracticeMs - a.activePracticeMs;
      if (b.spanDays !== a.spanDays) return b.spanDays - a.spanDays;
      return a.startedAt - b.startedAt;
    }
    // 'longest': practicing longest-open first, then mastered longest-duration first.
    if (a.state !== b.state) return a.state === 'practicing' ? -1 : 1;
    if (b.spanDays !== a.spanDays) return b.spanDays - a.spanDays;
    if (b.activePracticeMs !== a.activePracticeMs) return b.activePracticeMs - a.activePracticeMs;
    return a.startedAt - b.startedAt;
  });

  const rows: TimelineRow[] = sorted.map(entry => {
    const spanEndDay = entry.state === 'mastered' && entry.masteredDay ? entry.masteredDay : timeline.today;
    const activeEndDay = entry.state === 'mastered' && entry.masteredDay
      ? entry.masteredDay
      : (entry.lastAttemptDay <= spanEndDay ? entry.lastAttemptDay : spanEndDay);

    const clippedLeft = entry.startedDay < windowStart;
    const barStartPct = clippedLeft ? 0 : clampedDayPct(entry.startedDay, windowStart, totalDays);
    const barEndPct = Math.max(barStartPct, spanEndDay > windowEnd ? 100 : clampedDayPct(spanEndDay, windowStart, totalDays));
    const activeEndPct = Math.max(barStartPct, Math.min(barEndPct, activeEndDay < windowStart ? 0 : clampedDayPct(activeEndDay, windowStart, totalDays)));

    const masteryPct = entry.state === 'mastered' && entry.masteredDay && entry.masteredDay >= windowStart && entry.masteredDay <= windowEnd
      ? dayToPct(entry.masteredDay, windowStart, totalDays)
      : null;

    const nodes: TimelineDayNode[] = entry.days
      .filter(d => d.day >= windowStart && d.day <= windowEnd)
      .map(d => ({
        ...d,
        pct: dayToPct(d.day, windowStart, totalDays),
        weight: d.attempts >= 8 ? 3 : d.attempts >= 4 ? 2 : 1,
      }));

    const reviewDays = entry.days.filter(d => d.review).length;

    return {
      entry,
      barStartPct,
      barEndPct,
      activeEndPct,
      clippedLeft,
      masteryPct,
      nodes,
      reviewDays,
    };
  });

  return {
    windowStart,
    windowEnd,
    totalDays,
    todayPct,
    ticks: buildTicks(windowStart, totalDays, timeline.today),
    rows,
    summary,
  };
}
