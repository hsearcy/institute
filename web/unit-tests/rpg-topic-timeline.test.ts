import { expect, test } from 'bun:test';
import type { TopicTimeline, TopicTimelineEntry } from '@institute/shared';
import {
  buildTimelineView,
  dayDiff,
  formatCompactDuration,
  formatDuration,
  formatLastSeen,
  formatShortDay,
  formatSpanDays,
  shiftCivilDay,
} from '../src/rpg/topicTimelineModel';
import { renderTopicTimelineDetail, renderTopicTimelinePanel } from '../src/rpg/topicTimelineView';
import { renderParentJournal } from '../src/rpg/parentJournalView';

function makeEntry(overrides: Partial<TopicTimelineEntry>): TopicTimelineEntry {
  return {
    id: 'topic-1',
    name: 'Full Topic Name',
    kidLabel: 'Number Bonds',
    domain: 'Addition & Subtraction',
    state: 'practicing',
    attempts: 6,
    correct: 4,
    skips: 1,
    startedAt: Date.parse('2026-09-01T17:00:00Z'),
    startedDay: '2026-09-01',
    lastAttemptAt: Date.parse('2026-09-08T17:00:00Z'),
    lastAttemptDay: '2026-09-08',
    masteredAt: null,
    masteredDay: null,
    spanDays: 14,
    idleDays: 6,
    activeDays: 3,
    activePracticeMs: 245_000,
    cappedAttempts: 0,
    medianSolveMs: 12_000,
    days: [
      { day: '2026-09-01', attempts: 2, correct: 1, skips: 1, practiceMs: 65_000, review: false },
      { day: '2026-09-04', attempts: 2, correct: 2, skips: 0, practiceMs: 90_000, review: false },
      { day: '2026-09-08', attempts: 2, correct: 1, skips: 0, practiceMs: 90_000, review: false },
    ],
    incompleteHistory: false,
    ...overrides,
  };
}

const sampleTimeline: TopicTimeline = {
  profileId: 'sam',
  timeZone: 'America/New_York',
  today: '2026-09-14',
  attemptCapMs: 180_000,
  rangeStart: '2026-07-10',
  rangeEnd: '2026-09-14',
  topics: [
    makeEntry({
      id: 'long-practice',
      kidLabel: 'Counting by 2s',
      domain: 'Counting & Cardinality',
      state: 'practicing',
      startedDay: '2026-08-20',
      startedAt: Date.parse('2026-08-20T17:00:00Z'),
      lastAttemptDay: '2026-09-05',
      lastAttemptAt: Date.parse('2026-09-05T17:00:00Z'),
      spanDays: 26,
      idleDays: 9,
      activeDays: 3,
      activePracticeMs: 120_000,
      cappedAttempts: 1,
      days: [
        { day: '2026-08-20', attempts: 2, correct: 1, skips: 0, practiceMs: 40_000, review: false },
        { day: '2026-08-28', attempts: 2, correct: 1, skips: 0, practiceMs: 40_000, review: false },
        { day: '2026-09-05', attempts: 2, correct: 1, skips: 0, practiceMs: 40_000, review: false },
      ],
    }),
    makeEntry({
      id: 'recent-practice',
      kidLabel: 'Coin Counter',
      domain: 'Measurement',
      state: 'practicing',
      startedDay: '2026-09-11',
      startedAt: Date.parse('2026-09-11T17:00:00Z'),
      lastAttemptDay: '2026-09-14',
      lastAttemptAt: Date.parse('2026-09-14T17:00:00Z'),
      spanDays: 4,
      idleDays: 0,
      activeDays: 2,
      activePracticeMs: 480_000,
      days: [
        { day: '2026-09-11', attempts: 4, correct: 3, skips: 0, practiceMs: 240_000, review: false },
        { day: '2026-09-14', attempts: 4, correct: 3, skips: 0, practiceMs: 240_000, review: false },
      ],
    }),
    makeEntry({
      id: 'old-mastered',
      kidLabel: 'Fair Shares',
      domain: 'Multiplication & Division',
      state: 'mastered',
      attempts: 10,
      correct: 9,
      skips: 0,
      startedDay: '2026-07-10',
      startedAt: Date.parse('2026-07-10T17:00:00Z'),
      lastAttemptDay: '2026-09-12',
      lastAttemptAt: Date.parse('2026-09-12T17:00:00Z'),
      masteredDay: '2026-07-15',
      masteredAt: Date.parse('2026-07-15T17:00:00Z'),
      spanDays: 6,
      idleDays: 2,
      activeDays: 2,
      activePracticeMs: 310_000,
      incompleteHistory: true,
      days: [
        { day: '2026-07-10', attempts: 4, correct: 3, skips: 0, practiceMs: 120_000, review: false },
        { day: '2026-07-15', attempts: 5, correct: 5, skips: 0, practiceMs: 160_000, review: false },
        { day: '2026-09-12', attempts: 1, correct: 1, skips: 0, practiceMs: 30_000, review: true },
      ],
    }),
  ],
};

