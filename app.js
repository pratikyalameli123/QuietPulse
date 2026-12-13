/* ==========================================================================
   FILE: app.js
   QuietPulse Read-Only Home Dashboard Controller & Config
   ========================================================================== */

/* Quick-link destination URLs (update if hosted elsewhere) */
var TODO_APP_URL = '../ChromeExt-Todoist/index.html';
var GYM_APP_URL = '../PersonalGymWebsite/index.html';

/* Monthly Heatmap classification keywords & shade level thresholds */
var HEATMAP_CONFIG = {
  keywords: {
    GATE: [
      'gate', 'toc', 'os', 'dbms', 'cn', 'coa',
      'digital', 'algorithms', 'compiler', 'discrete', 'aptitude', 'mock'
    ],
    SDE_DSA: [
      'dsa', 'leetcode', 'array', 'tree', 'graph', 'dp',
      'sde', 'backend', 'api', 'node', 'sql', 'project'
    ]
  },
  levels: {
    tasks: [
      { min: 7, level: 4 },
      { min: 5, level: 3 },
      { min: 3, level: 2 },
      { min: 1, level: 1 }
    ],
    gymAndTests: [
      { min: 3, level: 4 },
      { min: 2, level: 3 },
      { min: 1, level: 2 }
    ]
  }
};

