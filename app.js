import { cycleShortLabel, getDisplayName, liveCountdown, noteForDisplay, projectQuota, resetTagText } from './quota.js';
import { createSampleDashboard } from './sample-data.js';

(() => {
  const $ = selector => document.querySelector(selector);
  const state = { services: [], providers: [], panelItems: [], openKey: '', installPrompt: null };
  let panelOrder = null;
  let sheetGeneration = 0;
  let ignoreClickUntil = 0;

  const els = {
    summary: $('#summary'),
    alerts: $('#alerts'),
    usageOverview: $('#usageOverview'),
    services: $('#services'),
    syncStatus: $('#syncStatus'),
    updated: $('#updatedAt'),
    resetSample: $('#resetSampleBtn'),
    refresh: $('#refreshBtn'),
    addService: $('#addServiceBtn'),
    install: $('#installBtn'),
    resetOrder: $('#resetOrderBtn'),
    toast: $('#toast'),
    serviceDialog: $('#serviceDialog'),
    serviceForm: $('#serviceForm'),
    serviceId: $('#serviceId'),
    serviceName: $('#serviceName'),
    servicePlan: $('#servicePlan'),
    serviceCategory: $('#serviceCategory'),
    serviceAmount: $('#serviceAmount'),
    serviceCurrency: $('#serviceCurrency'),
    serviceCycle: $('#serviceCycle'),
    serviceBillingDate: $('#serviceBillingDate'),
    serviceNextBillingAmount: $('#serviceNextBillingAmount'),
    servicePaymentMethod: $('#servicePaymentMethod'),
    serviceNote: $('#serviceNote'),
    serviceActive: $('#serviceActive'),
    deleteService: $('#deleteServiceBtn'),
    serviceDialogTitle: $('#serviceDialogTitle'),
    metricDialog: $('#metricDialog'),
    metricForm: $('#metricForm'),
    metricId: $('#metricId'),
    metricServiceId: $('#metricServiceId'),
    metricLabel: $('#metricLabel'),
    metricUsage: $('#metricUsage'),
    metricCycle: $('#metricCycle'),
    metricResetDate: $('#metricResetDate'),
    metricNote: $('#metricNote'),
    deleteMetric: $('#deleteMetricBtn'),
    sheet: $('#detailSheet'),
    sheetBackdrop: $('#detailSheetBackdrop'),
    sheetTitle: $('#sheetTitle'),
    sheetServiceBadge: $('#sheetServiceBadge'),
    sheetPlanTag: $('#sheetPlanTag'),
    sheetClose: $('#sheetCloseBtn'),
    sheetContent: $('#sheetContent')
  };

  const CATEGORIES = {
    development: { label: 'Coding / Agent', icon: '💻' },
    ai: { label: 'General AI', icon: '🤖' },
    design: { label: 'Creative', icon: '🎨' },
    music: { label: 'Music', icon: '🎵' },
    other: { label: 'Other', icon: '⚙️' }
  };

  function esc(value = '') {
    return String(value).replace(/[&<>'"]/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[char]));
  }

  function todayUTC() {
    const date = new Date();
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function daysUntil(date) {
    if (!date) return null;
    const [year, month, day] = date.split('-').map(Number);
    if (!year || !month || !day) return null;
    return Math.ceil((Date.UTC(year, month - 1, day) - todayUTC()) / 86400000);
  }

  function fmtDate(date) {
    if (!date) return '未設定';
    const [, month, day] = date.split('-').map(Number);
    return `${month}/${day}`;
  }

  function parseDate(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatSyncDate(value) {
    const date = parseDate(value);
    if (!date) return '';
    return `${date.toLocaleDateString('ja-JP')} ${date.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}`;
  }

  function formatSyncWithElapsed(value) {
    const date = parseDate(value);
    if (!date) return '未同期';
    const formatted = formatSyncDate(value);
    const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return `${formatted}（たった今）`;
    if (minutes < 60) return `${formatted}（約${minutes}分前）`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${formatted}（約${hours}時間前）`;
    return `${formatted}（約${Math.floor(hours / 24)}日前）`;
  }

  function fmtMoney(amount, currency, cycle) {
    if (amount == null || amount === '') return '金額未設定';
    const formatted = new Intl.NumberFormat('ja-JP', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 2
    }).format(amount);
    const suffix = cycle === 'monthly' ? '/月' : cycle === 'yearly' ? '/年' : cycle === 'weekly' ? '/週' : '';
    return `${formatted}${suffix}`;
  }

  function monthlyEquivalent(service) {
    if (service.amount == null) return null;
    const amount = Number(service.amount);
    if (!Number.isFinite(amount)) return null;
    if (service.billing_cycle === 'monthly') return amount;
    if (service.billing_cycle === 'yearly') return amount / 12;
    if (service.billing_cycle === 'weekly') return amount * 52 / 12;
    return null;
  }

  function moneyMap(items, transform = value => value) {
    const totals = {};
    for (const service of items) {
      if (service.amount == null || service.amount === '') continue;
      const amount = Number(service.amount);
      if (!Number.isFinite(amount)) continue;
      totals[service.currency] = (totals[service.currency] || 0) + transform(amount, service);
    }
    return totals;
  }

  function formatMoneyMap(totals) {
    const entries = Object.entries(totals);
    if (!entries.length) return '—';
    return entries.map(([currency, value]) => new Intl.NumberFormat('ja-JP', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0
    }).format(value)).join(' + ');
  }

  function providerForService(name = '') {
    const target = String(name).trim().toLowerCase();
    return state.providers.find(provider => (provider.service_names || []).some(alias => String(alias).toLowerCase() === target)) || null;
  }

  function sourceLabel(provider) {
    if (!provider) return '手動サンプル';
    if (provider.status === 'live-api') return '模擬 · Live';
    if (provider.status === 'browser-auto') return '模擬 · Browser';
    if (provider.status === 'manual-fallback') return '模擬 · Manual';
    return '模擬';
  }

  function sourceClass(provider) {
    if (provider?.status === 'live-api') return 'live';
    if (provider?.status === 'browser-auto') return 'browser';
    return 'manual';
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.remove('hidden');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => els.toast.classList.add('hidden'), 2200);
  }

  function loadSample() {
    const data = createSampleDashboard();
    state.services = data.services;
    state.providers = data.providers;
    state.panelItems = [];
    panelOrder = null;
  }

  function defaultOrder() {
    return state.services.flatMap(service => (service.metrics || []).map(metric => `${service.name}:${metric.label}`));
  }

  function getPanelOrder() {
    const base = defaultOrder();
    if (!panelOrder) return base;
    const known = new Set(base);
    const result = panelOrder.filter(key => known.has(key));
    for (const key of base) if (!result.includes(key)) result.push(key);
    return result;
  }

  function extractResetAt(metric) {
    if (!metric?.note) return null;
    const match = metric.note.match(/reset_at:([0-9T:.-]+Z?)/);
    if (!match) return null;
    const date = new Date(match[1]);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function displayReset(metric) {
    const quota = metric.quota;
    return {
      date: quota?.rolled ? quota.resetDate : metric.reset_date,
      days: quota?.days != null ? quota.days : metric.days
    };
  }

  function getRemainingUntilReset(metric) {
    const quota = metric.quota;
    if (quota?.stale && quota.cycle === 'rolling') return '更新待ち';
    if (quota?.stale && !quota.rolled) return '要同期（次回リセット日は不明）';
    if (quota?.rolled) {
      if (quota.days > 1) return `あと${quota.days}日（推定）`;
      if (quota.days === 1) return '明日（推定）';
      if (quota.days === 0) return '今日（推定）';
    }
    const cycle = cycleShortLabel(metric);
    const targetDate = quota ? quota.resetAt : extractResetAt(metric);
    if (targetDate) {
      const live = liveCountdown(targetDate, new Date());
      if (live) {
        if (live.expired) return 'リセット時刻到達';
        if (live.days > 1) return `${cycle ? `${cycle} ` : ''}あと${live.days}日（${live.text}）`;
        if (live.days === 1) return `${cycle ? `${cycle} ` : ''}あと1日`;
        return `${cycle ? `${cycle} ` : ''}${live.text}`;
      }
    }
    const shown = displayReset(metric);
    const dateText = shown.date ? fmtDate(shown.date) : '';
    if (shown.days != null) {
      if (shown.days > 1) return `${dateText} あと${shown.days}日`;
      if (shown.days === 1) return `${dateText} 明日`;
      if (shown.days === 0) return `${dateText} 今日`;
      if (shown.days < 0) return `${dateText} 期限超過`;
    }
    return dateText || '未設定';
  }

  function getResetDateDisplay(metric) {
    if (metric.quota?.stale && !metric.quota.rolled) {
      if (metric.quota.storedResetDate) return `${metric.quota.storedResetDate.replace(/-/g, '/')} は経過（次回不明）`;
      return '次回不明（要同期）';
    }
    const shown = displayReset(metric);
    if (!shown.date) return '未設定';
    const formatted = shown.date.replace(/-/g, '/');
    const estimate = metric.quota?.rolled ? '推定・' : '';
    if (shown.days == null) return formatted;
    if (shown.days > 1) return `${formatted}（${estimate}あと${shown.days}日）`;
    if (shown.days === 1) return `${formatted}（${estimate}明日）`;
    if (shown.days === 0) return `${formatted}（${estimate}今日）`;
    return `${formatted}（期限超過）`;
  }

  function getDetailedResetInfo(metric) {
    if (metric.quota?.stale && metric.quota.cycle === 'rolling') return '更新待ち（短い枠の次回時刻は再取得が必要）';
    if (metric.quota?.stale && !metric.quota.rolled) return '要同期（前回のリセットから周期を確定できません）';
    const targetDate = metric.quota ? metric.quota.resetAt : extractResetAt(metric);
    if (targetDate) {
      const live = liveCountdown(targetDate, new Date());
      const timeText = targetDate.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
      const dateText = `${targetDate.getMonth() + 1}/${targetDate.getDate()}`;
      if (live?.expired) return `リセット時刻到達（${timeText}）`;
      if (live) return `${dateText} ${timeText}（${live.text}）`;
    }
    if (metric.quota?.rolled && metric.quota.resetDate) {
      const shown = displayReset(metric);
      if (shown.days > 1) return `${fmtDate(shown.date)}（推定・あと${shown.days}日）`;
      if (shown.days === 1) return `${fmtDate(shown.date)}（推定・明日）`;
      if (shown.days === 0) return `${fmtDate(shown.date)}（推定・今日）`;
    }
    if (metric.days != null && metric.reset_date) {
      if (metric.days > 1) return `${fmtDate(metric.reset_date)}（あと${metric.days}日）`;
      if (metric.days === 1) return `${fmtDate(metric.reset_date)}（明日）`;
      if (metric.days === 0) return '本日中';
    }
    return '未設定';
  }

  function getCycleDisplay(metric) {
    const cycle = metric.quota?.cycle && metric.quota.cycle !== 'custom' ? metric.quota.cycle : metric.reset_cycle;
    if (cycle === 'weekly') return metric.quota?.rolled ? '週間リセット（7日周期・次回は推定）' : '週間リセット（7日周期）';
    if (cycle === 'monthly') return metric.quota?.rolled ? '月間リセット（毎月更新・次回は推定）' : '月間リセット（毎月更新）';
    if (cycle === 'daily') return metric.quota?.rolled ? '日次リセット（24時間・次回は推定）' : '日次リセット（24時間）';
    if (cycle === 'rolling') return '短時間のローリング枠（サンプル）';
    return '未設定';
  }

  function statusInfo(remaining, isNullUsage, metric = {}) {
    if (metric.quota?.stale || isNullUsage || remaining == null) return { cls: 'warn', label: '要同期' };
    if (remaining < 20) return { cls: 'danger', label: '残量少' };
    if (remaining < 50) return { cls: 'warn', label: '注意' };
    return { cls: 'good', label: '余裕あり' };
  }

  function visibleNote(metric) {
    const note = noteForDisplay(metric, metric.quota) || '';
    return note.replace(/reset_at:[0-9T:.-]+Z?/g, '').replace(/\s+/g, ' ').trim();
  }

  function sortPanelItems(items) {
    const order = getPanelOrder();
    return [...items].sort((a, b) => {
      const indexA = order.indexOf(a.itemKey);
      const indexB = order.indexOf(b.itemKey);
      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      return a.service.id - b.service.id;
    });
  }

  function movePanelOrder(itemKey, direction) {
    const order = getPanelOrder();
    const index = order.indexOf(itemKey);
    const target = direction === 'prev' ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    panelOrder = order;
    render();
    openDetailSheet(itemKey);
    toast('表示順を変更しました（この画面だけ）');
  }

  function closeDetailSheet() {
    const generation = ++sheetGeneration;
    state.openKey = '';
    els.sheet.classList.remove('open');
    els.sheetBackdrop.classList.remove('open');
    setTimeout(() => {
      if (generation !== sheetGeneration) return;
      els.sheet.classList.add('hidden');
      els.sheetBackdrop.classList.add('hidden');
    }, 220);
  }

  function openDetailSheet(itemKey) {
    const item = state.panelItems.find(entry => entry.itemKey === itemKey);
    if (!item) return;
    sheetGeneration++;
    state.openKey = itemKey;
    const { service, metric, displayName, remPct, isNullUsage, provider } = item;
    els.sheetServiceBadge.textContent = 'SAMPLE';
    els.sheetTitle.textContent = displayName;
    els.sheetPlanTag.textContent = service.plan || 'サンプル';

    const radius = 48;
    const circum = 2 * Math.PI * radius;
    const strokeOffset = isNullUsage ? circum : circum * (1 - (remPct / 100));
    const order = getPanelOrder();
    const index = order.indexOf(itemKey);
    const note = visibleNote(metric);

    els.sheetContent.innerHTML = `
      <div class="sheet-main-visual">
        <div class="sheet-gauge-box">
          <svg class="sheet-gauge-svg" viewBox="0 0 120 120" role="img" aria-label="${esc(displayName)} ${isNullUsage ? '要同期' : `残り ${Math.round(metric.remaining)}%`}">
            <circle class="sheet-gauge-track" cx="60" cy="60" r="${radius}" />
            <circle class="sheet-gauge-fill ${metric.status.cls}" cx="60" cy="60" r="${radius}"
                    stroke-dasharray="${circum.toFixed(2)}"
                    stroke-dashoffset="${strokeOffset.toFixed(2)}" />
          </svg>
          <div class="sheet-gauge-text">
            <div class="sheet-big-num">${isNullUsage ? '—' : Math.round(metric.remaining)}<small>${isNullUsage ? '' : '%'}</small></div>
            <div class="sheet-rem-caption">${isNullUsage ? '要同期' : '残り'}</div>
          </div>
        </div>
        <div class="sheet-quick-stats">
          <div class="sheet-stat-box"><span class="sheet-stat-label">残量ステータス</span><strong class="sheet-stat-val status-${metric.status.cls}">${esc(metric.status.label)}</strong></div>
          <div class="sheet-stat-box"><span class="sheet-stat-label">使用済み</span><strong class="sheet-stat-val">${isNullUsage ? '未取得' : `${Math.round(metric.pct)}%`}</strong></div>
          <div class="sheet-stat-box"><span class="sheet-stat-label">リセットまで</span><strong class="sheet-stat-val">${esc(getRemainingUntilReset(metric))}</strong></div>
        </div>
      </div>
      <div class="sheet-detail-grid">
        <div class="sheet-info-row"><span class="sheet-info-label">サービス・プラン</span><span class="sheet-info-val">${esc(service.name)}（${esc(service.plan || 'サンプル')}）</span></div>
        <div class="sheet-info-row"><span class="sheet-info-label">利用枠名</span><span class="sheet-info-val">${esc(metric.label)}</span></div>
        <div class="sheet-info-row"><span class="sheet-info-label">課金周期 / 金額</span><span class="sheet-info-val">${esc(fmtMoney(service.amount, service.currency, service.billing_cycle))}</span></div>
        <div class="sheet-info-row"><span class="sheet-info-label">リセット周期</span><span class="sheet-info-val">${esc(getCycleDisplay(metric))}</span></div>
        <div class="sheet-info-row"><span class="sheet-info-label">リセット予定日</span><span class="sheet-info-val">${esc(getResetDateDisplay(metric))}</span></div>
        <div class="sheet-info-row"><span class="sheet-info-label">リセット時期</span><span class="sheet-info-val">${esc(getDetailedResetInfo(metric))}</span></div>
        <div class="sheet-info-row"><span class="sheet-info-label">取得元</span><span class="sheet-info-val"><span class="source-badge ${sourceClass(provider)}">${esc(sourceLabel(provider))}</span></span></div>
        <div class="sheet-info-row"><span class="sheet-info-label">サンプル更新</span><span class="sheet-info-val">${esc(formatSyncWithElapsed(metric.updated_at || provider?.last_synced_at))}</span></div>
      </div>
      ${note ? `<div class="sheet-note-card"><span class="sheet-note-tag">サンプルメモ</span><p class="sheet-note-text">${esc(note)}</p></div>` : ''}
      <div class="sheet-actions">
        <div class="sheet-reorder-group">
          <button class="sheet-btn ghost sheet-move-prev" type="button" ${index > 0 ? '' : 'disabled'}>◀ 前へ</button>
          <span class="sheet-order-indicator">${index >= 0 ? index + 1 : '—'} / ${order.length}</span>
          <button class="sheet-btn ghost sheet-move-next" type="button" ${index >= 0 && index < order.length - 1 ? '' : 'disabled'}>次へ ▶</button>
        </div>
        <div class="sheet-edit-group">
          <button class="sheet-btn ghost sheet-edit-metric" type="button">枠を編集</button>
          <button class="sheet-btn ghost sheet-edit-service" type="button">契約詳細</button>
        </div>
      </div>`;

    els.sheetContent.querySelector('.sheet-move-prev')?.addEventListener('click', () => movePanelOrder(itemKey, 'prev'));
    els.sheetContent.querySelector('.sheet-move-next')?.addEventListener('click', () => movePanelOrder(itemKey, 'next'));
    els.sheetContent.querySelector('.sheet-edit-metric')?.addEventListener('click', () => {
      closeDetailSheet();
      openMetric(metric.id, service.id);
    });
    els.sheetContent.querySelector('.sheet-edit-service')?.addEventListener('click', () => {
      closeDetailSheet();
      openService(service.id);
    });

    els.sheetBackdrop.classList.remove('hidden');
    els.sheet.classList.remove('hidden');
    requestAnimationFrame(() => {
      els.sheet.classList.add('open');
      els.sheetBackdrop.classList.add('open');
    });
  }

  function renderCompactPanel(item) {
    const { service, metric, displayName, remPct, isNullUsage, itemKey } = item;
    const radius = 17;
    const circum = 2 * Math.PI * radius;
    const strokeOffset = isNullUsage ? circum : circum * (1 - (remPct / 100));
    const urgent = metric.days != null && metric.days <= 1 && !(metric.quota?.stale && !metric.quota?.rolled);
    return `
      <article class="compact-panel ${metric.status.cls}" data-item-key="${esc(itemKey)}" tabindex="0" role="button" aria-label="${esc(displayName)} 残り${isNullUsage ? metric.status.label : `${Math.round(metric.remaining)}%`}">
        <div class="compact-panel-head">
          <span class="compact-metric-name" title="${esc(service.name)} — ${esc(metric.label)}">${esc(displayName)}</span>
          <span class="compact-reset-tag ${metric.quota?.rolled ? 'estimated' : ''} ${urgent ? 'urgent' : ''}">${esc(resetTagText(metric, metric.quota, new Date()))}</span>
        </div>
        <div class="compact-panel-body">
          <div class="compact-ring-box">
            <svg class="compact-ring-svg" viewBox="0 0 44 44" aria-hidden="true">
              <circle class="compact-ring-track" cx="22" cy="22" r="${radius}" />
              <circle class="compact-ring-fill ${metric.status.cls}" cx="22" cy="22" r="${radius}"
                      stroke-dasharray="${circum.toFixed(2)}"
                      stroke-dashoffset="${strokeOffset.toFixed(2)}" />
            </svg>
            <div class="compact-ring-center">
              ${isNullUsage ? '<span class="compact-ring-null">—</span>' : `<span class="compact-ring-num">${Math.round(metric.remaining)}</span><small class="compact-ring-unit">%</small>`}
            </div>
          </div>
          <div class="compact-panel-meta">
            <span class="compact-rem-word">${isNullUsage ? '不明' : '残り'}</span>
            <span class="compact-status-badge ${metric.status.cls}">${esc(metric.status.label)}</span>
          </div>
        </div>
      </article>`;
  }

  function serviceCard(service) {
    const provider = providerForService(service.name);
    const category = CATEGORIES[service.category] || { label: service.category || 'other', icon: '⚙️' };
    const monthly = monthlyEquivalent(service);
    const nextAmount = service.next_billing_amount == null
      ? '未設定'
      : new Intl.NumberFormat('ja-JP', { style: 'currency', currency: service.currency || 'USD', maximumFractionDigits: 2 }).format(service.next_billing_amount);
    return `<article class="service-card" data-service-id="${service.id}">
      <div class="service-head">
        <div class="service-title-box">
          <div class="service-title-line">
            <h3>${esc(service.name)}</h3>
            <span class="plan-chip">${esc(service.plan || 'サンプル')}</span>
          </div>
          <div class="service-badge-line">
            <span class="category-chip">${category.icon} ${esc(category.label)}</span>
            <span class="source-badge ${sourceClass(provider)}">${esc(sourceLabel(provider))}</span>
            ${service.metrics?.length ? '<span class="meter-connected-badge">ゲージ連携中</span>' : ''}
          </div>
        </div>
        <div class="billing">
          <strong>${esc(fmtMoney(service.amount, service.currency, service.billing_cycle))}</strong>
          <small>${service.next_billing_date ? `次回 ${esc(fmtDate(service.next_billing_date))}` : '次回課金日 未設定'}</small>
        </div>
      </div>
      <details class="detail-toggle">
        <summary>契約詳細・編集</summary>
        <div class="detail-body">
          <div class="contract-grid">
            <div><span>次回請求額</span><strong>${esc(nextAmount)}</strong></div>
            <div><span>月額換算</span><strong>${monthly != null ? esc(new Intl.NumberFormat('ja-JP', { style: 'currency', currency: service.currency || 'USD', maximumFractionDigits: 2 }).format(monthly)) : '—'}</strong></div>
            <div><span>支払い方法</span><strong>${esc(service.payment_method || '未設定')}</strong></div>
            <div><span>ステータス</span><strong>${service.active ? '有効' : '停止中'}</strong></div>
          </div>
          ${service.note ? `<div class="service-note-box">${esc(service.note)}</div>` : ''}
          <div class="service-actions">
            <button class="ghost service-edit" data-service-id="${service.id}" type="button">契約を編集</button>
            <button class="ghost metric-add" data-service-id="${service.id}" type="button">＋ ゲージ項目を追加</button>
          </div>
        </div>
      </details>
    </article>`;
  }

  function renderServices() {
    const order = ['development', 'ai', 'design', 'music', 'other'];
    const grouped = Object.fromEntries(order.map(category => [category, []]));
    for (const service of state.services) {
      const category = grouped[service.category] ? service.category : 'other';
      grouped[category].push(service);
    }
    const html = order.filter(category => grouped[category].length).map(category => {
      const info = CATEGORIES[category] || { label: category, icon: '📁' };
      return `<div class="category-block">
        <div class="category-heading"><span class="category-icon">${info.icon}</span><span class="category-name">${esc(info.label)}</span><span class="category-pill">${grouped[category].length}</span></div>
        <div class="category-cards-grid">${grouped[category].map(serviceCard).join('')}</div>
      </div>`;
    }).join('');
    els.services.innerHTML = html || '<div class="empty">まだサービスがありません。</div>';
  }

  function renderSyncStatus() {
    if (!state.providers.length) {
      els.syncStatus.innerHTML = '<div class="sync-note">模擬コネクタはありません。</div>';
      return;
    }
    els.syncStatus.innerHTML = state.providers.map(provider => `
      <article class="sync-card">
        <div class="sync-card-head"><strong>${esc(provider.label)}</strong><span class="source-badge ${sourceClass(provider)}">${esc(sourceLabel(provider))}</span></div>
        <p>${esc(provider.note || '')}</p>
        ${provider.last_synced_at ? `<div class="sync-card-foot"><span class="sync-last-time">模擬同期: ${esc(formatSyncDate(provider.last_synced_at))}</span></div>` : ''}
      </article>`).join('');
  }

  function render() {
    const active = state.services.filter(service => service.active);
    const panelItems = [];
    for (const service of active) {
      for (const metric of service.metrics || []) {
        const quota = projectQuota(metric, new Date());
        const isNullUsage = metric.usage_percent == null || quota.stale;
        const pct = isNullUsage ? 0 : Math.max(0, Math.min(100, Number(metric.usage_percent) || 0));
        const remaining = isNullUsage ? null : Math.max(0, 100 - pct);
        const view = {
          ...metric,
          quota,
          pct,
          remaining,
          days: quota.days != null ? quota.days : daysUntil(metric.reset_date),
          status: statusInfo(remaining, isNullUsage, { ...metric, quota })
        };
        panelItems.push({
          service,
          metric: view,
          displayName: getDisplayName(service, metric),
          remPct: remaining == null ? 0 : remaining,
          isNullUsage,
          itemKey: `${service.name}:${metric.label}`,
          provider: providerForService(service.name)
        });
      }
    }
    state.panelItems = panelItems;
    const ordered = sortPanelItems(panelItems);
    const valid = panelItems.filter(item => !item.isNullUsage);
    const low = valid.filter(item => item.metric.remaining < 20);
    const caution = valid.filter(item => item.metric.remaining >= 20 && item.metric.remaining < 50);
    const stale = panelItems.filter(item => item.metric.quota?.stale);
    const upcoming = panelItems
      .filter(item => item.metric.reset_date && item.metric.days != null && item.metric.days >= 0 && !item.metric.quota?.stale)
      .sort((a, b) => a.metric.days - b.metric.days);
    const monthlyTotals = moneyMap(active.filter(service => service.billing_cycle === 'monthly'));
    const yearlyMonthlyTotals = moneyMap(active.filter(service => service.billing_cycle === 'yearly'), value => value / 12);
    const next = upcoming[0];

    els.summary.innerHTML = `
      <article class="summary-card"><div class="label">月額固定費</div><div class="value">${esc(formatMoneyMap(monthlyTotals))}</div><div class="sub">サンプルの月額だけを合計</div></article>
      <article class="summary-card"><div class="label">年額 → 月換算</div><div class="value">${esc(formatMoneyMap(yearlyMonthlyTotals))}</div><div class="sub">サンプルの年額を12分割</div></article>
      <article class="summary-card"><div class="label">登録サービス</div><div class="value">${active.length} <small>サービス</small></div><div class="sub">サンプル ${panelItems.length} 枠</div></article>
      <article class="summary-card ${low.length ? 'summary-warning' : (caution.length ? 'summary-caution' : '')}"><div class="label">残量アラート</div><div class="value">${low.length ? `${low.length}件 警告` : (caution.length ? `${caution.length}件 注意` : '正常')}</div><div class="sub">${low.length ? '残量20%未満の枠あり' : (caution.length ? '残量50%未満の枠あり' : (next ? `${esc(next.displayName)} あと${next.metric.days}日` : '全枠余裕あり'))}</div></article>`;

    const alerts = [];
    if (stale.length) alerts.push(`リセット後に未更新: ${stale.slice(0, 3).map(item => item.displayName).join('、')}（残量は不明）`);
    low.forEach(item => alerts.push(`${item.displayName}: 残り ${Math.round(item.metric.remaining)}%（警告）`));
    caution.forEach(item => alerts.push(`${item.displayName}: 残り ${Math.round(item.metric.remaining)}%（注意）`));
    upcoming.filter(item => item.metric.days <= 3).forEach(item => {
      alerts.push(`${item.displayName}: ${item.metric.days === 0 ? '今日' : `あと${item.metric.days}日`}でリセット`);
    });
    els.alerts.innerHTML = alerts.slice(0, 5).map(alert => `<div class="alert warn">⚠ ${esc(alert)}</div>`).join('');
    els.usageOverview.innerHTML = ordered.length ? ordered.map(renderCompactPanel).join('') : '<div class="empty">残量メーターはまだありません。</div>';
    renderServices();
    renderSyncStatus();
    const latest = state.providers.reduce((max, provider) => {
      const time = parseDate(provider.last_synced_at)?.getTime() || 0;
      return Math.max(max, time);
    }, 0);
    els.updated.textContent = latest
      ? `模擬同期 ${new Date(latest).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}`
      : 'サンプル';
    bindCardActions();
  }

  function bindCardActions() {
    const container = els.usageOverview;
    container.querySelectorAll('.compact-panel').forEach(card => {
      const itemKey = card.dataset.itemKey;
      card.addEventListener('click', event => {
        if (Date.now() < ignoreClickUntil) {
          event.preventDefault();
          return;
        }
        openDetailSheet(itemKey);
      });
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openDetailSheet(itemKey);
        }
      });

      let isDragging = false;
      let hasMoved = false;
      let longPressTimer = null;
      let placeholder = null;
      let startX = 0;
      let startY = 0;
      let offsetX = 0;
      let offsetY = 0;

      function startDrag(clientX, clientY) {
        isDragging = true;
        card.classList.remove('is-pressing');
        card.classList.add('is-dragging');
        document.body.style.userSelect = 'none';
        placeholder = document.createElement('div');
        placeholder.className = 'compact-panel-placeholder';
        placeholder.style.height = `${card.offsetHeight}px`;
        card.parentNode.insertBefore(placeholder, card.nextSibling);
        const rect = card.getBoundingClientRect();
        offsetX = clientX - rect.left;
        offsetY = clientY - rect.top;
        card.style.position = 'fixed';
        card.style.width = `${rect.width}px`;
        card.style.height = `${rect.height}px`;
        card.style.left = `${rect.left}px`;
        card.style.top = `${rect.top}px`;
        card.style.zIndex = '1000';
        card.style.pointerEvents = 'none';
        card.style.margin = '0';
      }

      function nearestCard(clientX, clientY) {
        const direct = document.elementFromPoint(clientX, clientY)?.closest('.compact-panel');
        if (direct && direct !== card) return direct;
        let closest = null;
        let min = Infinity;
        for (const panel of container.querySelectorAll('.compact-panel:not(.is-dragging)')) {
          const rect = panel.getBoundingClientRect();
          const distance = Math.hypot(clientX - (rect.left + rect.width / 2), clientY - (rect.top + rect.height / 2));
          if (distance < min && distance < 160) {
            min = distance;
            closest = panel;
          }
        }
        return closest;
      }

      function moveDrag(clientX, clientY) {
        if (!isDragging) return;
        card.style.left = `${clientX - offsetX}px`;
        card.style.top = `${clientY - offsetY}px`;
        const target = nearestCard(clientX, clientY);
        if (!target || !placeholder) return;
        const rect = target.getBoundingClientRect();
        const after = clientY > rect.top + rect.height / 2 + 8 || (clientY >= rect.top + rect.height / 2 - 8 && clientX > rect.left + rect.width / 2);
        if (after) {
          if (target.nextSibling !== placeholder) container.insertBefore(placeholder, target.nextSibling);
        } else if (target !== placeholder) {
          container.insertBefore(placeholder, target);
        }
      }

      function endDrag() {
        document.body.style.userSelect = '';
        if (longPressTimer) clearTimeout(longPressTimer);
        card.classList.remove('is-pressing');
        if (hasMoved || isDragging) ignoreClickUntil = Date.now() + 400;
        if (!isDragging) return;
        isDragging = false;
        card.classList.remove('is-dragging');
        card.style.position = '';
        card.style.width = '';
        card.style.height = '';
        card.style.left = '';
        card.style.top = '';
        card.style.zIndex = '';
        card.style.pointerEvents = '';
        card.style.margin = '';
        if (placeholder?.parentNode) {
          placeholder.parentNode.insertBefore(card, placeholder);
          placeholder.remove();
        }
        panelOrder = [...container.querySelectorAll('.compact-panel')].map(panel => panel.dataset.itemKey).filter(Boolean);
        toast('表示順を保存しました（この画面だけ）');
      }

      card.addEventListener('contextmenu', event => event.preventDefault());
      card.addEventListener('touchstart', event => {
        if (event.touches.length !== 1) return;
        const touch = event.touches[0];
        startX = touch.clientX;
        startY = touch.clientY;
        hasMoved = false;
        isDragging = false;
        card.classList.add('is-pressing');
        longPressTimer = setTimeout(() => startDrag(touch.clientX, touch.clientY), 300);
      }, { passive: true });
      card.addEventListener('touchmove', event => {
        if (event.touches.length !== 1) return;
        const touch = event.touches[0];
        if (!isDragging) {
          if (Math.hypot(touch.clientX - startX, touch.clientY - startY) > 12) {
            hasMoved = true;
            clearTimeout(longPressTimer);
            card.classList.remove('is-pressing');
          }
          return;
        }
        if (event.cancelable) event.preventDefault();
        moveDrag(touch.clientX, touch.clientY);
      }, { passive: false });
      card.addEventListener('touchend', endDrag);
      card.addEventListener('touchcancel', endDrag);
      card.addEventListener('mousedown', event => {
        if (event.button !== 0) return;
        startX = event.clientX;
        startY = event.clientY;
        hasMoved = false;
        isDragging = false;
        card.classList.add('is-pressing');
        longPressTimer = setTimeout(() => startDrag(event.clientX, event.clientY), 280);
        const onMove = moveEvent => {
          if (!isDragging) {
            if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > 6) {
              hasMoved = true;
              clearTimeout(longPressTimer);
              card.classList.remove('is-pressing');
            }
            return;
          }
          moveEvent.preventDefault();
          moveDrag(moveEvent.clientX, moveEvent.clientY);
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          endDrag();
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
    });

    document.querySelectorAll('.service-edit').forEach(button => {
      button.addEventListener('click', () => openService(Number(button.dataset.serviceId)));
    });
    document.querySelectorAll('.metric-add').forEach(button => {
      button.addEventListener('click', () => openMetric(null, Number(button.dataset.serviceId)));
    });
  }

  function nextId() {
    let max = 0;
    for (const service of state.services) {
      max = Math.max(max, service.id || 0);
      for (const metric of service.metrics || []) max = Math.max(max, metric.id || 0);
    }
    return max + 1;
  }

  function openService(id = null) {
    const service = id ? state.services.find(entry => entry.id === id) : null;
    els.serviceDialogTitle.textContent = service ? '契約を編集（サンプル）' : 'サービスを追加（サンプル）';
    els.serviceId.value = service?.id || '';
    els.serviceName.value = service?.name || '';
    els.servicePlan.value = service?.plan || '';
    els.serviceCategory.value = service?.category || 'other';
    els.serviceAmount.value = service?.amount ?? '';
    els.serviceCurrency.value = service?.currency || 'USD';
    els.serviceCycle.value = service?.billing_cycle || 'none';
    els.serviceBillingDate.value = service?.next_billing_date || '';
    els.serviceNextBillingAmount.value = service?.next_billing_amount ?? '';
    els.servicePaymentMethod.value = service?.payment_method || '';
    els.serviceNote.value = service?.note || '';
    els.serviceActive.checked = service ? Boolean(service.active) : true;
    els.deleteService.classList.toggle('hidden', !service);
    els.serviceDialog.showModal();
  }

  function openMetric(id, serviceId) {
    const service = state.services.find(entry => entry.id === serviceId);
    const metric = id ? service?.metrics?.find(entry => entry.id === id) : null;
    els.metricId.value = metric?.id || '';
    els.metricServiceId.value = serviceId;
    els.metricLabel.value = metric?.label || '';
    els.metricUsage.value = metric?.usage_percent ?? 0;
    els.metricCycle.value = metric?.reset_cycle || 'weekly';
    els.metricResetDate.value = metric?.reset_date || '';
    els.metricNote.value = visibleNote(metric || {}) || '';
    els.deleteMetric.classList.toggle('hidden', !metric);
    els.metricDialog.showModal();
  }

  function numberOrNull(value) {
    if (value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : null;
  }

  els.serviceForm.addEventListener('submit', event => {
    event.preventDefault();
    const id = Number(els.serviceId.value) || null;
    const payload = {
      name: els.serviceName.value.trim(),
      plan: els.servicePlan.value.trim() || 'Demo Plan',
      category: els.serviceCategory.value,
      amount: numberOrNull(els.serviceAmount.value),
      currency: els.serviceCurrency.value,
      billing_cycle: els.serviceCycle.value,
      next_billing_date: els.serviceBillingDate.value || null,
      next_billing_amount: numberOrNull(els.serviceNextBillingAmount.value),
      payment_method: els.servicePaymentMethod.value.trim() || null,
      note: els.serviceNote.value.trim() || null,
      active: els.serviceActive.checked
    };
    if (!payload.name) return;
    if (id) {
      const service = state.services.find(entry => entry.id === id);
      if (service) Object.assign(service, payload);
    } else {
      state.services.push({ ...payload, id: nextId(), metrics: [] });
    }
    els.serviceDialog.close();
    render();
    toast('この画面の中だけで保存しました（サンプル）');
  });

  els.deleteService.addEventListener('click', () => {
    const id = Number(els.serviceId.value);
    if (!id || !confirm('このサンプル項目を画面から消しますか？再読み込みで元に戻ります。')) return;
    state.services = state.services.filter(service => service.id !== id);
    els.serviceDialog.close();
    render();
    toast('サンプルから外しました');
  });

  els.metricForm.addEventListener('submit', event => {
    event.preventDefault();
    const service = state.services.find(entry => entry.id === Number(els.metricServiceId.value));
    if (!service) return;
    const id = Number(els.metricId.value) || null;
    const usage = Number(els.metricUsage.value);
    if (!els.metricLabel.value.trim() || !Number.isFinite(usage) || usage < 0 || usage > 100) {
      toast('使用率は 0 から 100 のサンプル値にしてください');
      return;
    }
    const previous = id ? service.metrics.find(metric => metric.id === id) : null;
    let note = els.metricNote.value.trim();
    const cycle = els.metricCycle.value;
    if (cycle === 'rolling') {
      const kept = previous?.note?.match(/reset_at:[0-9T:.-]+Z?/);
      const stamp = kept ? kept[0] : `reset_at:${new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString()}`;
      note = `${note} ${stamp}`.trim();
    }
    const payload = {
      label: els.metricLabel.value.trim(),
      usage_percent: usage,
      reset_cycle: cycle,
      reset_date: els.metricResetDate.value || null,
      note: note || null,
      updated_at: new Date().toISOString()
    };
    if (previous) Object.assign(previous, payload);
    else service.metrics.push({ ...payload, id: nextId() });
    els.metricDialog.close();
    render();
    toast('この画面の中だけで保存しました（サンプル）');
  });

  els.deleteMetric.addEventListener('click', () => {
    const id = Number(els.metricId.value);
    const service = state.services.find(entry => entry.id === Number(els.metricServiceId.value));
    if (!id || !service || !confirm('このサンプル枠を画面から消しますか？再読み込みで元に戻ります。')) return;
    service.metrics = service.metrics.filter(metric => metric.id !== id);
    els.metricDialog.close();
    render();
    toast('サンプルから外しました');
  });

  document.querySelectorAll('[data-close]').forEach(button => {
    button.addEventListener('click', () => document.getElementById(button.dataset.close)?.close());
  });

  els.resetSample.addEventListener('click', () => {
    loadSample();
    closeDetailSheet();
    render();
    toast('架空のサンプルデータに戻しました');
  });
  els.refresh.addEventListener('click', () => {
    render();
    toast('サンプル表示を更新しました');
  });
  els.addService.addEventListener('click', () => openService());
  els.resetOrder.addEventListener('click', () => {
    panelOrder = null;
    render();
    toast('表示順を初期状態に戻しました');
  });
  els.sheetClose.addEventListener('click', closeDetailSheet);
  els.sheetBackdrop.addEventListener('click', closeDetailSheet);
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !els.sheet.classList.contains('hidden')) closeDetailSheet();
  });

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    state.installPrompt = event;
    els.install.classList.remove('hidden');
  });
  els.install.addEventListener('click', async () => {
    if (!state.installPrompt) return;
    state.installPrompt.prompt();
    await state.installPrompt.userChoice.catch(() => {});
    state.installPrompt = null;
    els.install.classList.add('hidden');
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

  loadSample();
  render();
  setInterval(() => {
    const key = state.openKey;
    render();
    if (key) openDetailSheet(key);
  }, 60000);
})();
