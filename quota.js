/**
 * Quota window freshness for the public demo.
 *
 * Stored usage_percent belongs to the window that ends at reset_at / reset_date.
 * Once that instant has passed, the number is not the current remainder.
 * Daily, weekly, and monthly anchors roll forward to the next boundary.
 * Rolling windows do not: the next boundary is only known from a new reading.
 */

const CALENDAR_CYCLES = new Set(['daily', 'weekly', 'monthly']);

export function calendarDate(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);
  const get = type => parts.find(part => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function extractResetInstant(note) {
  if (!note) return null;
  const match = String(note).match(/reset_at:([0-9T:.-]+Z?)/);
  if (!match) return null;
  const date = new Date(match[1]);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function inferCycle(metric = {}) {
  const explicit = metric.reset_cycle;
  if (explicit === 'daily' || explicit === 'weekly' || explicit === 'monthly' || explicit === 'rolling') return explicit;
  const label = `${metric.label || ''} ${metric.metric_label || ''}`;
  if (/週間|週次|weekly/i.test(label)) return 'weekly';
  if (/月間|月次|monthly/i.test(label)) return 'monthly';
  if (/日次|\bdaily\b/i.test(label)) return 'daily';
  return 'custom';
}

export function cycleShortLabel(metric = {}) {
  const cycle = inferCycle(metric);
  if (cycle === 'rolling') return '短時間';
  if (cycle === 'weekly') return '週次';
  if (cycle === 'monthly') return '月次';
  if (cycle === 'daily') return '日次';
  return '';
}

export function rollCalendar(iso, cycle, today) {
  if (!iso || !CALENDAR_CYCLES.has(cycle) || iso >= today) {
    return { date: iso || null, latestElapsed: null, rolled: false };
  }
  const [startYear, startMonth, anchorDay] = iso.split('-').map(Number);

  if (cycle === 'daily') {
    let date = iso;
    let latestElapsed = iso;
    for (let i = 0; i < 600 && date < today; i++) {
      latestElapsed = date;
      const [y, m, d] = date.split('-').map(Number);
      date = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
    }
    return { date, latestElapsed, rolled: date !== iso };
  }

  if (cycle === 'weekly') {
    let date = iso;
    let latestElapsed = iso;
    for (let i = 0; i < 600 && date < today; i++) {
      latestElapsed = date;
      const [y, m, d] = date.split('-').map(Number);
      date = new Date(Date.UTC(y, m - 1, d + 7)).toISOString().slice(0, 10);
    }
    return { date, latestElapsed, rolled: date !== iso };
  }

  if (cycle === 'monthly') {
    let step = 0;
    let date = iso;
    let latestElapsed = iso;
    while (date < today && step < 600) {
      latestElapsed = date;
      step++;
      const targetMonthIndex = (startMonth - 1) + step;
      const targetYear = startYear + Math.floor(targetMonthIndex / 12);
      const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
      const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
      const clampedDay = Math.min(anchorDay, lastDay);
      const mm = String(normalizedMonth + 1).padStart(2, '0');
      const dd = String(clampedDay).padStart(2, '0');
      date = `${targetYear}-${mm}-${dd}`;
    }
    return { date, latestElapsed, rolled: date !== iso };
  }

  return { date: iso, latestElapsed: null, rolled: false };
}

export function rollInstant(instant, cycle, now) {
  if (!instant || !CALENDAR_CYCLES.has(cycle) || instant.getTime() > now.getTime()) {
    return { date: instant, latestElapsed: null, rolled: false };
  }

  if (cycle === 'daily') {
    let next = new Date(instant.getTime());
    let latestElapsed = new Date(instant.getTime());
    for (let i = 0; i < 600 && next.getTime() <= now.getTime(); i++) {
      latestElapsed = new Date(next.getTime());
      next.setUTCDate(next.getUTCDate() + 1);
    }
    return { date: next, latestElapsed, rolled: next.getTime() !== instant.getTime() };
  }

  if (cycle === 'weekly') {
    let next = new Date(instant.getTime());
    let latestElapsed = new Date(instant.getTime());
    for (let i = 0; i < 600 && next.getTime() <= now.getTime(); i++) {
      latestElapsed = new Date(next.getTime());
      next.setUTCDate(next.getUTCDate() + 7);
    }
    return { date: next, latestElapsed, rolled: next.getTime() !== instant.getTime() };
  }

  if (cycle === 'monthly') {
    const startYear = instant.getUTCFullYear();
    const startMonth = instant.getUTCMonth();
    const anchorDay = instant.getUTCDate();
    const hours = instant.getUTCHours();
    const minutes = instant.getUTCMinutes();
    const seconds = instant.getUTCSeconds();
    const ms = instant.getUTCMilliseconds();

    let step = 0;
    let next = instant;
    let latestElapsed = instant;
    while (next.getTime() <= now.getTime() && step < 600) {
      latestElapsed = next;
      step++;
      const targetMonthIndex = startMonth + step;
      const targetYear = startYear + Math.floor(targetMonthIndex / 12);
      const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
      const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
      const clampedDay = Math.min(anchorDay, lastDay);
      next = new Date(Date.UTC(targetYear, normalizedMonth, clampedDay, hours, minutes, seconds, ms));
    }
    return { date: next, latestElapsed, rolled: next.getTime() !== instant.getTime() };
  }

  return { date: instant, latestElapsed: null, rolled: false };
}

export function getDisplayName(s = {}, m = {}) {
  const label = (m.label || '').trim();
  const name = (s.name || '').trim();
  if (label) return label;
  return name || 'Sample';
}

function daysBetween(today, target) {
  if (!today || !target) return null;
  const [y1, m1, d1] = today.split('-').map(Number);
  const [y2, m2, d2] = target.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

function fmtMd(iso) {
  if (!iso) return '';
  const [, month, day] = iso.split('-').map(Number);
  return `${month}/${day}`;
}

export function projectQuota(metric = {}, now = new Date(), options = {}) {
  const timeZone = options.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const today = calendarDate(now, timeZone);
  const cycle = inferCycle(metric);
  const storedResetAt = extractResetInstant(metric.note);
  const storedResetDate = metric.reset_date || null;

  let resetAt = null;
  let resetDate = storedResetDate;
  let rolled = false;
  let latestElapsedAt = null;
  let latestElapsedDate = null;

  if (storedResetAt && CALENDAR_CYCLES.has(cycle)) {
    const rolledAt = rollInstant(storedResetAt, cycle, now);
    resetAt = rolledAt.date;
    resetDate = calendarDate(resetAt, timeZone);
    rolled = rolledAt.rolled;
    latestElapsedAt = rolledAt.latestElapsed;
  } else if (storedResetAt && storedResetAt.getTime() > now.getTime()) {
    resetAt = storedResetAt;
    resetDate = calendarDate(resetAt, timeZone);
  } else if (CALENDAR_CYCLES.has(cycle)) {
    const rolledDate = rollCalendar(storedResetDate, cycle, today);
    resetDate = rolledDate.date;
    rolled = rolledDate.rolled;
    latestElapsedDate = rolledDate.latestElapsed;
  }

  if (resetAt && resetAt.getTime() <= now.getTime()) resetAt = null;

  let updatedAt = null;
  if (metric.updated_at) {
    const s = String(metric.updated_at).trim();
    updatedAt = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s) ? s.replace(' ', 'T') + 'Z' : s);
    if (Number.isNaN(updatedAt.getTime())) updatedAt = null;
  }

  let ended = false;
  if (storedResetAt) {
    const isPast = storedResetAt.getTime() <= now.getTime();
    if (isPast) {
      const elapsedBoundary = latestElapsedAt || storedResetAt;
      const freshAfterReset = updatedAt ? updatedAt.getTime() > elapsedBoundary.getTime() : false;
      ended = !freshAfterReset;
    }
  } else if (storedResetDate) {
    const isPast = storedResetDate < today;
    if (isPast) {
      const elapsedBoundary = latestElapsedDate || storedResetDate;
      const updatedDay = updatedAt ? calendarDate(updatedAt, timeZone) : null;
      const freshAfterReset = updatedDay ? updatedDay >= elapsedBoundary : false;
      ended = !freshAfterReset;
    }
  }
  const hasUsage = metric.usage_percent != null && metric.usage_percent !== '';

  return {
    cycle,
    stale: Boolean(hasUsage && ended),
    rolled,
    resetDate: resetDate || null,
    resetAt,
    storedResetDate,
    days: resetDate ? daysBetween(today, resetDate) : null
  };
}

export function liveCountdown(targetDate, now = new Date()) {
  if (!targetDate) return null;
  const diffMs = targetDate.getTime() - now.getTime();
  if (diffMs <= 0) return { expired: true, text: 'リセット時刻到達', shortText: '更新待ち', days: 0, hours: 0, mins: 0 };
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / 1440);
  const hours = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;

  let text = '';
  if (days > 0) text = hours > 0 ? `${days}日${hours}時間後` : `${days}日後`;
  else if (hours > 0) text = mins > 0 ? `${hours}時間${mins}分後` : `${hours}時間後`;
  else text = `${mins}分後`;

  let shortText = '';
  if (days > 1) shortText = `あと${days}日`;
  else if (days === 1) shortText = 'あと1日';
  else if (hours > 0) shortText = `${hours}h後`;
  else shortText = `${mins}m後`;

  return { expired: false, text, shortText, days, hours, mins, totalMins };
}

