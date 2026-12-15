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
    dailyTasks: [
      { min: 5, level: 4 },
      { min: 3, level: 3 },
      { min: 2, level: 2 },
      { min: 1, level: 1 }
    ],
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
  var GATE_DATE_STORAGE_KEY = 'dashboard.gateDate';
  var NUDGE_DISMISSED_STORAGE_KEY = 'dashboard.nudgeDismissed';
  var FOCUS_COOLDOWN_MS = 30 * 1000;
  var VISIBLE_POLL_MS = 5 * 60 * 1000;
  var TICK_RELATIVE_MS = 30 * 1000;

  var urlParams = new URLSearchParams(window.location.search);
  var isDemoMode = urlParams.has('demo');
  var forceReviewMode = urlParams.has('review');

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
    heatmapMode: 'month',
    yearCategory: 'gym',
    lastFocusRefreshAt: 0,
    activeTooltipCell: null,
    hasPlayedEntrance: false,
    monthSwitchTimer: null,
    rafIds: {}
  };

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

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
    gateCountdownBtn: document.getElementById('gate-countdown-btn'),
    gateDatePopover: document.getElementById('gate-date-popover'),
    gateDateInput: document.getElementById('gate-date-input'),
    gateDateSave: document.getElementById('gate-date-save'),
    gateDateClear: document.getElementById('gate-date-clear'),
    demoBadge: document.getElementById('demo-badge'),
    syncBtn: document.getElementById('sync-btn'),
    syncLabel: document.getElementById('sync-label'),
    themeToggle: document.getElementById('theme-toggle'),
    signoutBtn: document.getElementById('signout-btn'),
    statusNotice: document.getElementById('status-notice'),
    restNudge: document.getElementById('rest-nudge'),
    restNudgeText: document.getElementById('rest-nudge-text'),
    restNudgeDismiss: document.getElementById('rest-nudge-dismiss'),

    emptyState: document.getElementById('empty-state'),
    dashboardContent: document.getElementById('dashboard-content'),

    weeklyReviewSection: document.getElementById('weekly-review-section'),
    weeklyReviewGrid: document.getElementById('weekly-review-grid'),

    todaySection: document.getElementById('today-section'),
    cardTimeline: document.getElementById('card-timeline'),
    timelineList: document.getElementById('timeline-list'),
    cardTodayNote: document.getElementById('card-today-note'),
    todayNoteText: document.getElementById('today-note-text'),
    cardOverdueList: document.getElementById('card-overdue-list'),
    overdueToggleBtn: document.getElementById('overdue-toggle-btn'),
    overdueToggleLabel: document.getElementById('overdue-toggle-label'),
    overdueItemsList: document.getElementById('overdue-items-list'),
    cardRevision: document.getElementById('card-revision'),
    revisionBody: document.getElementById('revision-body'),

    weekSection: document.getElementById('week-section'),
    cardGoalRings: document.getElementById('card-goal-rings'),
    goalRingsWrap: document.getElementById('goal-rings-wrap'),
    cardWeekTrends: document.getElementById('card-week-trends'),
    weekTrendsList: document.getElementById('week-trends-list'),
    cardInsights: document.getElementById('card-insights'),
    insightsList: document.getElementById('insights-list'),

    gateSection: document.getElementById('gate-section'),
    cardSyllabus: document.getElementById('card-syllabus'),
    syllabusContent: document.getElementById('syllabus-content'),
    cardNextTest: document.getElementById('card-next-test'),
    nextTestText: document.getElementById('next-test-text'),
    cardScoreTrend: document.getElementById('card-score-trend'),
    scoreTrendContent: document.getElementById('score-trend-content'),
    cardMistakes: document.getElementById('card-mistakes'),
    mistakesContent: document.getElementById('mistakes-content'),

    plannerPrsSection: document.getElementById('planner-prs-section'),
    cardPlanner: document.getElementById('card-planner'),
    plannerList: document.getElementById('planner-list'),
    cardRecentPrs: document.getElementById('card-recent-prs'),
    recentPrsList: document.getElementById('recent-prs-list'),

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
    viewMonthBtn: document.getElementById('view-month-btn'),
    viewYearBtn: document.getElementById('view-year-btn'),
    saveHeatmapBtn: document.getElementById('save-heatmap-btn'),
    yearCategoryTabs: document.getElementById('year-category-tabs'),
    heatmapSummaryLine: document.getElementById('heatmap-summary-line'),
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

  function setSyncLabelText(nextText) {
    if (dom.syncLabel.textContent === nextText) return;
    dom.syncLabel.textContent = nextText;
    if (prefersReducedMotion()) return;
    dom.syncLabel.classList.remove('is-fading');
    void dom.syncLabel.offsetWidth;
    dom.syncLabel.classList.add('is-fading');
  }

  function renderSyncChip() {
    dom.syncBtn.classList.toggle('is-syncing', state.isSyncing);
    if (state.isSyncing) {
      setSyncLabelText('Syncing...');
      return;
    }
    if (isDemoMode) {
      setSyncLabelText('Sample data');
      return;
    }
    if (state.isOffline) {
      setSyncLabelText(state.lastFetchedAt
        ? 'Offline · ' + formatRelativeTime(state.lastFetchedAt).replace('Synced ', '')
        : 'Offline');
      return;
    }
    setSyncLabelText(formatRelativeTime(state.lastFetchedAt));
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

  function animateCount(key, targetValue, formatter, el) {
    if (state.rafIds[key]) {
      cancelAnimationFrame(state.rafIds[key]);
      state.rafIds[key] = 0;
    }
    if (prefersReducedMotion() || targetValue <= 0) {
      el.textContent = formatter(targetValue);
      return;
    }
    var duration = 380;
    var start = null;
    el.textContent = formatter(0);
    function step(ts) {
      if (start === null) start = ts;
      var elapsed = ts - start;
      var t = Math.min(1, elapsed / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      var current = Math.round(eased * targetValue);
      el.textContent = formatter(current);
      if (t < 1) {
        state.rafIds[key] = requestAnimationFrame(step);
      } else {
        el.textContent = formatter(targetValue);
        state.rafIds[key] = 0;
      }
    }
    state.rafIds[key] = requestAnimationFrame(step);
  }

  function renderTodayTasksCard(todoData, todayKey, animateEntrance) {
    var summary = L.getTodayTasksSummary(todoData, todayKey);

    if (summary.overdueCount > 0) {
      dom.overdueChip.textContent = summary.overdueCount + ' overdue';
      dom.overdueChip.hidden = false;
    } else {
      dom.overdueChip.hidden = true;
    }

    var formatRatio = function (val) { return val + ' / ' + summary.total; };
    if (animateEntrance) {
      animateCount('todayRatio', summary.done, formatRatio, dom.todayRatio);
    } else {
      dom.todayRatio.textContent = formatRatio(summary.done);
    }

    var ratio = summary.total > 0 ? Math.min(1, summary.done / summary.total) : 0;
    if (animateEntrance && !prefersReducedMotion()) {
      dom.todayProgressFill.style.setProperty('--progress', '0');
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          dom.todayProgressFill.style.setProperty('--progress', String(ratio));
        });
      });
    } else {
      dom.todayProgressFill.style.setProperty('--progress', String(ratio));
    }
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

  function renderGymCards(gymSummary, animateEntrance) {
    var count = gymSummary.weekCount;
    var formatWorkouts = function (val) {
      return val + (val === 1 ? ' workout' : ' workouts');
    };
    if (animateEntrance) {
      animateCount('gymWeekCount', count, formatWorkouts, dom.gymWeekCount);
    } else {
      dom.gymWeekCount.textContent = formatWorkouts(count);
    }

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

  var WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  var YEAR_WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  var CATEGORY_META = [
    { id: 'daily-tasks', label: 'Daily Tasks' },
    { id: 'gym', label: 'Gym' },
    { id: 'gate-tasks', label: 'GATE Tasks' },
    { id: 'gate-tests', label: 'GATE Tests' },
    { id: 'sde-dsa', label: 'SDE & DSA' }
  ];

  function formatStreakText(streakObj) {
    var curr = streakObj ? streakObj.current : 0;
    var best = streakObj ? streakObj.best : 0;
    var unit = streakObj ? streakObj.unit : 'day';
    var base = curr + '-' + unit + ' streak';
    return best > 0 ? (base + ' · best ' + best) : base;
  }

  function hidePopover() {
    dom.heatmapPopover.classList.remove('is-visible');
    dom.heatmapPopover.setAttribute('aria-hidden', 'true');
    state.activeTooltipCell = null;
  }

  function showCellTooltip(cellBtn, tooltipText) {
    var span = document.createElement('span');
    span.className = 'label-md tabular-nums';
    span.textContent = tooltipText;
    dom.heatmapTooltip.replaceChildren(span);

    dom.heatmapPopover.textContent = tooltipText;
    var wrapRect = dom.heatmapWrapper.getBoundingClientRect();
    var cellRect = cellBtn.getBoundingClientRect();
    var popWidth = dom.heatmapPopover.offsetWidth || 100;
    var halfW = popWidth / 2;

    var rawLeft = cellRect.left - wrapRect.left + (cellRect.width / 2);
    var minScreenLeft = (8 - wrapRect.left) + halfW;
    var maxScreenLeft = (window.innerWidth - 8 - wrapRect.left) - halfW;
    var clampedLeft = Math.min(maxScreenLeft, Math.max(minScreenLeft, rawLeft));
    var top = cellRect.top - wrapRect.top;

    dom.heatmapPopover.style.left = clampedLeft + 'px';
    dom.heatmapPopover.style.top = top + 'px';
    dom.heatmapPopover.setAttribute('aria-hidden', 'false');
    dom.heatmapPopover.classList.add('is-visible');
    state.activeTooltipCell = cellBtn;
  }

  function attachCellTooltipEvents(btn, tipText) {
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
  }

  function renderYearTabs() {
    dom.yearCategoryTabs.replaceChildren();
    for (var i = 0; i < CATEGORY_META.length; i++) {
      (function (cat) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.role = 'tab';
        var isActive = state.yearCategory === cat.id;
        btn.className = 'year-tab-btn' + (isActive ? ' is-active' : '');
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');

        var dot = document.createElement('span');
        dot.className = 'hm-dot hm-dot-' + cat.id;
        dot.setAttribute('aria-hidden', 'true');

        var lbl = document.createElement('span');
        lbl.textContent = cat.label;

        btn.appendChild(dot);
        btn.appendChild(lbl);
        btn.addEventListener('click', function () {
          if (state.yearCategory === cat.id) return;
          state.yearCategory = cat.id;
          renderHeatmap({ animateCells: true });
        });
        dom.yearCategoryTabs.appendChild(btn);
      })(CATEGORY_META[i]);
    }
  }

  function renderMonthHeatmap(options) {
    var opts = options || {};
    var animateCells = Boolean(opts.animateCells) && !prefersReducedMotion();
    var direction = opts.direction || '';
    var now = new Date();
    var todayKey = L.getTodayKey(now);
    var data = L.buildMonthHeatmapData(
      state.viewYear,
      state.viewMonth,
      state.todoData,
      state.gymData,
      HEATMAP_CONFIG,
      todayKey
    );
    var streaks = L.computeHeatmapStreaks(
      state.todoData,
      state.gymData,
      HEATMAP_CONFIG,
      todayKey,
      now
    );

    dom.heatmapMonthLabel.textContent = data.monthLabel;
    dom.prevMonthBtn.setAttribute('aria-label', 'Previous month');
    dom.nextMonthBtn.setAttribute('aria-label', 'Next month');
    dom.heatmapContainer.replaceChildren();
    hidePopover();

    var defaultHint = document.createElement('span');
    defaultHint.className = 'label-md text-muted tabular-nums';
    defaultHint.textContent = 'Tap or hover a block for details';
    dom.heatmapTooltip.replaceChildren(defaultHint);

    var rowsCard = document.createElement('div');
    rowsCard.className = 'hm-rows-card';
    if (direction && !prefersReducedMotion()) {
      rowsCard.classList.add(direction === 'prev' ? 'is-entering-prev' : 'is-entering-next');
    }

    for (var r = 0; r < data.rows.length; r++) {
      var row = data.rows[r];
      var rowItem = document.createElement('div');
      rowItem.className = 'hm-row-item';

      var rowHead = document.createElement('div');
      rowHead.className = 'hm-row-head';

      var titleWrap = document.createElement('div');
      titleWrap.className = 'hm-row-title';

      var dotEl = document.createElement('span');
      dotEl.className = 'hm-dot hm-dot-' + row.id;
      dotEl.setAttribute('aria-hidden', 'true');

      var labelEl = document.createElement('span');
      labelEl.className = 'hm-label';
      labelEl.textContent = row.label;

      titleWrap.appendChild(dotEl);
      titleWrap.appendChild(labelEl);

      var statsWrap = document.createElement('div');
      statsWrap.className = 'hm-row-stats';

      var totalEl = document.createElement('span');
      totalEl.className = 'hm-total tabular-nums';
      totalEl.textContent = row.activeDays + (row.activeDays === 1 ? ' day' : ' days');

      var streakObj = streaks[row.id];
      var streakEl = document.createElement('span');
      streakEl.className = 'hm-streak tabular-nums' + (streakObj && streakObj.current > 0 ? ' is-active' : '');
      streakEl.textContent = formatStreakText(streakObj);

      statsWrap.appendChild(totalEl);
      statsWrap.appendChild(streakEl);

      rowHead.appendChild(titleWrap);
      rowHead.appendChild(statsWrap);
      rowItem.appendChild(rowHead);

      var gridBlock = document.createElement('div');
      gridBlock.className = 'hm-grid-block';

      if (r === 0) {
        var weekdaysRow = document.createElement('div');
        weekdaysRow.className = 'hm-weekdays-row';
        weekdaysRow.setAttribute('aria-hidden', 'true');
        for (var wd = 0; wd < row.cells.length; wd++) {
          var wdCell = row.cells[wd];
          var dow = L.fromDateKey(wdCell.dateKey).getDay();
          var isWeekEnd = dow === 0 && wd < row.cells.length - 1;
          var tick = document.createElement('span');
          tick.className = 'hm-weekday-tick' + (isWeekEnd ? ' is-week-end' : '');
          tick.textContent = WEEKDAY_LETTERS[dow];
          weekdaysRow.appendChild(tick);
        }
        gridBlock.appendChild(weekdaysRow);
      }

      var cellsRow = document.createElement('div');
      cellsRow.className = 'hm-cells-row';

      for (var c = 0; c < row.cells.length; c++) {
        (function (cell, colIdx, rowMeta) {
          var dow = L.fromDateKey(cell.dateKey).getDay();
          var isWeekEnd = dow === 0 && colIdx < rowMeta.cells.length - 1;

          var btn = document.createElement('button');
          btn.type = 'button';
          var cls = 'hm-cell hm-l' + cell.level;
          if (isWeekEnd) cls += ' is-week-end';
          if (cell.isToday) cls += ' is-today';
          if (cell.isFuture) cls += ' is-future';
          if (animateCells) cls += ' is-pop';
          btn.className = cls;
          if (animateCells) {
            btn.style.setProperty('--col', String(colIdx));
          }

          var unit = cell.count === 1 ? rowMeta.unitSingular : rowMeta.unitPlural;
          var countText = cell.count === 0 ? 'No activity' : (cell.count + ' ' + unit);
          var tipText = cell.day + ' ' + data.shortMonth + ': ' + countText;
          btn.setAttribute('aria-label', rowMeta.label + ', ' + tipText);

          if (cell.isFuture) {
            btn.disabled = true;
            btn.tabIndex = -1;
            btn.setAttribute('aria-disabled', 'true');
          } else {
            attachCellTooltipEvents(btn, tipText);
          }

          cellsRow.appendChild(btn);
        })(row.cells[c], c, row);
      }

      gridBlock.appendChild(cellsRow);
      rowItem.appendChild(gridBlock);
      rowsCard.appendChild(rowItem);
    }

    dom.heatmapContainer.appendChild(rowsCard);

    var summary = L.getMonthSummary(data);
    if (summary) {
      var dWord = summary.activeDays === 1 ? 'active day' : 'active days';
      dom.heatmapSummaryLine.textContent = summary.activeDays + ' ' + dWord + ' · Most active weekday: ' + summary.mostActiveWeekday;
      dom.heatmapSummaryLine.hidden = false;
    } else {
      dom.heatmapSummaryLine.hidden = true;
    }
  }

  function renderYearHeatmap(options) {
    var opts = options || {};
    var animateCells = Boolean(opts.animateCells) && !prefersReducedMotion();
    var direction = opts.direction || '';
    var now = new Date();
    var todayKey = L.getTodayKey(now);

    renderYearTabs();

    var yData = L.buildYearHeatmapData(
      state.viewYear,
      state.yearCategory,
      state.todoData,
      state.gymData,
      HEATMAP_CONFIG,
      todayKey
    );
    var streaks = L.computeHeatmapStreaks(
      state.todoData,
      state.gymData,
      HEATMAP_CONFIG,
      todayKey,
      now
    );

    dom.heatmapMonthLabel.textContent = String(state.viewYear);
    dom.prevMonthBtn.setAttribute('aria-label', 'Previous year');
    dom.nextMonthBtn.setAttribute('aria-label', 'Next year');
    dom.heatmapSummaryLine.hidden = true;
    dom.heatmapContainer.replaceChildren();
    hidePopover();

    var defaultHint = document.createElement('span');
    defaultHint.className = 'label-md text-muted tabular-nums';
    defaultHint.textContent = 'Tap or hover a block for details';
    dom.heatmapTooltip.replaceChildren(defaultHint);

    var numWeeks = yData.weeks.length;
    var outerCard = document.createElement('div');
    outerCard.className = 'hm-rows-card hm-year-card';
    if (direction && !prefersReducedMotion()) {
      outerCard.classList.add(direction === 'prev' ? 'is-entering-prev' : 'is-entering-next');
    }

    // Header inside year card: category dot + label on left, total & streak on right
    var headRow = document.createElement('div');
    headRow.className = 'hm-row-head';

    var titleWrap = document.createElement('div');
    titleWrap.className = 'hm-row-title';
    var dotEl = document.createElement('span');
    dotEl.className = 'hm-dot hm-dot-' + yData.categoryId;
    dotEl.setAttribute('aria-hidden', 'true');
    var labelEl = document.createElement('span');
    labelEl.className = 'hm-label';
    labelEl.textContent = yData.label + ' · ' + yData.year;
    titleWrap.appendChild(dotEl);
    titleWrap.appendChild(labelEl);

    var statsWrap = document.createElement('div');
    statsWrap.className = 'hm-row-stats';
    var totalEl = document.createElement('span');
    totalEl.className = 'hm-total tabular-nums';
    totalEl.textContent = yData.activeDays + (yData.activeDays === 1 ? ' day' : ' days');
    var streakObj = streaks[yData.categoryId];
    var streakEl = document.createElement('span');
    streakEl.className = 'hm-streak tabular-nums' + (streakObj && streakObj.current > 0 ? ' is-active' : '');
    streakEl.textContent = formatStreakText(streakObj);
    statsWrap.appendChild(totalEl);
    statsWrap.appendChild(streakEl);

    headRow.appendChild(titleWrap);
    headRow.appendChild(statsWrap);
    outerCard.appendChild(headRow);

    // Month labels row
    var monthsRow = document.createElement('div');
    monthsRow.className = 'hm-year-months-row';
    monthsRow.setAttribute('aria-hidden', 'true');
    var mSpacer = document.createElement('span');
    monthsRow.appendChild(mSpacer);

    var monthsGrid = document.createElement('div');
    monthsGrid.className = 'hm-year-months-grid';
    monthsGrid.style.setProperty('--weeks', String(numWeeks));
    var labelByWeek = {};
    for (var ml = 0; ml < yData.monthLabels.length; ml++) {
      labelByWeek[yData.monthLabels[ml].weekIdx] = yData.monthLabels[ml].label;
    }
    for (var wk = 0; wk < numWeeks; wk++) {
      var mTick = document.createElement('span');
      mTick.className = 'hm-year-month-lbl';
      mTick.textContent = labelByWeek[wk] || '';
      monthsGrid.appendChild(mTick);
    }
    monthsRow.appendChild(monthsGrid);
    outerCard.appendChild(monthsRow);

    // Body: weekday labels + week-column grid (Monday start)
    var bodyRow = document.createElement('div');
    bodyRow.className = 'hm-year-body';

    var weekdaysCol = document.createElement('div');
    weekdaysCol.className = 'hm-year-weekdays';
    weekdaysCol.setAttribute('aria-hidden', 'true');
    for (var wd = 0; wd < 7; wd++) {
      var wLbl = document.createElement('span');
      wLbl.className = 'hm-year-wday';
      wLbl.textContent = (wd % 2 === 0) ? YEAR_WEEKDAY_LETTERS[wd] : '';
      weekdaysCol.appendChild(wLbl);
    }
    bodyRow.appendChild(weekdaysCol);

    var yearGrid = document.createElement('div');
    yearGrid.className = 'hm-year-grid';
    yearGrid.style.setProperty('--weeks', String(numWeeks));

    for (var w = 0; w < numWeeks; w++) {
      var col = yData.weeks[w];
      for (var d = 0; d < 7; d++) {
        var cell = col[d];
        if (!cell) {
          var sp = document.createElement('span');
          sp.className = 'hm-year-spacer';
          sp.setAttribute('aria-hidden', 'true');
          yearGrid.appendChild(sp);
          continue;
        }
        (function (cData, weekIdx) {
          var btn = document.createElement('button');
          btn.type = 'button';
          var cls = 'hm-year-cell hm-l' + cData.level;
          if (cData.isToday) cls += ' is-today';
          if (cData.isFuture) cls += ' is-future';
          if (animateCells) cls += ' is-pop';
          btn.className = cls;
          if (animateCells) {
            btn.style.setProperty('--col', String(weekIdx));
          }

          var unit = cData.count === 1 ? yData.unitSingular : yData.unitPlural;
          var countText = cData.count === 0 ? 'No activity' : (cData.count + ' ' + unit);
          var tipText = cData.day + ' ' + cData.shortMonth + ' ' + yData.year + ': ' + countText;
          btn.setAttribute('aria-label', yData.label + ', ' + tipText);

          if (cData.isFuture) {
            btn.disabled = true;
            btn.tabIndex = -1;
            btn.setAttribute('aria-disabled', 'true');
          } else {
            attachCellTooltipEvents(btn, tipText);
          }
          yearGrid.appendChild(btn);
        })(cell, w);
      }
    }

    bodyRow.appendChild(yearGrid);
    outerCard.appendChild(bodyRow);
    dom.heatmapContainer.appendChild(outerCard);
  }

  function renderHeatmap(options) {
    var isYear = state.heatmapMode === 'year';
    dom.viewMonthBtn.classList.toggle('is-active', !isYear);
    dom.viewMonthBtn.setAttribute('aria-selected', !isYear ? 'true' : 'false');
    dom.viewYearBtn.classList.toggle('is-active', isYear);
    dom.viewYearBtn.setAttribute('aria-selected', isYear ? 'true' : 'false');
    dom.saveHeatmapBtn.hidden = isYear;
    dom.yearCategoryTabs.hidden = !isYear;

    if (isYear) {
      renderYearHeatmap(options);
    } else {
      renderMonthHeatmap(options);
    }
  }

  function switchPeriod(delta, direction) {
    if (state.monthSwitchTimer) {
      clearTimeout(state.monthSwitchTimer);
      state.monthSwitchTimer = null;
    }

    if (state.heatmapMode === 'year') {
      state.viewYear += delta;
    } else {
      state.viewMonth += delta;
      if (state.viewMonth < 0) {
        state.viewMonth = 11;
        state.viewYear -= 1;
      } else if (state.viewMonth > 11) {
        state.viewMonth = 0;
        state.viewYear += 1;
      }
    }

    var currentCard = dom.heatmapContainer.querySelector('.hm-rows-card');
    if (!currentCard || prefersReducedMotion()) {
      renderHeatmap({ animateCells: !prefersReducedMotion(), direction: direction });
      return;
    }

    hidePopover();
    dom.heatmapMonthLabel.textContent = state.heatmapMode === 'year'
      ? String(state.viewYear)
      : L.formatMonthYear(state.viewYear, state.viewMonth);
    currentCard.classList.remove('is-entering-prev', 'is-entering-next');
    currentCard.classList.add(direction === 'prev' ? 'is-exiting-prev' : 'is-exiting-next');

    state.monthSwitchTimer = setTimeout(function () {
      state.monthSwitchTimer = null;
      renderHeatmap({ animateCells: true, direction: direction });
    }, 150);
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function saveHeatmapImage() {
    if (state.heatmapMode !== 'month') return;
    var now = new Date();
    var todayKey = L.getTodayKey(now);
    var data = L.buildMonthHeatmapData(
      state.viewYear,
      state.viewMonth,
      state.todoData,
      state.gymData,
      HEATMAP_CONFIG,
      todayKey
    );
    var streaks = L.computeHeatmapStreaks(
      state.todoData,
      state.gymData,
      HEATMAP_CONFIG,
      todayKey,
      now
    );
    var summary = L.getMonthSummary(data);

    var cs = getComputedStyle(document.documentElement);
    var tok = function (name, fallback) {
      return (cs.getPropertyValue(name) || '').trim() || fallback;
    };

    var isDark = document.documentElement.classList.contains('dark');
    var bgSurface = tok('--surface', isDark ? '#031427' : '#F8F9FF');
    var cardBg = tok('--card-bg', isDark ? '#0B1C30' : '#FFFFFF');
    var innerBg = isDark ? tok('--surface-container', '#102034') : tok('--surface-container-low', '#EFF4FF');
    var borderCol = tok('--outline-variant', isDark ? '#424654' : '#C2C6D7');
    var textMain = tok('--on-surface', isDark ? '#D3E4FE' : '#0B1C30');
    var textMuted = tok('--on-surface-variant', isDark ? '#C2C6D7' : '#424654');
    var primaryCol = tok('--primary', isDark ? '#B1C5FF' : '#0055CE');

    var levelColors = [
      tok('--heatmap-empty', isDark ? '#1B2B3F' : '#E8EEF5'),
      tok('--heatmap-l1', isDark ? '#1E4D3A' : '#CFE8D5'),
      tok('--heatmap-l2', isDark ? '#2E7D55' : '#8CC9A0'),
      tok('--heatmap-l3', isDark ? '#4CAF7A' : '#3E9E67'),
      tok('--heatmap-l4', isDark ? '#7FD6A3' : '#1F6B43')
    ];

    var dotColors = {
      'daily-tasks': tok('--dot-daily-tasks', '#0055CE'),
      'gym': tok('--dot-gym', '#3E9E67'),
      'gate-tasks': tok('--dot-gate-tasks', '#2F6FED'),
      'gate-tests': tok('--dot-gate-tests', '#6D5BD0'),
      'sde-dsa': tok('--dot-sde-dsa', '#0D9488')
    };

    var width = 880;
    var pad = 28;
    var rowHeights = data.rows.map(function (_r, idx) { return idx === 0 ? 82 : 68; });
    var innerHeight = rowHeights.reduce(function (a, b) { return a + b; }, 0);
    var headerH = 44;
    var footerH = summary ? 56 : 34;
    var height = pad * 2 + headerH + innerHeight + footerH + 20;

    var canvas = document.createElement('canvas');
    var dpr = 2;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    var ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // Background + outer card
    ctx.fillStyle = bgSurface;
    ctx.fillRect(0, 0, width, height);

    drawRoundedRect(ctx, 12, 12, width - 24, height - 24, 16);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = borderCol;
    ctx.stroke();

    // Title
    ctx.fillStyle = textMain;
    ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText('Activity', pad + 8, pad + 24);

    ctx.fillStyle = textMuted;
    ctx.font = '400 13px Inter, sans-serif';
    ctx.fillText(data.monthLabel, pad + 88, pad + 24);

    // Inner rounded card
    var innerX = pad + 8;
    var innerY = pad + headerH;
    var innerW = width - (pad + 8) * 2;
    drawRoundedRect(ctx, innerX, innerY, innerW, innerHeight, 12);
    ctx.fillStyle = innerBg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.stroke();

    var curY = innerY;
    var cellGap = 4;
    var weekGap = 8;
    var gridX = innerX + 16;
    var gridW = innerW - 32;

    for (var r = 0; r < data.rows.length; r++) {
      var row = data.rows[r];
      var rh = rowHeights[r];
      if (r > 0) {
        ctx.beginPath();
        ctx.moveTo(innerX, curY);
        ctx.lineTo(innerX + innerW, curY);
        ctx.strokeStyle = borderCol;
        ctx.globalAlpha = 0.55;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Colored dot + label
      ctx.beginPath();
      ctx.arc(gridX + 4, curY + 20, 4, 0, Math.PI * 2);
      ctx.fillStyle = dotColors[row.id] || primaryCol;
      ctx.fill();

      ctx.fillStyle = textMain;
      ctx.font = '500 13px Inter, sans-serif';
      ctx.fillText(row.label, gridX + 16, curY + 24);

      // Stats on right
      var daysTxt = row.activeDays + (row.activeDays === 1 ? ' day' : ' days');
      var streakTxt = formatStreakText(streaks[row.id]);
      ctx.font = '500 11px Inter, sans-serif';
      var streakW = ctx.measureText(streakTxt).width;
      ctx.fillStyle = (streaks[row.id] && streaks[row.id].current > 0) ? primaryCol : textMuted;
      ctx.fillText(streakTxt, gridX + gridW - streakW, curY + 24);

      ctx.font = '500 12px Inter, sans-serif';
      ctx.fillStyle = textMain;
      var daysW = ctx.measureText(daysTxt).width;
      ctx.fillText(daysTxt, gridX + gridW - streakW - 10 - daysW, curY + 24);

      // Compute cell sizes (accounting for Sunday week gaps)
      var weekBreaks = 0;
      for (var c0 = 0; c0 < row.cells.length - 1; c0++) {
        if (L.fromDateKey(row.cells[c0].dateKey).getDay() === 0) weekBreaks += 1;
      }
      var totalGapW = (row.cells.length - 1) * cellGap + weekBreaks * weekGap;
      var cellSize = Math.floor((gridW - totalGapW) / row.cells.length * 100) / 100;

      var cellY = r === 0 ? curY + 49 : curY + 35;
      var cellX = gridX;

      if (r === 0) {
        ctx.fillStyle = textMuted;
        ctx.font = '500 9px Inter, sans-serif';
        ctx.textAlign = 'center';
      }

      for (var c = 0; c < row.cells.length; c++) {
        var cell = row.cells[c];
        var dow = L.fromDateKey(cell.dateKey).getDay();
        if (r === 0) {
          ctx.fillText(WEEKDAY_LETTERS[dow], cellX + cellSize / 2, curY + 42);
        }

        ctx.save();
        if (cell.isFuture) ctx.globalAlpha = 0.3;
        drawRoundedRect(ctx, cellX, cellY, cellSize, cellSize, cellSize * 0.3);
        ctx.fillStyle = levelColors[cell.level] || levelColors[0];
        ctx.fill();
        if (cell.isToday) {
          ctx.globalAlpha = 1;
          drawRoundedRect(ctx, cellX - 1.5, cellY - 1.5, cellSize + 3, cellSize + 3, (cellSize + 3) * 0.34);
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = primaryCol;
          ctx.stroke();
        }
        ctx.restore();

        cellX += cellSize + cellGap + (dow === 0 && c < row.cells.length - 1 ? weekGap : 0);
      }
      if (r === 0) ctx.textAlign = 'left';

      curY += rh;
    }

    // Month summary + legend footer
    var footY = innerY + innerHeight + 24;
    if (summary) {
      ctx.fillStyle = textMuted;
      ctx.font = '400 12px Inter, sans-serif';
      var dWord = summary.activeDays === 1 ? 'active day' : 'active days';
      ctx.fillText(summary.activeDays + ' ' + dWord + ' · Most active weekday: ' + summary.mostActiveWeekday, innerX, footY);
      footY += 24;
    }

    // Legend on right
    var legX = innerX + innerW;
    ctx.font = '500 11px Inter, sans-serif';
    ctx.fillStyle = textMuted;
    var moreW = ctx.measureText('More').width;
    ctx.fillText('More', legX - moreW, footY);
    var lx = legX - moreW - 6;
    for (var lv = 4; lv >= 0; lv--) {
      lx -= 12;
      drawRoundedRect(ctx, lx, footY - 10, 12, 12, 3.6);
      ctx.fillStyle = levelColors[lv];
      ctx.fill();
      lx -= 4;
    }
    ctx.fillStyle = textMuted;
    var lessW = ctx.measureText('Less').width;
    ctx.fillText('Less', lx - 2 - lessW, footY);

    var fileName = 'activity-' + data.year + '-' + L.pad2(data.monthIdx + 1) + '.png';
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (!blob) return;
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      }, 'image/png');
    } else {
      var a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = fileName;
      a.click();
    }
  }

  /* -------------------- Phase 2 Section Renderers -------------------- */

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function readLocal(key) {
    try { return localStorage.getItem(key) || ''; } catch (e) { return ''; }
  }

  function writeLocal(key, val) {
    try {
      if (!val) localStorage.removeItem(key);
      else localStorage.setItem(key, val);
    } catch (e) {}
  }

  function renderGateCountdown(todayKey) {
    var saved = readLocal(GATE_DATE_STORAGE_KEY);
    if (!saved || !L.isValidDateKey(saved)) {
      dom.gateCountdownBtn.textContent = 'Set GATE date';
      dom.gateCountdownBtn.hidden = false;
      dom.gateDateInput.value = '';
      return;
    }
    dom.gateDateInput.value = saved;
    if (saved < todayKey) {
      dom.gateCountdownBtn.hidden = true;
      return;
    }
    if (saved === todayKey) {
      dom.gateCountdownBtn.textContent = 'GATE today';
    } else {
      var days = L.daysBetween(todayKey, saved);
      dom.gateCountdownBtn.textContent = 'GATE in ' + days + (days === 1 ? ' day' : ' days');
    }
    dom.gateCountdownBtn.hidden = false;
  }

  function renderRestNudge(todayKey) {
    var consecutive = L.getRestDayNudge(state.gymData, todayKey);
    var dismissedDate = readLocal(NUDGE_DISMISSED_STORAGE_KEY);
    if (consecutive >= 3 && dismissedDate !== todayKey) {
      dom.restNudgeText.textContent = consecutive + ' gym days in a row. A rest day might help.';
      dom.restNudge.hidden = false;
    } else {
      dom.restNudge.hidden = true;
    }
  }

  function renderWeeklyReview(now) {
    var isSunday = now.getDay() === 0;
    if (!isSunday && !forceReviewMode) {
      dom.weeklyReviewSection.hidden = true;
      return;
    }
    var rev = L.getWeeklyReviewSummary(state.todoData, state.gymData, HEATMAP_CONFIG, now);
    dom.weeklyReviewGrid.replaceChildren();

    var specs = [
      { label: 'Workouts', data: rev.workouts },
      { label: 'Tasks', data: rev.tasks },
      { label: 'Tests', data: rev.tests }
    ];

    for (var i = 0; i < specs.length; i++) {
      var sp = specs[i];
      var card = document.createElement('div');
      card.className = 'review-item';

      var lbl = document.createElement('span');
      lbl.className = 'label-md text-muted';
      lbl.textContent = sp.label;

      var valRow = document.createElement('div');
      valRow.className = 'review-val-row';

      var valEl = document.createElement('span');
      valEl.className = 'headline-md tabular-nums';
      valEl.textContent = String(sp.data.current);

      var trendEl = document.createElement('span');
      var dir = sp.data.dir;
      trendEl.className = 'trend-pill tabular-nums trend-' + dir;
      var arrow = dir === 'up' ? '↑' : (dir === 'down' ? '↓' : '→');
      var diff = sp.data.current - sp.data.prev;
      var diffStr = diff > 0 ? ('+' + diff) : String(diff);
      trendEl.textContent = dir === 'flat' ? (arrow + ' same') : (arrow + ' ' + diffStr);
      trendEl.setAttribute('aria-label', sp.label + ': ' + sp.data.current + ' this week vs ' + sp.data.prev + ' last week');

      valRow.appendChild(valEl);
      valRow.appendChild(trendEl);

      var sub = document.createElement('span');
      sub.className = 'label-sm text-muted tabular-nums';
      sub.textContent = 'vs ' + sp.data.prev + ' last wk';

      card.appendChild(lbl);
      card.appendChild(valRow);
      card.appendChild(sub);
      dom.weeklyReviewGrid.appendChild(card);
    }

    dom.weeklyReviewSection.hidden = false;
  }

  function renderTodayDetails(todayKey, now) {
    var visibleCount = 0;

    // 1. Timeline
    var timeline = L.getTodayTimeline(state.todoData, todayKey, now);
    dom.timelineList.replaceChildren();
    if (timeline.length > 0) {
      for (var i = 0; i < timeline.length; i++) {
        var item = timeline[i];
        var li = document.createElement('li');
        li.className = 'timeline-item' + (item.isNext ? ' is-next' : '') + (item.done ? ' is-done' : '');

        var tEl = document.createElement('span');
        tEl.className = 'timeline-time label-md tabular-nums';
        tEl.textContent = item.timeLabel;

        var titleEl = document.createElement('span');
        titleEl.className = 'timeline-title body-sm';
        titleEl.textContent = item.title;

        li.appendChild(tEl);
        li.appendChild(titleEl);
        dom.timelineList.appendChild(li);
      }
      dom.cardTimeline.hidden = false;
      visibleCount += 1;
    } else {
      dom.cardTimeline.hidden = true;
    }

    // 2. Daily note
    var note = L.getTodayNote(state.todoData, todayKey);
    if (note) {
      dom.todayNoteText.textContent = note;
      dom.cardTodayNote.hidden = false;
      visibleCount += 1;
    } else {
      dom.cardTodayNote.hidden = true;
    }

    // 3. Overdue list (expandable)
    var overdue = L.getOverdueSummary(state.todoData, todayKey);
    dom.overdueItemsList.replaceChildren();
    if (overdue.count > 0) {
      dom.overdueToggleLabel.textContent = overdue.count + ' overdue';
      var shown = overdue.items.slice(0, 20);
      for (var o = 0; o < shown.length; o++) {
        var oRow = document.createElement('li');
        oRow.className = 'overdue-item-row';

        var oTitle = document.createElement('span');
        oTitle.className = 'overdue-item-title body-sm';
        oTitle.textContent = shown[o].title;
        oTitle.title = shown[o].title;

        var oDate = document.createElement('span');
        oDate.className = 'overdue-item-date label-sm tabular-nums';
        oDate.textContent = L.formatDayMonth(shown[o].date);

        oRow.appendChild(oTitle);
        oRow.appendChild(oDate);
        dom.overdueItemsList.appendChild(oRow);
      }
      if (overdue.items.length > 20) {
        var moreLi = document.createElement('li');
        moreLi.className = 'label-sm text-muted';
        moreLi.textContent = '+' + (overdue.items.length - 20) + ' more';
        dom.overdueItemsList.appendChild(moreLi);
      }
      dom.cardOverdueList.hidden = false;
      visibleCount += 1;
    } else {
      dom.cardOverdueList.hidden = true;
      dom.overdueItemsList.hidden = true;
      dom.overdueToggleBtn.setAttribute('aria-expanded', 'false');
    }

    // 4. Revision due
    var rev = L.getRevisionDue(state.todoData, todayKey);
    dom.revisionBody.replaceChildren();
    if (rev.dueNow.length > 0 || rev.comingUp.length > 0) {
      function addRevGroup(heading, list) {
        if (list.length === 0) return;
        var grp = document.createElement('div');
        grp.className = 'revision-group';
        var h = document.createElement('span');
        h.className = 'label-sm text-muted';
        h.textContent = heading;
        grp.appendChild(h);
        for (var r = 0; r < list.length; r++) {
          var row = document.createElement('div');
          row.className = 'revision-item';
          var nm = document.createElement('span');
          nm.className = 'body-sm';
          nm.textContent = list[r].title.replace(/^Revise mistakes:\s*/i, '');
          var dt = document.createElement('span');
          dt.className = 'label-sm text-muted tabular-nums';
          dt.textContent = list[r].date === todayKey ? 'Today' : L.formatDayMonth(list[r].date);
          row.appendChild(nm);
          row.appendChild(dt);
          grp.appendChild(row);
        }
        dom.revisionBody.appendChild(grp);
      }
      addRevGroup('Due now', rev.dueNow);
      addRevGroup('Coming up', rev.comingUp);
      dom.cardRevision.hidden = false;
      visibleCount += 1;
    } else {
      dom.cardRevision.hidden = true;
    }

    dom.todaySection.hidden = visibleCount === 0;
  }

  function createGoalRingElement(centerText, titleText, subText, ratio, animateEntrance) {
    var wrap = document.createElement('div');
    wrap.className = 'ring-card-item';

    var ringBox = document.createElement('div');
    ringBox.className = 'ring-wrap';

    var r = 26;
    var circ = 2 * Math.PI * r;
    var clamped = Math.max(0, Math.min(1, ratio));
    var targetOffset = circ * (1 - clamped);

    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'ring-svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('aria-hidden', 'true');

    var track = document.createElementNS(SVG_NS, 'circle');
    track.setAttribute('class', 'ring-track');
    track.setAttribute('cx', '32');
    track.setAttribute('cy', '32');
    track.setAttribute('r', String(r));

    var prog = document.createElementNS(SVG_NS, 'circle');
    prog.setAttribute('class', 'ring-progress');
    prog.setAttribute('cx', '32');
    prog.setAttribute('cy', '32');
    prog.setAttribute('r', String(r));
    prog.setAttribute('stroke-dasharray', String(circ));

    if (animateEntrance && !prefersReducedMotion()) {
      prog.setAttribute('stroke-dashoffset', String(circ));
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          prog.setAttribute('stroke-dashoffset', String(targetOffset));
        });
      });
    } else {
      prog.setAttribute('stroke-dashoffset', String(targetOffset));
    }

    svg.appendChild(track);
    svg.appendChild(prog);

    var center = document.createElement('span');
    center.className = 'ring-center-label tabular-nums';
    center.textContent = centerText;

    ringBox.appendChild(svg);
    ringBox.appendChild(center);

    var meta = document.createElement('div');
    meta.className = 'ring-meta';
    var tEl = document.createElement('span');
    tEl.className = 'label-md';
    tEl.textContent = titleText;
    var sEl = document.createElement('span');
    sEl.className = 'label-sm text-muted tabular-nums';
    sEl.textContent = subText;
    meta.appendChild(tEl);
    meta.appendChild(sEl);

    wrap.appendChild(ringBox);
    wrap.appendChild(meta);
    return wrap;
  }

  function addDlRow(dl, label, value, valueClass) {
    var row = document.createElement('div');
    row.className = 'meta-dl-row';
    var dt = document.createElement('dt');
    dt.className = 'body-sm text-muted';
    dt.textContent = label;
    var dd = document.createElement('dd');
    dd.className = 'body-sm tabular-nums' + (valueClass ? ' ' + valueClass : '');
    dd.textContent = value;
    row.appendChild(dt);
    row.appendChild(dd);
    dl.appendChild(row);
  }

  function renderWeekSection(todayKey, now, animateEntrance) {
    var visibleCount = 0;

    // 1. Weekly goal rings
    dom.goalRingsWrap.replaceChildren();
    var gymGoal = L.getWeeklyWorkoutsDone(state.gymData, now);
    var taskGoal = L.getWeeklyTaskGoalRing(state.todoData, todayKey);
    var hasAnyRing = false;

    if (gymGoal && gymGoal.totalPlans > 0 && L.hasGymContent(state.gymData)) {
      dom.goalRingsWrap.appendChild(
        createGoalRingElement(
          gymGoal.doneCount + ' / ' + gymGoal.totalPlans,
          'Workouts',
          gymGoal.doneCount + ' of ' + gymGoal.totalPlans + ' planned',
          gymGoal.doneCount / gymGoal.totalPlans,
          animateEntrance
        )
      );
      hasAnyRing = true;
    }
    if (taskGoal && taskGoal.total > 0) {
      dom.goalRingsWrap.appendChild(
        createGoalRingElement(
          taskGoal.pct + '%',
          'Tasks',
          taskGoal.done + ' of ' + taskGoal.total,
          taskGoal.done / taskGoal.total,
          animateEntrance
        )
      );
      hasAnyRing = true;
    }

    if (hasAnyRing) {
      dom.cardGoalRings.hidden = false;
      visibleCount += 1;
    } else {
      dom.cardGoalRings.hidden = true;
    }

    // 2. Gym volume & Bodyweight trend
    dom.weekTrendsList.replaceChildren();
    var volTrend = L.getGymVolumeTrend(state.gymData, now);
    var bwTrend = L.getBodyweightTrend(state.gymData, todayKey);
    var hasTrends = L.hasGymContent(state.gymData) && (volTrend.currentVolume > 0 || volTrend.prevVolume > 0 || bwTrend);

    if (hasTrends) {
      var volDeltaText = volTrend.pctChange === null
        ? '—'
        : ((volTrend.pctChange > 0 ? '+' : '') + volTrend.pctChange + '% vs last wk');
      addDlRow(dom.weekTrendsList, 'Weekly volume', Math.round(volTrend.currentVolume).toLocaleString() + ' kg');
      addDlRow(dom.weekTrendsList, 'Volume change', volDeltaText, volTrend.pctChange !== null && volTrend.pctChange >= 0 ? 'trend-up' : (volTrend.pctChange !== null ? 'trend-down' : 'text-muted'));

      if (bwTrend) {
        addDlRow(dom.weekTrendsList, 'Bodyweight', bwTrend.latestWeight + ' kg');
        if (bwTrend.delta !== null) {
          var sign = bwTrend.delta > 0 ? '+' : '';
          addDlRow(dom.weekTrendsList, 'Change (' + bwTrend.label + ')', sign + bwTrend.delta + ' kg');
        }
      }
      dom.cardWeekTrends.hidden = false;
      visibleCount += 1;
    } else {
      dom.cardWeekTrends.hidden = true;
    }

    // 3. Best-time insight (84 days)
    var insights = L.getBestTimeInsights(state.todoData, state.gymData, HEATMAP_CONFIG, todayKey);
    dom.insightsList.replaceChildren();
    if (insights) {
      if (insights.productiveDay) {
        addDlRow(dom.insightsList, 'Most productive day', insights.productiveDay);
      }
      if (insights.leastGymDay) {
        addDlRow(dom.insightsList, 'Least gym day', insights.leastGymDay);
      }
      dom.cardInsights.hidden = false;
      visibleCount += 1;
    } else {
      dom.cardInsights.hidden = true;
    }

    dom.weekSection.hidden = visibleCount === 0;
  }

  function renderGatePrepSection(todayKey, animateEntrance) {
    var syllabus = L.getSyllabusCoverage(state.todoData);
    var nextTest = L.getNextUpcomingTest(state.todoData, todayKey);
    var scoreTrend = L.getTestScoreTrend(state.todoData);
    var mistakes = L.getMistakeSummary(state.todoData);

    var hasAnyTestSeries = Array.isArray(state.todoData && state.todoData.testSeries)
      && state.todoData.testSeries.some(function (s) { return s && Array.isArray(s.subjects) && s.subjects.length > 0; });

    if (!syllabus && !nextTest && !scoreTrend && !mistakes && !hasAnyTestSeries) {
      dom.gateSection.hidden = true;
      return;
    }
    dom.gateSection.hidden = false;

    // 1. Syllabus coverage
    dom.syllabusContent.replaceChildren();
    if (syllabus) {
      dom.syllabusContent.appendChild(
        createGoalRingElement(
          syllabus.pct + '%',
          'Completed',
          syllabus.done + ' of ' + syllabus.total + ' topics',
          syllabus.done / syllabus.total,
          animateEntrance
        )
      );
      if (syllabus.lowestSubjects.length > 0) {
        var lowList = document.createElement('div');
        lowList.className = 'syllabus-lowest';
        var subHead = document.createElement('span');
        subHead.className = 'label-sm text-muted';
        subHead.textContent = 'Lowest coverage';
        lowList.appendChild(subHead);
        for (var i = 0; i < syllabus.lowestSubjects.length; i++) {
          var sub = syllabus.lowestSubjects[i];
          var sRow = document.createElement('div');
          sRow.className = 'syllabus-sub-row';
          var nm = document.createElement('span');
          nm.className = 'body-sm';
          nm.textContent = sub.name;
          var pct = document.createElement('span');
          pct.className = 'label-sm text-muted tabular-nums';
          pct.textContent = sub.pct + '%';
          sRow.appendChild(nm);
          sRow.appendChild(pct);
          lowList.appendChild(sRow);
        }
        dom.syllabusContent.appendChild(lowList);
      }
      dom.cardSyllabus.hidden = false;
    } else {
      dom.cardSyllabus.hidden = true;
    }

    // 2. Next test
    if (nextTest) {
      var when = nextTest.daysAway === 0
        ? 'today'
        : (nextTest.daysAway === 1 ? 'tomorrow' : ('in ' + nextTest.daysAway + ' days'));
      dom.nextTestText.textContent = nextTest.name +
        (nextTest.subjectName ? (' · ' + nextTest.subjectName) : '') +
        ' · ' + when;
      dom.nextTestText.classList.remove('text-muted');
    } else {
      dom.nextTestText.textContent = 'No upcoming tests';
      dom.nextTestText.classList.add('text-muted');
    }

    // 3. Score trend (inline SVG line with dots)
    dom.scoreTrendContent.replaceChildren();
    if (scoreTrend) {
      var head = document.createElement('div');
      head.className = 'score-headline';
      var big = document.createElement('span');
      big.className = 'headline-lg tabular-nums';
      big.textContent = scoreTrend.latestPct + '%';
      var dEl = document.createElement('span');
      var dSign = scoreTrend.delta > 0 ? '+' : '';
      dEl.className = 'label-md tabular-nums ' + (scoreTrend.delta > 0 ? 'trend-up' : (scoreTrend.delta < 0 ? 'trend-down' : 'text-muted'));
      dEl.textContent = dSign + scoreTrend.delta + '% vs prev';
      head.appendChild(big);
      head.appendChild(dEl);

      var svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'score-spark-svg');
      svg.setAttribute('viewBox', '0 0 148 52');
      svg.setAttribute('aria-label', 'Last ' + scoreTrend.points.length + ' test scores trend');

      var pts = scoreTrend.points;
      var minP = Math.min.apply(null, pts.map(function (p) { return p.pct; }));
      var maxP = Math.max.apply(null, pts.map(function (p) { return p.pct; }));
      var span = Math.max(10, maxP - minP);
      var coords = [];
      for (var p = 0; p < pts.length; p++) {
        var x = pts.length === 1 ? 74 : (10 + (p / (pts.length - 1)) * 128);
        var y = 42 - ((pts[p].pct - minP) / span) * 32;
        coords.push(x.toFixed(1) + ',' + y.toFixed(1));
      }

      var line = document.createElementNS(SVG_NS, 'polyline');
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', 'var(--primary)');
      line.setAttribute('stroke-width', '2');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-linejoin', 'round');
      line.setAttribute('points', coords.join(' '));
      svg.appendChild(line);

      for (var c = 0; c < coords.length; c++) {
        var xy = coords[c].split(',');
        var dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', xy[0]);
        dot.setAttribute('cy', xy[1]);
        dot.setAttribute('r', c === coords.length - 1 ? '4' : '3');
        dot.setAttribute('fill', 'var(--primary)');
        svg.appendChild(dot);
      }

      dom.scoreTrendContent.appendChild(head);
      dom.scoreTrendContent.appendChild(svg);
      dom.cardScoreTrend.hidden = false;
    } else {
      dom.cardScoreTrend.hidden = true;
    }

    // 4. Mistake summary
    dom.mistakesContent.replaceChildren();
    if (mistakes) {
      var topLine = document.createElement('p');
      topLine.className = 'body-md';
      topLine.textContent = 'Top reason: ' + mistakes.top.label + ' (' + mistakes.top.pct + '%)';

      var bar = document.createElement('div');
      bar.className = 'mistakes-bar';
      bar.setAttribute('aria-label', 'Mistakes breakdown across last ' + mistakes.testCount + ' tests');
      for (var ms = 0; ms < mistakes.segments.length; ms++) {
        var seg = mistakes.segments[ms];
        if (seg.count <= 0) continue;
        var segEl = document.createElement('span');
        segEl.className = 'm-seg-' + seg.key;
        segEl.style.width = ((seg.count / mistakes.total) * 100) + '%';
        segEl.title = seg.label + ': ' + seg.count;
        bar.appendChild(segEl);
      }

      var leg = document.createElement('div');
      leg.className = 'mistakes-legend';
      for (var ml = 0; ml < mistakes.segments.length; ml++) {
        var item = mistakes.segments[ml];
        var lItem = document.createElement('span');
        lItem.className = 'mistakes-legend-item label-sm text-muted tabular-nums';
        var dotM = document.createElement('span');
        dotM.className = 'm-dot m-seg-' + item.key;
        var txt = document.createElement('span');
        txt.textContent = item.label + ' ' + item.pct + '%';
        lItem.appendChild(dotM);
        lItem.appendChild(txt);
        leg.appendChild(lItem);
      }

      dom.mistakesContent.appendChild(topLine);
      dom.mistakesContent.appendChild(bar);
      dom.mistakesContent.appendChild(leg);
      dom.cardMistakes.hidden = false;
    } else {
      dom.cardMistakes.hidden = true;
    }
  }

  function renderPlannerAndPRs(animateEntrance) {
    var plans = L.getPlannerProgress(state.todoData);
    var prs = L.getRecentPRs(state.gymData, 3);
    var visibleCount = 0;

    dom.plannerList.replaceChildren();
    if (plans.length > 0) {
      for (var i = 0; i < plans.length; i++) {
        (function (plan) {
          var li = document.createElement('li');
          li.className = 'planner-item';

          var head = document.createElement('div');
          head.className = 'planner-head';
          var title = document.createElement('span');
          title.className = 'body-sm';
          title.textContent = plan.title;
          var pct = document.createElement('span');
          pct.className = 'label-sm text-muted tabular-nums';
          pct.textContent = plan.pct + '% (' + plan.done + '/' + plan.total + ')';
          head.appendChild(title);
          head.appendChild(pct);

          var track = document.createElement('div');
          track.className = 'planner-track';
          var fill = document.createElement('div');
          fill.className = 'planner-fill';
          var ratio = Math.max(0, Math.min(1, plan.done / plan.total));
          if (animateEntrance && !prefersReducedMotion()) {
            fill.style.setProperty('--progress', '0');
            requestAnimationFrame(function () {
              requestAnimationFrame(function () {
                fill.style.setProperty('--progress', String(ratio));
              });
            });
          } else {
            fill.style.setProperty('--progress', String(ratio));
          }
          track.appendChild(fill);

          li.appendChild(head);
          li.appendChild(track);
          dom.plannerList.appendChild(li);
        })(plans[i]);
      }
      dom.cardPlanner.hidden = false;
      visibleCount += 1;
    } else {
      dom.cardPlanner.hidden = true;
    }

    dom.recentPrsList.replaceChildren();
    if (prs.length > 0) {
      for (var p = 0; p < prs.length; p++) {
        var pr = prs[p];
        var prLi = document.createElement('li');
        prLi.className = 'pr-row';
        var ex = document.createElement('span');
        ex.className = 'pr-ex body-sm';
        ex.textContent = pr.exercise;
        var meta = document.createElement('span');
        meta.className = 'pr-meta label-sm tabular-nums';
        meta.textContent = pr.detail + (pr.date ? ' · ' + L.formatDayMonth(pr.date) : '');
        prLi.appendChild(ex);
        prLi.appendChild(meta);
        dom.recentPrsList.appendChild(prLi);
      }
      dom.cardRecentPrs.hidden = false;
      visibleCount += 1;
    } else {
      dom.cardRecentPrs.hidden = true;
    }

    dom.plannerPrsSection.hidden = visibleCount === 0;
  }

  /* -------------------- Full Dashboard Render -------------------- */

  function triggerSummaryEntrance() {
    if (prefersReducedMotion()) return;
    var cards = dom.dashboardContent.querySelectorAll('.summary-card');
    for (var i = 0; i < cards.length; i++) {
      (function (card) {
        card.classList.remove('is-entering');
        void card.offsetWidth;
        card.classList.add('is-entering');
        card.addEventListener('animationend', function () {
          card.classList.remove('is-entering');
        }, { once: true });
      })(cards[i]);
    }
  }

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
      var animateEntrance = !state.hasPlayedEntrance;
      state.hasPlayedEntrance = true;

      var now = new Date();
      var todayKey = L.getTodayKey(now);
      if (animateEntrance) {
        triggerSummaryEntrance();
      }
      renderGateCountdown(todayKey);
      renderRestNudge(todayKey);
      renderWeeklyReview(now);
      renderTodayTasksCard(state.todoData, todayKey, animateEntrance);
      renderFocusCard(state.todoData, todayKey);
      renderGymCards(L.getGymSummary(state.gymData, now), animateEntrance);
      renderTodayDetails(todayKey, now);
      renderHeatmap({ animateCells: animateEntrance });
      renderWeekSection(todayKey, now, animateEntrance);
      renderGatePrepSection(todayKey, animateEntrance);
      renderPlannerAndPRs(animateEntrance);
    } else {
      renderGateCountdown(L.getTodayKey());
      dom.restNudge.hidden = true;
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
      state.hasPlayedEntrance = false;
      dom.signinError.hidden = true;
      showView('signin');
    });

    dom.viewMonthBtn.addEventListener('click', function () {
      if (state.heatmapMode === 'month') return;
      state.heatmapMode = 'month';
      renderHeatmap({ animateCells: true });
    });

    dom.viewYearBtn.addEventListener('click', function () {
      if (state.heatmapMode === 'year') return;
      state.heatmapMode = 'year';
      renderHeatmap({ animateCells: true });
    });

    dom.saveHeatmapBtn.addEventListener('click', saveHeatmapImage);

    dom.prevMonthBtn.addEventListener('click', function () {
      switchPeriod(-1, 'prev');
    });

    dom.nextMonthBtn.addEventListener('click', function () {
      switchPeriod(1, 'next');
    });

    dom.gateCountdownBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var willOpen = dom.gateDatePopover.hidden;
      dom.gateDatePopover.hidden = !willOpen;
      if (willOpen) dom.gateDateInput.focus();
    });

    dom.gateDatePopover.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    dom.gateDateSave.addEventListener('click', function () {
      var val = dom.gateDateInput.value;
      if (val && L.isValidDateKey(val)) {
        writeLocal(GATE_DATE_STORAGE_KEY, val);
      }
      dom.gateDatePopover.hidden = true;
      renderGateCountdown(L.getTodayKey());
    });

    dom.gateDateClear.addEventListener('click', function () {
      writeLocal(GATE_DATE_STORAGE_KEY, '');
      dom.gateDatePopover.hidden = true;
      renderGateCountdown(L.getTodayKey());
    });

    dom.restNudgeDismiss.addEventListener('click', function () {
      writeLocal(NUDGE_DISMISSED_STORAGE_KEY, L.getTodayKey());
      dom.restNudge.hidden = true;
    });

    dom.overdueToggleBtn.addEventListener('click', function () {
      var expanded = dom.overdueToggleBtn.getAttribute('aria-expanded') === 'true';
      dom.overdueToggleBtn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      dom.overdueItemsList.hidden = expanded;
    });

    document.addEventListener('click', function () {
      if (state.activeTooltipCell) hidePopover();
      if (!dom.gateDatePopover.hidden) dom.gateDatePopover.hidden = true;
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

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    var isSecureOrLocal = location.protocol === 'https:'
      || location.hostname === 'localhost'
      || location.hostname === '127.0.0.1';
    if (!isSecureOrLocal) return;

    var hadController = Boolean(navigator.serviceWorker.controller);
    var reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(function (reg) {
        if (reg && typeof reg.update === 'function') reg.update();
      })
      .catch(function () {});
  }

  function init() {
    registerServiceWorker();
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
