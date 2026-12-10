import type { TopicTimeline, TopicTimelineEntry } from '@institute/shared';
import { escapeHtml as esc } from './icons';
import {
  buildTimelineView,
  formatCompactDuration,
  formatDuration,
  formatLastSeen,
  formatShortDay,
  formatSpanDays,
  type TimelineFilter,
  type TimelineOptions,
  type TimelineRow,
  type TimelineSort,
  type TimelineWindow,
} from './topicTimelineModel';

const FILTER_OPTIONS: { value: TimelineFilter; label: string }[] = [
  { value: 'all', label: 'All started' },
  { value: 'practicing', label: 'Practicing' },
  { value: 'mastered', label: 'Mastered' },
];

const SORT_OPTIONS: { value: TimelineSort; label: string }[] = [
  { value: 'longest', label: 'Longest open' },
  { value: 'chronological', label: 'Start date' },
  { value: 'practice-time', label: 'Most time' },
];

const WINDOW_OPTIONS: { value: TimelineWindow; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: '90d', label: '90 days' },
  { value: '30d', label: '30 days' },
];

function renderGanttRow(row: TimelineRow, selectedId: string | null, today: string): string {
  const { entry } = row;
  const selected = entry.id === selectedId;
  const statusLabel = entry.state === 'mastered' ? 'Mastered' : 'Practicing';
  const activeWidth = Math.max(0.8, row.activeEndPct - row.barStartPct);
  const fullWidth = Math.max(activeWidth, row.barEndPct - row.barStartPct);
  const hasIdleTail = entry.state === 'practicing' && row.barEndPct - row.activeEndPct > 0.6;
  const activeDaysText = entry.activeDays === 1 ? '1 active day' : `${entry.activeDays} active days`;
  const rowTitle = `${entry.kidLabel}: ${formatSpanDays(entry.spanDays)} (${activeDaysText}, ${formatDuration(entry.activePracticeMs)})`;

  const dayPips = row.nodes.map(node => {
    const kind = node.review ? 'review' : entry.state;
    const tip = `${formatShortDay(node.day, today)}: ${node.attempts} ${node.attempts === 1 ? 'problem' : 'problems'} (${node.correct} right · ${formatDuration(node.practiceMs)})${node.review ? ' · review' : ''}`;
    return `<span class="rpg-tl-pip ${kind} w${node.weight}" style="left:${node.pct.toFixed(2)}%" title="${esc(tip)}"></span>`;
  }).join('');

  return `<button type="button" class="rpg-tl-row ${entry.state}${selected ? ' selected' : ''}" data-timeline-topic="${esc(entry.id)}" aria-pressed="${selected}" title="${esc(rowTitle)}">
    <span class="rpg-tl-label">
      <span class="rpg-tl-title"><i class="rpg-tl-dot ${entry.state}" aria-hidden="true"></i><strong>${esc(entry.kidLabel)}</strong></span>
      <small>${esc(entry.domain)}</small>
    </span>
    <span class="rpg-tl-track" aria-hidden="true">
      ${hasIdleTail ? `<span class="rpg-tl-bar-idle" style="left:${row.activeEndPct.toFixed(2)}%;width:${Math.max(0.4, row.barEndPct - row.activeEndPct).toFixed(2)}%"></span>` : ''}
      <span class="rpg-tl-bar ${entry.state}${row.clippedLeft ? ' clipped-left' : ''}" style="left:${row.barStartPct.toFixed(2)}%;width:${(entry.state === 'practicing' ? activeWidth : fullWidth).toFixed(2)}%"></span>
      ${dayPips}
      ${row.masteryPct !== null ? `<span class="rpg-tl-mastery-mark" style="left:${row.masteryPct.toFixed(2)}%" title="Mastered on ${esc(formatShortDay(entry.masteredDay!, today))}"></span>` : ''}
    </span>
    <span class="rpg-tl-metrics">
      <b>${entry.spanDays}d</b>
      <small>${entry.activeDays}d · ${formatCompactDuration(entry.activePracticeMs)}</small>
    </span>
    <span class="rpg-tl-sr">${statusLabel}, ${formatSpanDays(entry.spanDays)}, ${activeDaysText}, ${formatDuration(entry.activePracticeMs)} active practice.</span>
  </button>`;
}