test('civil date and duration formatters produce crisp human-readable labels', () => {
  expect(dayDiff('2026-09-01', '2026-09-14')).toBe(13);
  expect(shiftCivilDay('2026-03-01', -1)).toBe('2026-02-28');
  expect(formatShortDay('2026-07-12', '2026-09-14')).toBe('Jul 12');
  expect(formatShortDay('2025-12-20', '2026-09-14')).toBe('Dec 20, 2025');
  expect(formatDuration(0)).toBe('0m');
  expect(formatDuration(45_000)).toBe('45s');
  expect(formatDuration(245_000)).toBe('4m 5s');
  expect(formatDuration(3_720_000)).toBe('1h 2m');
  expect(formatCompactDuration(245_000)).toBe('4m');
  expect(formatSpanDays(1)).toBe('1 day');
  expect(formatSpanDays(14)).toBe('14 days');
  expect(formatLastSeen(0, '2026-09-14', '2026-09-14')).toBe('Today');
  expect(formatLastSeen(1, '2026-09-13', '2026-09-14')).toBe('Yesterday');
  expect(formatLastSeen(4, '2026-09-10', '2026-09-14')).toBe('4 days ago');
});

test('buildTimelineView sorts by longest open, start date, or most practice time', () => {
  const longest = buildTimelineView(sampleTimeline, { filter: 'all', sort: 'longest', window: 'all' });
  expect(longest.rows.map(r => r.entry.id)).toEqual(['long-practice', 'recent-practice', 'old-mastered']);
  expect(longest.summary.practicingCount).toBe(2);
  expect(longest.summary.masteredCount).toBe(1);
  expect(longest.summary.longestPracticing?.id).toBe('long-practice');
  expect(longest.summary.medianMasteryDays).toBe(6);

  const chrono = buildTimelineView(sampleTimeline, { filter: 'all', sort: 'chronological', window: 'all' });
  expect(chrono.rows.map(r => r.entry.id)).toEqual(['old-mastered', 'long-practice', 'recent-practice']);

  const byTime = buildTimelineView(sampleTimeline, { filter: 'all', sort: 'practice-time', window: 'all' });
  expect(byTime.rows.map(r => r.entry.id)).toEqual(['recent-practice', 'old-mastered', 'long-practice']);
});

test('buildTimelineView computes idle tails for practicing topics, review counts, and clipped 30d windows', () => {
  const full = buildTimelineView(sampleTimeline, { filter: 'all', sort: 'longest', window: 'all' });
  const longRow = full.rows.find(r => r.entry.id === 'long-practice')!;
  expect(longRow.barEndPct).toBeGreaterThan(longRow.activeEndPct);
  expect(longRow.masteryPct).toBeNull();

  const masteredRow = full.rows.find(r => r.entry.id === 'old-mastered')!;
  expect(masteredRow.masteryPct).not.toBeNull();
  expect(masteredRow.reviewDays).toBe(1);

  const zoomed = buildTimelineView(sampleTimeline, { filter: 'all', sort: 'longest', window: '30d' });
  const zoomedLong = zoomed.rows.find(r => r.entry.id === 'long-practice')!;
  expect(zoomedLong.clippedLeft).toBe(false);
  const zoomedMastered = zoomed.rows.find(r => r.entry.id === 'old-mastered')!;
  // Mastered topic still appears in 30d window because of its Sep 12 spaced review.
  expect(zoomedMastered.clippedLeft).toBe(true);
});

test('renderTopicTimelinePanel and detail render Gantt rows, review pills, and honest notes', () => {
  const html = renderTopicTimelinePanel('sam', sampleTimeline, { filter: 'all', sort: 'longest', window: 'all' }, 'long-practice');
  expect(html).toContain('Topic timeline');
  expect(html).toContain('Counting by 2s');
  expect(html).toContain('Coin Counter');
  expect(html).toContain('Fair Shares');
  expect(html).toContain('rpg-tl-bar-idle');
  expect(html).toContain('1 pause was capped at 3 min');

  const masteredDetail = renderTopicTimelineDetail(sampleTimeline.topics[2]!, sampleTimeline);
  expect(masteredDetail).toContain('Review');
  expect(masteredDetail).toContain('Includes earlier progress recorded before per-topic dates were saved.');

  const emptyHtml = renderTopicTimelinePanel('sam', { ...sampleTimeline, topics: [], rangeStart: null }, { filter: 'all', sort: 'longest', window: 'all' }, null);
  expect(emptyHtml).toContain('No topics have been started yet');

  const errorHtml = renderTopicTimelinePanel('sam', null, { filter: 'all', sort: 'longest', window: 'all' }, null);
  expect(errorHtml).toContain('Could not load the topic timeline');
});

test('parent journal exposes the Topic timeline button beside the voyage map', () => {
  const html = renderParentJournal('sam', {
    profileId: 'sam',
    crazyCoins: 0,
    topics: [{
      id: 't1', name: 'Counting', kidLabel: 'Counting', domain: 'Counting & Cardinality',
      prereqs: [], unlocked: true, attempts: 2, correct: 2, state: 'practicing', fluentMs: null, assessmentPrompt: 'Count to 10',
    }],
  }, null, 1);
  expect(html).toContain('data-action="topic-timeline"');
  expect(html).toContain('Topic timeline');
});