export function resetTagText(metric = {}, quota = {}, now = new Date()) {
  if (quota?.stale && quota.cycle === 'rolling') return '更新待ち';
  if (quota?.stale && !quota.rolled) return '要同期';

  if (quota?.rolled && quota.resetDate) {
    const shortDate = fmtMd(quota.resetDate);
    if (quota.days > 1) return `${shortDate}・あと${quota.days}日`;
    if (quota.days === 1) return `${shortDate}・明日`;
    if (quota.days === 0) return `${shortDate}・今日`;
    return `${shortDate} 推定`;
  }

  const cycle = cycleShortLabel(metric);
  if (quota?.resetAt) {
    const live = liveCountdown(quota.resetAt, now);
    if (live) {
      if (live.expired) return '更新待ち';
      return `${cycle ? `${cycle}・` : ''}${live.shortText}`;
    }
  }

  const date = quota?.resetDate || metric.reset_date || '';
  const days = quota?.resetDate ? quota.days : null;
  const shortDate = date ? fmtMd(date) : '';
  if (days != null) {
    if (shortDate) {
      if (days > 1) return `${shortDate} (あと${days}日)`;
      if (days === 1) return `${shortDate} (明日)`;
      if (days === 0) return `${shortDate} (今日)`;
      return `${shortDate} (超過)`;
    }
    let daysStr = '';
    if (days > 1) daysStr = `あと${days}日`;
    else if (days === 1) daysStr = 'あと1日';
    else if (days === 0) daysStr = '今日';
    else daysStr = '超過';
    return `${cycle ? `${cycle}・` : ''}${daysStr}`;
  }

  if (shortDate) return `${cycle ? `${cycle}・` : ''}${shortDate}`;
  const matchRel = String(metric.note || '').match(/(\d+日\d+時間後|\d+時間\d+分後|\d+分後)/);
  if (matchRel) return `${cycle ? `${cycle}・` : ''}${matchRel[1]}`;
  return cycle || '未設定';
}

export function noteForDisplay(metric = {}, quota = {}) {
  const note = metric?.note || '';
  if (!note || !quota?.stale) return note;
  return note.replace(/残り\s*\d+(?:\.\d+)?\s*%/g, '残り不明');
}