export function renderTopicTimelineDetail(entry: TopicTimelineEntry | null, timeline: TopicTimeline): string {
  if (!entry) {
    return `<div class="rpg-tl-card"><p class="rpg-eyebrow">TOPIC DETAIL</p><p>Select any topic in the timeline to inspect its calendar span, active practice days, and day-by-day history.</p></div>`;
  }
  const isMastered = entry.state === 'mastered';
  const reviewDays = entry.days.filter(d => d.review).length;
  const startLabel = formatShortDay(entry.startedDay, timeline.today);
  const endLabel = isMastered && entry.masteredDay ? formatShortDay(entry.masteredDay, timeline.today) : 'Today';
  const spanRange = startLabel === endLabel ? startLabel : `${startLabel} to ${endLabel}`;
  const lastSeen = formatLastSeen(entry.idleDays, entry.lastAttemptDay, timeline.today);
  const capMinutes = Math.round(timeline.attemptCapMs / 60_000);
  const recentDays = [...entry.days].reverse();

  return `<div class="rpg-tl-card">
    <p class="rpg-eyebrow">${esc(entry.domain)}</p>
    <h4>${esc(entry.kidLabel)}</h4>
    <p class="rpg-tl-full-name">${esc(entry.name)}</p>
    <div class="rpg-tl-status-line">
      <span class="rpg-journal-status ${entry.state}">${isMastered ? 'Mastered' : 'Practicing'}</span>
      <span class="rpg-tl-last-seen">Last practiced: <strong>${esc(lastSeen)}</strong></span>
    </div>
    <dl class="rpg-tl-detail-grid">
      <div>
        <dt>${isMastered ? 'Time to master' : 'Time on topic'}</dt>
        <dd><b>${esc(formatSpanDays(entry.spanDays))}</b><small>${esc(spanRange)}</small></dd>
      </div>
      <div>
        <dt>Days practiced</dt>
        <dd><b>${entry.activeDays === 1 ? '1 day' : `${entry.activeDays} days`}</b><small>${reviewDays ? `+ ${reviewDays} review ${reviewDays === 1 ? 'day' : 'days'}` : (entry.activeDays ? 'logged on calendar' : 'no dated attempts')}</small></dd>
      </div>
      <div>
        <dt>Active time</dt>
        <dd><b>${esc(formatDuration(entry.activePracticeMs))}</b><small>${entry.medianSolveMs !== null ? `~${formatDuration(entry.medianSolveMs)} typical solve` : 'no timed solves yet'}</small></dd>
      </div>
      <div>
        <dt>Accuracy</dt>
        <dd><b>${entry.correct} / ${entry.attempts}</b><small>${entry.skips ? `Asked for help ${entry.skips}×` : (entry.attempts ? `${Math.round((entry.correct / entry.attempts) * 100)}% first-try` : 'No attempts yet')}</small></dd>
      </div>
    </dl>
    ${entry.cappedAttempts > 0 ? `<p class="rpg-tl-note">${entry.cappedAttempts} ${entry.cappedAttempts === 1 ? 'pause was' : 'pauses were'} capped at ${capMinutes} min so an open tab does not inflate active time.</p>` : ''}
    ${entry.incompleteHistory ? `<p class="rpg-tl-note">Includes earlier progress recorded before per-topic dates were saved.</p>` : ''}
    <div class="rpg-tl-log">
      <p class="rpg-eyebrow">PRACTICE LOG (${recentDays.length} ${recentDays.length === 1 ? 'DAY' : 'DAYS'})</p>
      ${recentDays.length ? `<ol>${recentDays.map(d => `<li>
        <span class="rpg-tl-log-day">${esc(formatShortDay(d.day, timeline.today))}${d.review ? ' <em class="rpg-tl-review-pill">Review</em>' : ''}</span>
        <span class="rpg-tl-log-stat">${d.correct}/${d.attempts} right · ${esc(formatDuration(d.practiceMs))}</span>
      </li>`).join('')}</ol>` : '<p class="rpg-tl-empty-log">No dated attempt rows logged yet for this topic.</p>'}
    </div>
  </div>`;
}