(function () {
  'use strict';

  var L = window.DashboardLogic;
  var Sync = window.DashboardSync;
  var Demo = window.DashboardDemo;

  var THEME_STORAGE_KEY = 'dashboard.theme';
  var FOCUS_COOLDOWN_MS = 30 * 1000;
  var VISIBLE_POLL_MS = 5 * 60 * 1000;
  var TICK_RELATIVE_MS = 30 * 1000;

  var isDemoMode = new URLSearchParams(window.location.search).has('demo');

  var state = {
    todoData: null,
    gymData: null,
    lastFetchedAt: 0,
    isOffline: false,
    isSyncing: false,
    noticeText: '',
    noticeIsError: false,
    viewYear: new Date().getFullYear(),
    viewMonth: new Date().getMonth(),
    lastFocusRefreshAt: 0,
    activeTooltipCell: null
  };

  /* -------------------- DOM Refs -------------------- */

  var dom = {
    viewSignin: document.getElementById('view-signin'),
    viewLoading: document.getElementById('view-loading'),
    viewDashboard: document.getElementById('view-dashboard'),

    authThemeToggle: document.getElementById('auth-theme-toggle'),
    signinForm: document.getElementById('signin-form'),
    signinEmail: document.getElementById('signin-email'),
    signinPassword: document.getElementById('signin-password'),
    signinError: document.getElementById('signin-error'),
    signinSubmit: document.getElementById('signin-submit'),

    loadingGreeting: document.getElementById('loading-greeting'),
    loadingDate: document.getElementById('loading-date'),

    greetingTitle: document.getElementById('greeting-title'),
    greetingDate: document.getElementById('greeting-date'),
    demoBadge: document.getElementById('demo-badge'),
    syncBtn: document.getElementById('sync-btn'),
    syncLabel: document.getElementById('sync-label'),
    themeToggle: document.getElementById('theme-toggle'),
    signoutBtn: document.getElementById('signout-btn'),
    statusNotice: document.getElementById('status-notice'),

    emptyState: document.getElementById('empty-state'),
    dashboardContent: document.getElementById('dashboard-content'),

    overdueChip: document.getElementById('overdue-chip'),
    todayRatio: document.getElementById('today-ratio'),
    todayProgressTrack: document.getElementById('today-progress-track'),
    todayProgressFill: document.getElementById('today-progress-fill'),
    todayTitles: document.getElementById('today-titles'),

    focusList: document.getElementById('focus-list'),

    gymWeekCount: document.getElementById('gym-week-count'),
    gymLast: document.getElementById('gym-last'),
    gymNext: document.getElementById('gym-next'),
    gymPr: document.getElementById('gym-pr'),

    tomorrowWorkoutChip: document.getElementById('tomorrow-workout-chip'),
    tomorrowText: document.getElementById('tomorrow-text'),
    bodyweightValue: document.getElementById('bodyweight-value'),

    heatmapMonthLabel: document.getElementById('heatmap-month-label'),
    prevMonthBtn: document.getElementById('prev-month-btn'),
    nextMonthBtn: document.getElementById('next-month-btn'),
    heatmapWrapper: document.getElementById('heatmap-wrapper'),
    heatmapContainer: document.getElementById('heatmap-container'),
    heatmapPopover: document.getElementById('heatmap-popover'),
    heatmapTooltip: document.getElementById('heatmap-tooltip'),

    openTodoLink: document.getElementById('open-todo-link'),
    openGymLink: document.getElementById('open-gym-link'),
    emptyTodoLink: document.getElementById('empty-todo-link'),
    emptyGymLink: document.getElementById('empty-gym-link')
  };

  /* -------------------- Theme Controller -------------------- */

  var MOON_SVG = '<svg class="icon-18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  var SUN_SVG = '<svg class="icon-18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

  function getSavedTheme() {
    try {
      var val = localStorage.getItem(THEME_STORAGE_KEY);
      return (val === 'light' || val === 'dark') ? val : null;
    } catch (e) {
      return null;
    }
  }

  function resolveIsDark() {
    var saved = getSavedTheme();
    if (saved) return saved === 'dark';
    return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  function applyTheme(isDark) {
    document.documentElement.classList.toggle('dark', isDark);
    var slots = document.querySelectorAll('.theme-icon-slot');
    var svg = isDark ? SUN_SVG : MOON_SVG;
    for (var i = 0; i < slots.length; i++) {
      slots[i].innerHTML = svg;
    }
  }

  function toggleTheme() {
    var nextDark = !document.documentElement.classList.contains('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
    } catch (e) {}
    applyTheme(nextDark);
  }

  function bindTheme() {
    applyTheme(resolveIsDark());
    dom.themeToggle.addEventListener('click', toggleTheme);
    dom.authThemeToggle.addEventListener('click', toggleTheme);
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function (e) {
        if (!getSavedTheme()) {
          applyTheme(e.matches);
        }
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', onChange);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(onChange);
      }
    }
  }

  /* -------------------- View Switching & Header -------------------- */

  function showView(viewName) {
    dom.viewSignin.hidden = viewName !== 'signin';
    dom.viewLoading.hidden = viewName !== 'loading';
    dom.viewDashboard.hidden = viewName !== 'dashboard';
  }

  function getGreeting(now) {
    var h = (now || new Date()).getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  function renderHeader() {
    var now = new Date();
    var greeting = getGreeting(now);
    var dateText = L.formatHeaderDate(L.getTodayKey(now));

    dom.loadingGreeting.textContent = greeting;
    dom.loadingDate.textContent = dateText;
    dom.greetingTitle.textContent = greeting;
    dom.greetingDate.textContent = dateText;
    dom.demoBadge.hidden = !isDemoMode;
    dom.signoutBtn.hidden = isDemoMode || !Sync.getSession();
  }

  function formatRelativeTime(timestampMs) {
    if (!timestampMs) return 'Not synced';
    var diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
    if (diffSec < 45) return 'Synced just now';
    var mins = Math.floor(diffSec / 60);
    if (mins < 60) return 'Synced ' + mins + ' min ago';
    var hours = Math.floor(mins / 60);
    if (hours < 24) return 'Synced ' + hours + 'h ago';
    var days = Math.floor(hours / 24);
    return 'Synced ' + days + 'd ago';
  }

  function renderSyncChip() {
    dom.syncBtn.classList.toggle('is-syncing', state.isSyncing);
    if (state.isSyncing) {
      dom.syncLabel.textContent = 'Syncing...';
      return;
    }
    if (isDemoMode) {
      dom.syncLabel.textContent = 'Sample data';
      return;
    }
    if (state.isOffline) {
      dom.syncLabel.textContent = state.lastFetchedAt
        ? 'Offline · ' + formatRelativeTime(state.lastFetchedAt).replace('Synced ', '')
        : 'Offline';
      return;
    }
    dom.syncLabel.textContent = formatRelativeTime(state.lastFetchedAt);
  }

  function renderNotice() {
    if (!state.noticeText) {
      dom.statusNotice.hidden = true;
      dom.statusNotice.textContent = '';
      dom.statusNotice.classList.remove('is-error');
      return;
    }
    dom.statusNotice.textContent = state.noticeText;
    dom.statusNotice.classList.toggle('is-error', state.noticeIsError);
    dom.statusNotice.hidden = false;
  }

  /* -------------------- Summary Cards Rendering -------------------- */

  function renderTodayTasksCard(todoData, todayKey) {
    var summary = L.getTodayTasksSummary(todoData, todayKey);

    if (summary.overdueCount > 0) {
      dom.overdueChip.textContent = summary.overdueCount + ' overdue';
      dom.overdueChip.hidden = false;
    } else {
      dom.overdueChip.hidden = true;
    }

    dom.todayRatio.textContent = summary.done + ' / ' + summary.total;

    var pct = summary.total > 0 ? Math.round((summary.done / summary.total) * 100) : 0;
    dom.todayProgressFill.style.width = pct + '%';
    dom.todayProgressTrack.setAttribute('aria-valuenow', String(summary.done));
    dom.todayProgressTrack.setAttribute('aria-valuemax', String(summary.total));
    dom.todayProgressTrack.setAttribute('aria-label', summary.done + ' of ' + summary.total + ' tasks completed');

    dom.todayTitles.replaceChildren();
    if (summary.preview.length === 0) {
      var emptyLi = document.createElement('li');
      emptyLi.className = 'task-preview-item text-muted';
      emptyLi.textContent = 'No tasks scheduled today';
      dom.todayTitles.appendChild(emptyLi);
      return;
    }

    for (var i = 0; i < summary.preview.length; i++) {
      var item = summary.preview[i];
      var li = document.createElement('li');
      li.className = 'task-preview-item' + (item.done ? ' is-done' : '');
      li.textContent = item.title;
      li.title = item.title;
      dom.todayTitles.appendChild(li);
    }
  }

  function renderFocusCard(todoData, todayKey) {
    var focus = L.getTopFocusTasks(todoData, todayKey);
    dom.focusList.replaceChildren();

    if (focus.items.length === 0) {
      var emptyLi = document.createElement('li');
      emptyLi.className = 'body-sm text-muted';
      emptyLi.textContent = focus.totalFocusedCount > 0
        ? 'All focus tasks complete'
        : 'No focus tasks pinned';
      dom.focusList.appendChild(emptyLi);
      return;
    }

    for (var i = 0; i < focus.items.length; i++) {
      var li = document.createElement('li');
      li.className = 'focus-item';

      var ring = document.createElement('span');
      ring.className = 'focus-ring';
      ring.setAttribute('aria-hidden', 'true');

      var title = document.createElement('span');
      title.className = 'focus-title';
      title.textContent = focus.items[i].title;

      li.appendChild(ring);
      li.appendChild(title);
      dom.focusList.appendChild(li);
    }
  }

  function renderGymCards(gymSummary) {
    var count = gymSummary.weekCount;
    dom.gymWeekCount.textContent = count + (count === 1 ? ' workout' : ' workouts');

    if (gymSummary.lastWorkout) {
      var dStr = gymSummary.lastWorkout.date ? L.formatDayMonth(gymSummary.lastWorkout.date) : '';
      dom.gymLast.textContent = dStr
        ? gymSummary.lastWorkout.name + ' · ' + dStr
        : gymSummary.lastWorkout.name;
    } else {
      dom.gymLast.textContent = 'None yet';
    }

    if (gymSummary.nextWorkout && gymSummary.nextWorkout.name) {
      dom.gymNext.textContent = gymSummary.nextWorkout.isActive
        ? gymSummary.nextWorkout.name + ' · In progress'
        : gymSummary.nextWorkout.name;
    } else {
      dom.gymNext.textContent = '—';
    }

    if (gymSummary.latestPR) {
      var prDate = gymSummary.latestPR.date ? ' · ' + L.formatDayMonth(gymSummary.latestPR.date) : '';
      dom.gymPr.textContent = gymSummary.latestPR.exercise + ' ' + gymSummary.latestPR.detail + prDate;
    } else {
      dom.gymPr.textContent = 'None yet';
    }

    // Tomorrow's Plan card
    var tp = gymSummary.tomorrowPlan;
    if (tp.workoutName) {
      dom.tomorrowWorkoutChip.textContent = tp.workoutName;
      dom.tomorrowWorkoutChip.hidden = false;
    } else {
      dom.tomorrowWorkoutChip.hidden = true;
    }

    if (tp.text) {
      dom.tomorrowText.textContent = tp.text;
      dom.tomorrowText.classList.remove('text-muted');
    } else if (tp.workoutName) {
      dom.tomorrowText.textContent = 'Planned session: ' + tp.workoutName;
      dom.tomorrowText.classList.remove('text-muted');
    } else {
      dom.tomorrowText.textContent = 'No plan written for tomorrow';
      dom.tomorrowText.classList.add('text-muted');
    }

    if (gymSummary.latestBodyweight) {
      dom.bodyweightValue.textContent = gymSummary.latestBodyweight.weight + ' kg';
      dom.bodyweightValue.title = 'Logged ' + L.formatDayMonth(gymSummary.latestBodyweight.date);
    } else {
      dom.bodyweightValue.textContent = '—';
      dom.bodyweightValue.removeAttribute('title');
    }
  }

  /* -------------------- Heatmap Rendering & Tooltip -------------------- */

  function hidePopover() {
    dom.heatmapPopover.hidden = true;
    state.activeTooltipCell = null;
  }

  function showCellTooltip(cellBtn, tooltipText) {
    var span = document.createElement('span');
    span.className = 'label-md tabular-nums';
    span.textContent = tooltipText;
    dom.heatmapTooltip.replaceChildren(span);

    var wrapRect = dom.heatmapWrapper.getBoundingClientRect();
    var cellRect = cellBtn.getBoundingClientRect();
    var rawLeft = cellRect.left - wrapRect.left + (cellRect.width / 2);
    var minLeft = 56;
    var maxLeft = Math.max(minLeft, wrapRect.width - 56);
    var clampedLeft = Math.min(maxLeft, Math.max(minLeft, rawLeft));
    var top = cellRect.top - wrapRect.top;

    dom.heatmapPopover.textContent = tooltipText;
    dom.heatmapPopover.style.left = clampedLeft + 'px';
    dom.heatmapPopover.style.top = top + 'px';
    dom.heatmapPopover.hidden = false;
    state.activeTooltipCell = cellBtn;
  }

  function renderHeatmap() {
    var todayKey = L.getTodayKey();
    var data = L.buildMonthHeatmapData(
      state.viewYear,
      state.viewMonth,
      state.todoData,
      state.gymData,
      HEATMAP_CONFIG,
      todayKey
    );

    dom.heatmapMonthLabel.textContent = data.monthLabel;
    dom.heatmapContainer.replaceChildren();
    hidePopover();

    var defaultHint = document.createElement('span');
    defaultHint.className = 'label-md text-muted tabular-nums';
    defaultHint.textContent = 'Tap or hover a block for details';
    dom.heatmapTooltip.replaceChildren(defaultHint);

    // Day numbers header row (1, 5, 10, 15, 20, 25, 30)
    var ticksRow = document.createElement('div');
    ticksRow.className = 'hm-row';

    var leftSpacer = document.createElement('div');
    leftSpacer.setAttribute('aria-hidden', 'true');
    ticksRow.appendChild(leftSpacer);

    var ticksGrid = document.createElement('div');
    ticksGrid.className = 'hm-ticks-grid';
    ticksGrid.style.setProperty('--days', String(data.daysInMonth));

    var markers = { 1: true, 5: true, 10: true, 15: true, 20: true, 25: true, 30: true };
    for (var d = 1; d <= data.daysInMonth; d++) {
      var tick = document.createElement('span');
      tick.className = 'hm-tick tabular-nums';
      tick.textContent = markers[d] ? String(d) : '';
      ticksGrid.appendChild(tick);
    }
    ticksRow.appendChild(ticksGrid);

    var rightSpacer = document.createElement('div');
    rightSpacer.setAttribute('aria-hidden', 'true');
    ticksRow.appendChild(rightSpacer);
    dom.heatmapContainer.appendChild(ticksRow);

    // Four activity rows
    for (var r = 0; r < data.rows.length; r++) {
      var row = data.rows[r];
      var rowEl = document.createElement('div');
      rowEl.className = 'hm-row';

      var labelEl = document.createElement('span');
      labelEl.className = 'hm-label';
      labelEl.textContent = row.label;
      rowEl.appendChild(labelEl);

      var cellsGrid = document.createElement('div');
      cellsGrid.className = 'hm-cells-grid';
      cellsGrid.style.setProperty('--days', String(data.daysInMonth));

      for (var c = 0; c < row.cells.length; c++) {
        (function (cell, rowMeta) {
          var btn = document.createElement('button');
          btn.type = 'button';
          var cls = 'hm-cell hm-l' + cell.level;
          if (cell.isToday) cls += ' is-today';
          if (cell.isFuture) cls += ' is-future';
          btn.className = cls;

          var unit = cell.count === 1 ? rowMeta.unitSingular : rowMeta.unitPlural;
          var countText = cell.count === 0 ? 'No activity' : (cell.count + ' ' + unit);
          var tipText = cell.day + ' ' + data.shortMonth + ': ' + countText;

          btn.setAttribute('aria-label', rowMeta.label + ', ' + tipText);

          btn.addEventListener('mouseenter', function () {
            showCellTooltip(btn, tipText);
          });
          btn.addEventListener('focus', function () {
            showCellTooltip(btn, tipText);
          });
          btn.addEventListener('mouseleave', function () {
            if (state.activeTooltipCell === btn) hidePopover();
          });
          btn.addEventListener('blur', function () {
            if (state.activeTooltipCell === btn) hidePopover();
          });
          btn.addEventListener('click', function (e) {
            e.stopPropagation();
            showCellTooltip(btn, tipText);
          });

          cellsGrid.appendChild(btn);
        })(row.cells[c], row);
      }

      rowEl.appendChild(cellsGrid);

      var totalEl = document.createElement('span');
      totalEl.className = 'hm-total tabular-nums';
      totalEl.textContent = row.activeDays + (row.activeDays === 1 ? ' day' : ' days');
      rowEl.appendChild(totalEl);

      dom.heatmapContainer.appendChild(rowEl);
    }
  }

  /* -------------------- Full Dashboard Render -------------------- */

  function renderDashboard() {
    renderHeader();
    renderSyncChip();
    renderNotice();

    var hasTodo = L.hasTodoContent(state.todoData);
    var hasGym = L.hasGymContent(state.gymData);
    var showEmpty = !hasTodo && !hasGym && !state.noticeIsError;

    dom.emptyState.hidden = !showEmpty;
    dom.dashboardContent.hidden = showEmpty;

    if (!showEmpty) {
      var now = new Date();
      var todayKey = L.getTodayKey(now);
      renderTodayTasksCard(state.todoData, todayKey);
      renderFocusCard(state.todoData, todayKey);
      renderGymCards(L.getGymSummary(state.gymData, now));
      renderHeatmap();
    }
  }

  /* -------------------- Data Refresh Lifecycle -------------------- */

  async function refreshData(options) {
    var opts = options || {};
    if (isDemoMode) {
      state.isSyncing = true;
      renderSyncChip();
      var sample = Demo.buildDemoData(new Date());
      state.todoData = sample.todos;
      state.gymData = sample.gym;
      state.lastFetchedAt = sample.fetchedAt;
      state.isOffline = false;
      state.noticeText = '';
      state.noticeIsError = false;
      state.isSyncing = false;
      showView('dashboard');
      renderDashboard();
      return;
    }

    var session = Sync.getSession();
    if (!session) {
      showView('signin');
      return;
    }

    if (state.isSyncing) return;

    var hasRenderedData = Boolean(state.todoData || state.gymData);
    if (!hasRenderedData && !opts.silent) {
      renderHeader();
      showView('loading');
    }

    state.isSyncing = true;
    renderSyncChip();

    var result = await Sync.fetchDashboardData();
    state.isSyncing = false;

    if (result.status === 'signed_out' || result.status === 'unauthenticated') {
      Sync.signOut();
      state.todoData = null;
      state.gymData = null;
      state.lastFetchedAt = 0;
      if (result.status === 'unauthenticated') {
        dom.signinError.textContent = 'Session expired. Please sign in again.';
        dom.signinError.hidden = false;
      }
      showView('signin');
      return;
    }

    if (result.status === 'offline') {
      state.isOffline = true;
      if (result.cached) {
        state.todoData = result.cached.todos;
        state.gymData = result.cached.gym;
        state.lastFetchedAt = result.cached.fetchedAt;
        state.noticeText = 'Offline — showing last cached data.';
        state.noticeIsError = false;
      } else {
        state.noticeText = 'You are offline and no cached data is available yet.';
        state.noticeIsError = true;
      }
      showView('dashboard');
      renderDashboard();
      return;
    }

    if (result.status === 'error') {
      state.isOffline = false;
      if (result.cached && (result.cached.todos || result.cached.gym || result.cached.fetchedAt)) {
        state.todoData = result.cached.todos;
        state.gymData = result.cached.gym;
        state.lastFetchedAt = result.cached.fetchedAt;
        state.noticeText = 'Could not refresh from Supabase — showing cached data.';
        state.noticeIsError = false;
      } else {
        state.noticeText = 'Could not load dashboard data. Tap refresh to try again.';
        state.noticeIsError = true;
      }
      showView('dashboard');
      renderDashboard();
      return;
    }

    // status === 'ok' (at least one table succeeded)
    state.isOffline = false;
    state.todoData = result.todos;
    state.gymData = result.gym;
    state.lastFetchedAt = result.fetchedAt;

    if (!result.todosOk && result.gymOk) {
      state.noticeText = 'Could not refresh to-do data — showing gym data and last cached tasks.';
      state.noticeIsError = false;
    } else if (result.todosOk && !result.gymOk) {
      state.noticeText = 'Could not refresh gym data — showing to-do data and last cached gym stats.';
      state.noticeIsError = false;
    } else {
      state.noticeText = '';
      state.noticeIsError = false;
    }

    showView('dashboard');
    renderDashboard();
  }

  function refreshOnFocusWithCooldown() {
    if (isDemoMode || !Sync.getSession()) return;
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    var now = Date.now();
    if (now - state.lastFocusRefreshAt < FOCUS_COOLDOWN_MS) return;
    state.lastFocusRefreshAt = now;
    refreshData({ silent: true });
  }

  /* -------------------- Event Wiring -------------------- */

  function bindEvents() {
    dom.openTodoLink.href = TODO_APP_URL;
    dom.openGymLink.href = GYM_APP_URL;
    dom.emptyTodoLink.href = TODO_APP_URL;
    dom.emptyGymLink.href = GYM_APP_URL;

    dom.signinForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      dom.signinError.hidden = true;
      dom.signinError.textContent = '';

      var email = dom.signinEmail.value;
      var password = dom.signinPassword.value;
      dom.signinSubmit.disabled = true;
      dom.signinSubmit.querySelector('span').textContent = 'Signing in...';

      try {
        await Sync.signIn(email, password);
        dom.signinPassword.value = '';
        state.lastFocusRefreshAt = Date.now();
        await refreshData();
      } catch (err) {
        dom.signinError.textContent = (err && err.message) || 'Sign in failed.';
        dom.signinError.hidden = false;
      } finally {
        dom.signinSubmit.disabled = false;
        dom.signinSubmit.querySelector('span').textContent = 'Sign in';
      }
    });

    dom.syncBtn.addEventListener('click', function () {
      state.lastFocusRefreshAt = Date.now();
      refreshData({ silent: true });
    });

    dom.signoutBtn.addEventListener('click', function () {
      Sync.signOut();
      state.todoData = null;
      state.gymData = null;
      state.lastFetchedAt = 0;
      state.noticeText = '';
      state.noticeIsError = false;
      dom.signinError.hidden = true;
      showView('signin');
    });

    dom.prevMonthBtn.addEventListener('click', function () {
      state.viewMonth -= 1;
      if (state.viewMonth < 0) {
        state.viewMonth = 11;
        state.viewYear -= 1;
      }
      renderHeatmap();
    });

    dom.nextMonthBtn.addEventListener('click', function () {
      state.viewMonth += 1;
      if (state.viewMonth > 11) {
        state.viewMonth = 0;
        state.viewYear += 1;
      }
      renderHeatmap();
    });

    document.addEventListener('click', function () {
      if (state.activeTooltipCell) hidePopover();
    });

    window.addEventListener('focus', refreshOnFocusWithCooldown);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        refreshOnFocusWithCooldown();
      }
    });
    window.addEventListener('online', function () {
      if (!isDemoMode && Sync.getSession()) {
        refreshData({ silent: true });
      }
    });

    // Every 5 minutes while visible
    setInterval(function () {
      if (isDemoMode || !Sync.getSession()) return;
      if (document.visibilityState === 'visible') {
        refreshData({ silent: true });
      }
    }, VISIBLE_POLL_MS);

    // Keep relative "Synced X min ago" label current
    setInterval(function () {
      if (!dom.viewDashboard.hidden) {
        renderSyncChip();
      }
    }, TICK_RELATIVE_MS);
  }

  /* -------------------- Boot -------------------- */

  function init() {
    bindTheme();
    bindEvents();
    renderHeader();

    if (isDemoMode) {
      refreshData();
      return;
    }

    var session = Sync.getSession();
    if (!session) {
      showView('signin');
      return;
    }

    // Show cached data immediately if present (for offline & instant paint), then refresh
    var cached = Sync.getCachedData();
    if (cached && (cached.todos || cached.gym || cached.fetchedAt)) {
      state.todoData = cached.todos;
      state.gymData = cached.gym;
      state.lastFetchedAt = cached.fetchedAt;
      showView('dashboard');
      renderDashboard();
      state.lastFocusRefreshAt = Date.now();
      refreshData({ silent: true });
    } else {
      state.lastFocusRefreshAt = Date.now();
      refreshData();
    }
  }

  init();
})();