/** Full-height Topic Timeline screen (matching the Voyage Map dialog pattern). */
export function renderTopicTimelinePanel(
  profile: string,
  timeline: TopicTimeline | null,
  options: TimelineOptions,
  selectedId: string | null,
): string {
  const footer = `<footer class="rpg-tl-footer">
    <button data-action="parent">Back to the journal</button>
    <button data-action="mastery-map">Open the voyage map</button>
    <button class="rpg-primary" data-action="close">Back to adventure</button>
  </footer>`;
  const heading = `<header class="rpg-tl-heading">
    <div>
      <p class="rpg-eyebrow">PARENT JOURNAL · ${esc(profile)}</p>
      <h2 id="rpg-dialog-title">Topic timeline</h2>
    </div>
    <p>See how long he has been on each topic, which days he practiced it, and how much active time he spent.</p>
  </header>`;

  if (!timeline) {
    return `<div class="rpg-tl">${heading}<p class="rpg-journal-empty" role="status">Could not load the topic timeline. Your saved progress is unchanged. Go back to the journal and try again.</p>${footer}</div>`;
  }

  if (!timeline.topics.length) {
    return `<div class="rpg-tl">${heading}<p class="rpg-journal-empty" role="status">No topics have been started yet. Once he answers his first problem, each topic's duration and practice days will appear here.</p>${footer}</div>`;
  }

  const view = buildTimelineView(timeline, options);
  const resolvedSelectedId = view.rows.some(r => r.entry.id === selectedId)
    ? selectedId
    : (view.rows[0]?.entry.id ?? null);
  const selectedEntry = timeline.topics.find(t => t.id === resolvedSelectedId) ?? null;
  const capMinutes = Math.round(timeline.attemptCapMs / 60_000);

  const summary = `<div class="rpg-tl-summary" aria-label="Topic duration overview">
    <article>
      <b>${view.summary.practicingCount}</b>
      <span>practicing now</span>
      <small>${view.summary.longestPracticing ? `Longest: ${esc(view.summary.longestPracticing.kidLabel)} (${view.summary.longestPracticing.spanDays}d)` : 'All started topics mastered'}</small>
    </article>
    <article>
      <b>${view.summary.masteredCount}</b>
      <span>topics mastered</span>
      <small>${view.summary.medianMasteryDays !== null ? `Typical pace: ${formatSpanDays(view.summary.medianMasteryDays)}` : 'None mastered yet'}</small>
    </article>
    <article>
      <b>${esc(formatDuration(view.summary.totalPracticeMs))}</b>
      <span>active solving time</span>
      <small>Capped at ${capMinutes}m per problem</small>
    </article>
    <article>
      <b>${view.summary.totalActiveDays}</b>
      <span>days practiced</span>
      <small>${esc(formatShortDay(view.windowStart, timeline.today))} to ${view.windowEnd === timeline.today ? 'Today' : esc(formatShortDay(view.windowEnd, timeline.today))}</small>
    </article>
  </div>`;

  const countsByFilter: Record<TimelineFilter, number> = {
    all: timeline.topics.length,
    practicing: view.summary.practicingCount,
    mastered: view.summary.masteredCount,
  };

  const controls = `<div class="rpg-tl-controls" role="region" aria-label="Timeline filters">
    <div class="rpg-tl-group" role="group" aria-label="Filter by status">
      ${FILTER_OPTIONS.map(o => `<button type="button" data-timeline-filter="${o.value}" aria-pressed="${options.filter === o.value}">${o.label} <span>${countsByFilter[o.value]}</span></button>`).join('')}
    </div>
    <div class="rpg-tl-group" role="group" aria-label="Sort topics">
      ${SORT_OPTIONS.map(o => `<button type="button" data-timeline-sort="${o.value}" aria-pressed="${options.sort === o.value}">${o.label}</button>`).join('')}
    </div>
    <div class="rpg-tl-group" role="group" aria-label="Date range">
      ${WINDOW_OPTIONS.map(o => `<button type="button" data-timeline-window="${o.value}" aria-pressed="${options.window === o.value}">${o.label}</button>`).join('')}
    </div>
  </div>`;

  const gridLines = view.ticks.map(t => `<span class="rpg-tl-gridline" style="left:${t.pct.toFixed(2)}%"></span>`).join('');
  const todayRule = view.todayPct !== null ? `<span class="rpg-tl-today-line" style="left:${view.todayPct.toFixed(2)}%"></span>` : '';

  const chart = `<section class="rpg-tl-stage" aria-label="Chronological topic Gantt chart">
    <div class="rpg-tl-legend" aria-hidden="true">
      <span><i class="rpg-tl-swatch practicing"></i>Practicing</span>
      <span><i class="rpg-tl-swatch idle"></i>Open since last practice</span>
      <span><i class="rpg-tl-swatch mastered"></i>Mastered</span>
      <span><i class="rpg-tl-swatch pip"></i>Day practiced</span>
      <span><i class="rpg-tl-swatch review"></i>Spaced review</span>
    </div>
    <div class="rpg-tl-axis">
      <span class="rpg-tl-axis-label">Topic</span>
      <span class="rpg-tl-axis-ticks" aria-hidden="true">
        ${view.ticks.map(t => `<span style="left:${t.pct.toFixed(2)}%">${esc(t.label)}</span>`).join('')}
      </span>
      <span class="rpg-tl-axis-metric">Span · Time</span>
    </div>
    <div class="rpg-tl-rows-wrap">
      <div class="rpg-tl-grid-bg" aria-hidden="true">${gridLines}${todayRule}</div>
      <div class="rpg-tl-rows" role="list">
        ${view.rows.length
          ? view.rows.map(row => renderGanttRow(row, resolvedSelectedId, timeline.today)).join('')
          : `<p class="rpg-tl-no-match">No topics match this filter and time window. Try switching to “All time” or “All started”.</p>`}
      </div>
    </div>
    <p class="rpg-tl-footnote">Calendar days use ${esc(timeline.timeZone)}. Individual solve times over ${capMinutes} min are capped so an open tab does not skew totals.</p>
  </section>`;

  return `<div class="rpg-tl">
    ${heading}
    ${summary}
    ${controls}
    <div class="rpg-tl-body">
      ${chart}
      <aside class="rpg-tl-sidebar" aria-label="Selected topic details" data-timeline-detail aria-live="polite">
        ${renderTopicTimelineDetail(selectedEntry, timeline)}
      </aside>
    </div>
    ${footer}
  </div>`;
}
