/* ==========================================================================
   FILE: logic.js
   Pure date, To-Do, Gym, and Monthly Heatmap computation helpers
   (Adapted from ChromeExt-Todoist and PersonalGymWebsite)
   ========================================================================== */
(function (global) {
  'use strict';

  var MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
  var PRIO_RANK = { high: 0, medium: 1, low: 2 };

  var DEFAULT_WORKOUTS = [
    { id: 1, name: 'Push', items: [] },
    { id: 2, name: 'Pull', items: [] },
    { id: 3, name: 'Legs', items: [] },
    { id: 4, name: 'Upper', items: [] }
  ];

  var DEFAULT_EXERCISES = {
    incline_db_press: { id: 'incline_db_press', name: 'Incline DB Press', unit: 'kg per hand' },
    machine_chest_press: { id: 'machine_chest_press', name: 'Machine Chest Press', unit: 'kg' },
    shoulder_press: { id: 'shoulder_press', name: 'Shoulder Press', unit: 'kg' },
    lateral_raise: { id: 'lateral_raise', name: 'Lateral Raise', unit: 'kg per hand' },
    overhead_rope_extension: { id: 'overhead_rope_extension', name: 'Overhead Rope Extension', unit: 'kg' },
    tricep_pushdown: { id: 'tricep_pushdown', name: 'Tricep Pushdown', unit: 'kg' },
    assisted_pull_ups: { id: 'assisted_pull_ups', name: 'Assisted Pull-ups', unit: 'kg assistance' },
    lat_pulldown: { id: 'lat_pulldown', name: 'Lat Pulldown', unit: 'kg' },
    chest_supported_row: { id: 'chest_supported_row', name: 'Chest-Supported Row', unit: 'kg' },
    db_rear_delt_fly: { id: 'db_rear_delt_fly', name: 'DB Rear Delt Fly', unit: 'kg per hand' },
    incline_db_curl: { id: 'incline_db_curl', name: 'Incline DB Curl', unit: 'kg per hand' },
    hamstring_curl: { id: 'hamstring_curl', name: 'Hamstring Curl', unit: 'kg' },
    leg_extension: { id: 'leg_extension', name: 'Leg Extension', unit: 'kg' },
    leg_press: { id: 'leg_press', name: 'Leg Press', unit: 'kg' },
    romanian_deadlift: { id: 'romanian_deadlift', name: 'Romanian Deadlift', unit: 'kg' },
    incline_smith_press: { id: 'incline_smith_press', name: 'Incline Smith Press', unit: 'kg' },
    pec_deck_fly: { id: 'pec_deck_fly', name: 'Pec Deck Fly', unit: 'kg' },
    db_lateral_raise: { id: 'db_lateral_raise', name: 'DB Lateral Raise', unit: 'kg per hand' },
    cable_curl_pushdown_superset: {
      id: 'cable_curl_pushdown_superset',
      name: 'Cable Curl + Straight Bar Pushdown',
      unit: 'kg',
      superset: true,
      subA: 'Cable Curl',
      subB: 'Straight Bar Pushdown'
    }
  };

  /* -------------------- Date Utilities -------------------- */

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function toDateKey(dateObj) {
    return dateObj.getFullYear() + '-' + pad2(dateObj.getMonth() + 1) + '-' + pad2(dateObj.getDate());
  }

  function fromDateKey(dateKey) {
    return new Date(
      Number(dateKey.slice(0, 4)),
      Number(dateKey.slice(5, 7)) - 1,
      Number(dateKey.slice(8, 10)),
      12, 0, 0, 0
    );
  }

  function getTodayKey(now) {
    return toDateKey(now || new Date());
  }

  function addDays(dateKey, deltaDays) {
    var dt = fromDateKey(dateKey);
    dt.setDate(dt.getDate() + deltaDays);
    return toDateKey(dt);
  }

  function getDaysInMonth(year, monthIdx) {
    return new Date(year, monthIdx + 1, 0).getDate();
  }

  function formatHeaderDate(dateKey) {
    var dt = fromDateKey(dateKey);
    return WEEKDAYS_LONG[dt.getDay()] + ', ' + dt.getDate() + ' ' + MONTHS_SHORT[dt.getMonth()] + ' ' + dt.getFullYear();
  }

  function formatDayMonth(dateKey) {
    if (!DATE_KEY_RE.test(String(dateKey || ''))) return '';
    var dt = fromDateKey(dateKey);
    return dt.getDate() + ' ' + MONTHS_SHORT[dt.getMonth()];
  }

  function formatMonthYear(year, monthIdx) {
    return MONTH_NAMES[monthIdx] + ' ' + year;
  }

  function getISOWeekInfo(date) {
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var dayNum = (d.getDay() + 6) % 7; // Monday = 0
    d.setDate(d.getDate() - dayNum + 3);
    var isoYear = d.getFullYear();
    var jan4 = new Date(isoYear, 0, 4);
    var jan4Day = (jan4.getDay() + 6) % 7;
    var week1Thu = new Date(isoYear, 0, 4 - jan4Day + 3);
    var weekNum = 1 + Math.round((d - week1Thu) / (7 * 86400000));
    return {
      year: isoYear,
      week: weekNum,
      key: isoYear + '-W' + pad2(weekNum)
    };
  }

  /* -------------------- To-Do Logic -------------------- */

  function isRepeatingTask(task) {
    return Boolean(task && task.repeat && task.repeat.type && task.repeat.type !== 'none');
  }

  function matchesRepeatRule(task, originDate, dateKey) {
    if (!isRepeatingTask(task)) return false;
    var start = task.fromDate || originDate;
    if (!start || dateKey < start) return false;
    var type = task.repeat.type;
    var days = task.repeat.days;
    if (type === 'daily') return true;
    var dow = fromDateKey(dateKey).getDay();
    if (type === 'weekdays') return dow >= 1 && dow <= 5;
    if (type === 'weekly') return dow === fromDateKey(start).getDay();
    if (type === 'monthly') {
      var originDay = Number(start.slice(8, 10));
      var dt = fromDateKey(dateKey);
      var maxDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
      return dt.getDate() === Math.min(originDay, maxDay);
    }
    if (type === 'custom') {
      return Array.isArray(days) && days.indexOf(dow) !== -1;
    }
    return false;
  }

  function sortTasks(tasksArray, sortBy) {
    var mode = sortBy || 'time';
    if (mode === 'manual') return tasksArray.slice();
    return tasksArray
      .map(function (task, idx) { return { task: task, idx: idx }; })
      .sort(function (a, b) {
        if (mode === 'priority') {
          var pa = PRIO_RANK[a.task.priority] !== undefined ? PRIO_RANK[a.task.priority] : 1;
          var pb = PRIO_RANK[b.task.priority] !== undefined ? PRIO_RANK[b.task.priority] : 1;
          return (pa - pb) || (a.idx - b.idx);
        }
        if (mode === 'title') {
          return String(a.task.title || '').localeCompare(String(b.task.title || '')) || (a.idx - b.idx);
        }
        var ta = a.task.time || '';
        var tb = b.task.time || '';
        if (ta && tb) return ta.localeCompare(tb) || (a.idx - b.idx);
        if (ta) return -1;
        if (tb) return 1;
        return a.idx - b.idx;
      })
      .map(function (entry) { return entry.task; });
  }

  function getTasksForDate(todoData, dateKey) {
    var tasksMap = (todoData && todoData.tasks) || {};
    var stored = Array.isArray(tasksMap[dateKey]) ? tasksMap[dateKey] : [];
    var result = [];

    for (var i = 0; i < stored.length; i++) {
      var t = stored[i];
      if (t && !isRepeatingTask(t)) result.push(t);
    }

    var keys = Object.keys(tasksMap);
    for (var k = 0; k < keys.length; k++) {
      var originDate = keys[k];
      if (!DATE_KEY_RE.test(originDate)) continue;
      var dayList = tasksMap[originDate];
      if (!Array.isArray(dayList)) continue;
      for (var j = 0; j < dayList.length; j++) {
        var rt = dayList[j];
        if (!isRepeatingTask(rt)) continue;
        if (matchesRepeatRule(rt, originDate, dateKey)) {
          result.push(Object.assign({}, rt, {
            done: Boolean(rt.completedDates && rt.completedDates[dateKey]),
            _originDate: originDate,
            _isRepeatOccurrence: true
          }));
        }
      }
    }

    return result;
  }

  function getOverdueCount(todoData, todayKey) {
    var tasksMap = (todoData && todoData.tasks) || {};
    var count = 0;
    var keys = Object.keys(tasksMap);
    for (var i = 0; i < keys.length; i++) {
      var dKey = keys[i];
      if (dKey >= todayKey || !DATE_KEY_RE.test(dKey)) continue;
      var list = tasksMap[dKey];
      if (!Array.isArray(list)) continue;
      for (var j = 0; j < list.length; j++) {
        var t = list[j];
        if (t && !t.done && !isRepeatingTask(t)) {
          count += 1;
        }
      }
    }
    return count;
  }

  function getTodayTasksSummary(todoData, todayKey) {
    var tasks = getTasksForDate(todoData, todayKey);
    var sortBy = (todoData && todoData.settings && todoData.settings.sortBy) || 'time';
    var pinned = sortTasks(tasks.filter(function (t) { return Boolean(t.focused); }), sortBy);
    var regular = sortTasks(tasks.filter(function (t) { return !t.focused; }), sortBy);
    var ordered = pinned.concat(regular);

    var doneCount = 0;
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].done) doneCount += 1;
    }

    return {
      total: tasks.length,
      done: doneCount,
      overdueCount: getOverdueCount(todoData, todayKey),
      preview: ordered.slice(0, 3).map(function (t) {
        return {
          title: t.title || '',
          done: Boolean(t.done)
        };
      })
    };
  }

  function getTopFocusTasks(todoData, todayKey) {
    var tasks = getTasksForDate(todoData, todayKey);
    var sortBy = (todoData && todoData.settings && todoData.settings.sortBy) || 'time';
    var focusedAll = tasks.filter(function (t) { return Boolean(t.focused); });
    var unfinished = sortTasks(focusedAll.filter(function (t) { return !t.done; }), sortBy);

    return {
      items: unfinished.slice(0, 3).map(function (t) {
        return { title: t.title || '' };
      }),
      totalFocusedCount: focusedAll.length
    };
  }

  function hasTodoContent(todoData) {
    if (!todoData || typeof todoData !== 'object') return false;
    var tasksMap = todoData.tasks && typeof todoData.tasks === 'object' ? todoData.tasks : {};
    var taskKeys = Object.keys(tasksMap);
    for (var i = 0; i < taskKeys.length; i++) {
      if (Array.isArray(tasksMap[taskKeys[i]]) && tasksMap[taskKeys[i]].length > 0) return true;
    }
    if (Array.isArray(todoData.plans) && todoData.plans.length > 0) return true;
    var notes = todoData.settings && todoData.settings.dailyNotes ? Object.keys(todoData.settings.dailyNotes) : [];
    if (notes.length > 0) return true;
    if (Array.isArray(todoData.testSeries)) {
      for (var s = 0; s < todoData.testSeries.length; s++) {
        var series = todoData.testSeries[s];
        if (series && Array.isArray(series.subjects) && series.subjects.length > 0) return true;
      }
    }
    return false;
  }

  /* -------------------- Gym Logic -------------------- */

  function getPlanWorkouts(gymData) {
    if (gymData && gymData.plan && Array.isArray(gymData.plan.workouts) && gymData.plan.workouts.length > 0) {
      return gymData.plan.workouts;
    }
    return DEFAULT_WORKOUTS;
  }

  function getPlanWorkoutDef(gymData, id) {
    var list = getPlanWorkouts(gymData);
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].id === id) return list[i];
    }
    return list[0] || { id: id, name: 'Workout', items: [] };
  }

  function getExerciseDef(gymData, exId, session) {
    if (session && session.planSnapshot && session.planSnapshot.exercises && session.planSnapshot.exercises[exId]) {
      return session.planSnapshot.exercises[exId];
    }
    if (gymData && gymData.plan && gymData.plan.exercises && gymData.plan.exercises[exId]) {
      return gymData.plan.exercises[exId];
    }
    if (DEFAULT_EXERCISES[exId]) return DEFAULT_EXERCISES[exId];
    return {
      id: exId,
      name: String(exId || 'Exercise').replace(/_/g, ' '),
      unit: 'kg'
    };
  }

  function isAssistedExercise(ex) {
    return Boolean(ex && (ex.id === 'assisted_pull_ups' || ex.unit === 'kg assistance'));
  }

  function getSessionWorkoutMeta(gymData, session) {
    if (!session) return { id: 0, name: 'Workout', items: [] };
    if (session.workout === 0) {
      return {
        id: 0,
        name: (session.planSnapshot && session.planSnapshot.workoutName) || 'Cardio',
        items: (session.planSnapshot && Array.isArray(session.planSnapshot.items)) ? session.planSnapshot.items : []
      };
    }
    if (session.planSnapshot && Array.isArray(session.planSnapshot.items)) {
      return {
        id: session.workout,
        name: session.planSnapshot.workoutName || getPlanWorkoutDef(gymData, session.workout).name,
        items: session.planSnapshot.items
      };
    }
    var fallback = null;
    for (var i = 0; i < DEFAULT_WORKOUTS.length; i++) {
      if (DEFAULT_WORKOUTS[i].id === session.workout) {
        fallback = DEFAULT_WORKOUTS[i];
        break;
      }
    }
    return fallback || getPlanWorkoutDef(gymData, session.workout);
  }

  function getSessionTimestamp(s) {
    if (!s) return 0;
    if (s.startedAt) return Number(s.startedAt) || 0;
    var fromId = Number(String(s.id || '').replace('s_', ''));
    if (isFinite(fromId) && fromId > 0) return fromId;
    return s.date && DATE_KEY_RE.test(s.date) ? fromDateKey(s.date).getTime() : 0;
  }

  function getAllGymSessions(gymData) {
    var weeks = (gymData && gymData.weeks) || {};
    var list = [];
    var weekKeys = Object.keys(weeks);
    for (var i = 0; i < weekKeys.length; i++) {
      var wk = weekKeys[i];
      var arr = (weeks[wk] && Array.isArray(weeks[wk].sessions)) ? weeks[wk].sessions : [];
      for (var j = 0; j < arr.length; j++) {
        if (arr[j]) list.push({ weekKey: wk, session: arr[j] });
      }
    }
    list.sort(function (a, b) {
      var diff = getSessionTimestamp(b.session) - getSessionTimestamp(a.session);
      if (diff !== 0) return diff;
      return String(b.session.date || '').localeCompare(String(a.session.date || ''));
    });
    return list;
  }

  function findActiveGymSession(gymData, allSessions) {
    var all = allSessions || getAllGymSessions(gymData);
    for (var i = 0; i < all.length; i++) {
      if (!all[i].session.finished) return all[i];
    }
    return null;
  }

  function getNextWorkoutId(gymData, allSessions) {
    var workouts = getPlanWorkouts(gymData);
    if (!workouts.length) return 1;
    var all = (allSessions || getAllGymSessions(gymData)).filter(function (x) {
      return x.session.finished && x.session.workout > 0;
    });
    if (!all.length) return workouts[0].id;
    var lastId = all[0].session.workout;
    var idx = -1;
    for (var i = 0; i < workouts.length; i++) {
      if (workouts[i].id === lastId) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return workouts[0].id;
    return workouts[(idx + 1) % workouts.length].id;
  }

  function formatWeight(w) {
    var n = Number(w);
    if (!isFinite(n)) return '0';
    return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
  }

  function getLatestPR(gymData, allSessions) {
    var all = (allSessions || getAllGymSessions(gymData)).filter(function (x) {
      return Boolean(x.session && x.session.finished);
    });

    for (var i = 0; i < all.length; i++) {
      var s = all[i].session;
      if (!s.sets || typeof s.sets !== 'object') continue;
      var meta = getSessionWorkoutMeta(gymData, s);
      var orderedExIds = [];
      var seen = {};
      if (Array.isArray(meta.items)) {
        for (var k = 0; k < meta.items.length; k++) {
          var eid = meta.items[k] && meta.items[k].exId;
          if (eid && !seen[eid]) {
            seen[eid] = true;
            orderedExIds.push(eid);
          }
        }
      }
      var setKeys = Object.keys(s.sets);
      for (var sk = 0; sk < setKeys.length; sk++) {
        if (!seen[setKeys[sk]]) orderedExIds.push(setKeys[sk]);
      }

      var sessionLatestPr = null;
      for (var e = 0; e < orderedExIds.length; e++) {
        var exId = orderedExIds[e];
        var ex = getExerciseDef(gymData, exId, s);
        var sets = Array.isArray(s.sets[exId]) ? s.sets[exId] : [];
        var assisted = isAssistedExercise(ex);
        for (var stIdx = 0; stIdx < sets.length; stIdx++) {
          var st = sets[stIdx];
          if (!st) continue;
          if (ex.superset || (st.a && st.b)) {
            var subs = ['a', 'b'];
            for (var sb = 0; sb < subs.length; sb++) {
              var subKey = subs[sb];
              var subSet = st[subKey];
              if (subSet && subSet.done && subSet.pr) {
                var subName = subKey === 'a' ? (ex.subA || 'Curl') : (ex.subB || 'Pushdown');
                sessionLatestPr = {
                  exercise: subName,
                  weight: formatWeight(subSet.weight),
                  reps: subSet.reps,
                  assisted: false,
                  date: s.date || ''
                };
              }
            }
          } else if (st.done && st.pr) {
            sessionLatestPr = {
              exercise: ex.name,
              weight: formatWeight(st.weight),
              reps: st.reps,
              assisted: assisted,
              date: s.date || ''
            };
          }
        }
      }

      if (sessionLatestPr) {
        var unit = sessionLatestPr.assisted ? ' kg assist' : ' kg';
        return {
          exercise: sessionLatestPr.exercise,
          detail: sessionLatestPr.weight + unit + ' × ' + sessionLatestPr.reps,
          date: sessionLatestPr.date
        };
      }
    }

    return null;
  }

  function getGymSummary(gymData, now) {
    var refNow = now || new Date();
    var weekKey = getISOWeekInfo(refNow).key;
    var all = getAllGymSessions(gymData);
    var finishedAll = all.filter(function (x) { return Boolean(x.session && x.session.finished); });

    var weekCount = 0;
    for (var i = 0; i < finishedAll.length; i++) {
      var s = finishedAll[i].session;
      if (s.date && DATE_KEY_RE.test(s.date)) {
        if (getISOWeekInfo(fromDateKey(s.date)).key === weekKey) {
          weekCount += 1;
        }
      }
    }

    var lastSession = finishedAll.length > 0 ? finishedAll[0].session : null;
    var lastWorkout = lastSession
      ? { name: getSessionWorkoutMeta(gymData, lastSession).name, date: lastSession.date || '' }
      : null;

    var active = findActiveGymSession(gymData, all);
    var nextWorkoutName = '';
    if (active) {
      nextWorkoutName = getSessionWorkoutMeta(gymData, active.session).name;
    } else {
      var nextId = getNextWorkoutId(gymData, all);
      nextWorkoutName = getPlanWorkoutDef(gymData, nextId).name;
    }

    var latestPR = getLatestPR(gymData, all);

    var tp = (gymData && gymData.tomorrowPlan && typeof gymData.tomorrowPlan === 'object')
      ? gymData.tomorrowPlan
      : { text: '', workoutId: null };
    var tpWorkoutName = tp.workoutId ? getPlanWorkoutDef(gymData, Number(tp.workoutId)).name : '';

    var bwList = (gymData && Array.isArray(gymData.bodyweight)) ? gymData.bodyweight.slice() : [];
    bwList = bwList.filter(function (b) { return b && typeof b.date === 'string' && isFinite(Number(b.weight)); });
    bwList.sort(function (a, b) { return a.date.localeCompare(b.date); });
    var latestBodyweight = bwList.length > 0
      ? { date: bwList[bwList.length - 1].date, weight: formatWeight(bwList[bwList.length - 1].weight) }
      : null;

    return {
      weekCount: weekCount,
      lastWorkout: lastWorkout,
      nextWorkout: { name: nextWorkoutName, isActive: Boolean(active) },
      latestPR: latestPR,
      tomorrowPlan: {
        text: typeof tp.text === 'string' ? tp.text.trim() : '',
        workoutName: tpWorkoutName
      },
      latestBodyweight: latestBodyweight
    };
  }

  function hasGymContent(gymData) {
    if (!gymData || typeof gymData !== 'object') return false;
    if (gymData.weeks && typeof gymData.weeks === 'object') {
      var weekKeys = Object.keys(gymData.weeks);
      for (var i = 0; i < weekKeys.length; i++) {
        var wk = gymData.weeks[weekKeys[i]];
        if (wk && Array.isArray(wk.sessions) && wk.sessions.length > 0) return true;
      }
    }
    if (Array.isArray(gymData.bodyweight) && gymData.bodyweight.length > 0) return true;
    if (gymData.tomorrowPlan && ((gymData.tomorrowPlan.text && String(gymData.tomorrowPlan.text).trim()) || gymData.tomorrowPlan.workoutId)) {
      return true;
    }
    return false;
  }

  /* -------------------- Monthly Heatmap Logic -------------------- */

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildKeywordRegex(keywords) {
    if (!Array.isArray(keywords) || keywords.length === 0) return null;
    var escaped = keywords.map(function (kw) { return escapeRegExp(String(kw).trim()); }).filter(Boolean);
    if (!escaped.length) return null;
    return new RegExp('\\b(' + escaped.join('|') + ')\\b', 'i');
  }

  function getTaskSearchText(task, planNameById) {
    var parts = [];
    if (task.title) parts.push(task.title);
    if (Array.isArray(task.tags) && task.tags.length > 0) parts.push(task.tags.join(' '));
    if (task.notes) parts.push(task.notes);
    if (Array.isArray(task.subtasks)) {
      for (var i = 0; i < task.subtasks.length; i++) {
        if (task.subtasks[i] && task.subtasks[i].title) parts.push(task.subtasks[i].title);
      }
    }
    if (task.planId && planNameById[task.planId]) {
      parts.push(planNameById[task.planId]);
    }
    return parts.join(' ');
  }

  function computeShadeLevel(count, rules) {
    if (!count || count <= 0 || !Array.isArray(rules)) return 0;
    for (var i = 0; i < rules.length; i++) {
      if (count >= rules[i].min) return rules[i].level;
    }
    return 0;
  }

  function buildMonthHeatmapData(year, monthIdx, todoData, gymData, config, todayKey) {
    var daysInMonth = getDaysInMonth(year, monthIdx);
    var ymPrefix = year + '-' + pad2(monthIdx + 1) + '-';

    var gateRe = buildKeywordRegex(config.keywords.GATE);
    var sdeRe = buildKeywordRegex(config.keywords.SDE_DSA);

    var planNameById = {};
    var plans = (todoData && Array.isArray(todoData.plans)) ? todoData.plans : [];
    for (var p = 0; p < plans.length; p++) {
      var plan = plans[p];
      if (plan && plan.id) {
        planNameById[plan.id] = plan.title || plan.name || '';
      }
    }

    var gymCounts = new Array(daysInMonth).fill(0);
    var gateTaskCounts = new Array(daysInMonth).fill(0);
    var gateTestCounts = new Array(daysInMonth).fill(0);
    var sdeCounts = new Array(daysInMonth).fill(0);

    // 1. Gym: finished sessions on that date
    var weeks = (gymData && gymData.weeks) || {};
    var weekKeys = Object.keys(weeks);
    for (var w = 0; w < weekKeys.length; w++) {
      var sessions = (weeks[weekKeys[w]] && Array.isArray(weeks[weekKeys[w]].sessions))
        ? weeks[weekKeys[w]].sessions
        : [];
      for (var s = 0; s < sessions.length; s++) {
        var sess = sessions[s];
        if (!sess || !sess.finished || typeof sess.date !== 'string') continue;
        if (sess.date.indexOf(ymPrefix) === 0) {
          var dayNum = Number(sess.date.slice(8, 10));
          if (dayNum >= 1 && dayNum <= daysInMonth) {
            gymCounts[dayNum - 1] += 1;
          }
        }
      }
    }

    // 2. GATE Tests: tests with that date and status attempted or analysed
    var seriesList = (todoData && Array.isArray(todoData.testSeries)) ? todoData.testSeries : [];
    for (var ts = 0; ts < seriesList.length; ts++) {
      var series = seriesList[ts];
      var subjects = (series && Array.isArray(series.subjects)) ? series.subjects : [];
      for (var sb = 0; sb < subjects.length; sb++) {
        var tests = (subjects[sb] && Array.isArray(subjects[sb].tests)) ? subjects[sb].tests : [];
        for (var tIdx = 0; tIdx < tests.length; tIdx++) {
          var test = tests[tIdx];
          if (!test || typeof test.date !== 'string') continue;
          if (test.status !== 'attempted' && test.status !== 'analysed') continue;
          if (test.date.indexOf(ymPrefix) === 0) {
            var testDay = Number(test.date.slice(8, 10));
            if (testDay >= 1 && testDay <= daysInMonth) {
              gateTestCounts[testDay - 1] += 1;
            }
          }
        }
      }
    }

    // 3. GATE Tasks & SDE & DSA: completed tasks on dateKey or completedDates[dateKey]
    var tasksMap = (todoData && todoData.tasks) || {};
    var repeatingTasks = [];
    var allDateKeys = Object.keys(tasksMap);

    for (var k = 0; k < allDateKeys.length; k++) {
      var dKey = allDateKeys[k];
      if (!DATE_KEY_RE.test(dKey)) continue;
      var dayList = tasksMap[dKey];
      if (!Array.isArray(dayList)) continue;

      var inThisMonth = dKey.indexOf(ymPrefix) === 0;
      var dayIdx = inThisMonth ? Number(dKey.slice(8, 10)) - 1 : -1;

      for (var ti = 0; ti < dayList.length; ti++) {
        var task = dayList[ti];
        if (!task) continue;
        if (isRepeatingTask(task)) {
          repeatingTasks.push(task);
        } else if (inThisMonth && dayIdx >= 0 && dayIdx < daysInMonth && task.done) {
          var text = getTaskSearchText(task, planNameById);
          if (gateRe && gateRe.test(text)) gateTaskCounts[dayIdx] += 1;
          if (sdeRe && sdeRe.test(text)) sdeCounts[dayIdx] += 1;
        }
      }
    }

    for (var r = 0; r < repeatingTasks.length; r++) {
      var rTask = repeatingTasks[r];
      if (!rTask.completedDates || typeof rTask.completedDates !== 'object') continue;
      var rText = getTaskSearchText(rTask, planNameById);
      var isGate = Boolean(gateRe && gateRe.test(rText));
      var isSde = Boolean(sdeRe && sdeRe.test(rText));
      if (!isGate && !isSde) continue;

      for (var d = 1; d <= daysInMonth; d++) {
        var cellDateKey = ymPrefix + pad2(d);
        if (rTask.completedDates[cellDateKey]) {
          if (isGate) gateTaskCounts[d - 1] += 1;
          if (isSde) sdeCounts[d - 1] += 1;
        }
      }
    }

    function buildRow(id, label, unitSingular, unitPlural, counts, thresholds) {
      var activeDays = 0;
      var cells = [];
      for (var i = 0; i < daysInMonth; i++) {
        var count = counts[i];
        if (count > 0) activeDays += 1;
        var dateKey = ymPrefix + pad2(i + 1);
        cells.push({
          day: i + 1,
          dateKey: dateKey,
          count: count,
          level: computeShadeLevel(count, thresholds),
          isToday: dateKey === todayKey,
          isFuture: dateKey > todayKey
        });
      }
      return {
        id: id,
        label: label,
        unitSingular: unitSingular,
        unitPlural: unitPlural,
        activeDays: activeDays,
        cells: cells
      };
    }

    var taskThresholds = config.levels.tasks;
    var activityThresholds = config.levels.gymAndTests;

    return {
      year: year,
      monthIdx: monthIdx,
      monthLabel: formatMonthYear(year, monthIdx),
      shortMonth: MONTHS_SHORT[monthIdx],
      daysInMonth: daysInMonth,
      rows: [
        buildRow('gym', 'Gym', 'workout', 'workouts', gymCounts, activityThresholds),
        buildRow('gate-tasks', 'GATE Tasks', 'task', 'tasks', gateTaskCounts, taskThresholds),
        buildRow('gate-tests', 'GATE Tests', 'test', 'tests', gateTestCounts, activityThresholds),
        buildRow('sde-dsa', 'SDE & DSA', 'task', 'tasks', sdeCounts, taskThresholds)
      ]
    };
  }

  function computeHeatmapStreaks(todoData, gymData, config, todayKey) {
    var gateRe = buildKeywordRegex(config.keywords.GATE);
    var sdeRe = buildKeywordRegex(config.keywords.SDE_DSA);

    var planNameById = {};
    var plans = (todoData && Array.isArray(todoData.plans)) ? todoData.plans : [];
    for (var p = 0; p < plans.length; p++) {
      var plan = plans[p];
      if (plan && plan.id) planNameById[plan.id] = plan.title || plan.name || '';
    }

    var gymActive = {};
    var weeks = (gymData && gymData.weeks) || {};
    var weekKeys = Object.keys(weeks);
    for (var w = 0; w < weekKeys.length; w++) {
      var sessions = (weeks[weekKeys[w]] && Array.isArray(weeks[weekKeys[w]].sessions))
        ? weeks[weekKeys[w]].sessions
        : [];
      for (var s = 0; s < sessions.length; s++) {
        var sess = sessions[s];
        if (sess && sess.finished && typeof sess.date === 'string') {
          gymActive[sess.date] = true;
        }
      }
    }

    var testActive = {};
    var seriesList = (todoData && Array.isArray(todoData.testSeries)) ? todoData.testSeries : [];
    for (var ts = 0; ts < seriesList.length; ts++) {
      var series = seriesList[ts];
      var subjects = (series && Array.isArray(series.subjects)) ? series.subjects : [];
      for (var sb = 0; sb < subjects.length; sb++) {
        var tests = (subjects[sb] && Array.isArray(subjects[sb].tests)) ? subjects[sb].tests : [];
        for (var tIdx = 0; tIdx < tests.length; tIdx++) {
          var test = tests[tIdx];
          if (test && typeof test.date === 'string' && (test.status === 'attempted' || test.status === 'analysed')) {
            testActive[test.date] = true;
          }
        }
      }
    }

    var gateActive = {};
    var sdeActive = {};
    var tasksMap = (todoData && todoData.tasks) || {};
    var allDateKeys = Object.keys(tasksMap);
    for (var k = 0; k < allDateKeys.length; k++) {
      var dKey = allDateKeys[k];
      if (!DATE_KEY_RE.test(dKey)) continue;
      var dayList = tasksMap[dKey];
      if (!Array.isArray(dayList)) continue;
      for (var ti = 0; ti < dayList.length; ti++) {
        var task = dayList[ti];
        if (!task) continue;
        var text = getTaskSearchText(task, planNameById);
        var isGate = Boolean(gateRe && gateRe.test(text));
        var isSde = Boolean(sdeRe && sdeRe.test(text));
        if (!isGate && !isSde) continue;

        if (isRepeatingTask(task)) {
          if (task.completedDates && typeof task.completedDates === 'object') {
            var cdKeys = Object.keys(task.completedDates);
            for (var c = 0; c < cdKeys.length; c++) {
              if (task.completedDates[cdKeys[c]]) {
                if (isGate) gateActive[cdKeys[c]] = true;
                if (isSde) sdeActive[cdKeys[c]] = true;
              }
            }
          }
        } else if (task.done) {
          if (isGate) gateActive[dKey] = true;
          if (isSde) sdeActive[dKey] = true;
        }
      }
    }

    function calcStreak(activeMap) {
      var streak = 0;
      var dt = fromDateKey(todayKey);
      for (var i = 0; i <= 365; i++) {
        var key = toDateKey(dt);
        if (activeMap[key]) {
          streak += 1;
        } else if (i > 0) {
          // Incomplete today does not break yesterday's ongoing streak.
          break;
        }
        dt.setDate(dt.getDate() - 1);
      }
      return streak;
    }

    return {
      'gym': calcStreak(gymActive),
      'gate-tasks': calcStreak(gateActive),
      'gate-tests': calcStreak(testActive),
      'sde-dsa': calcStreak(sdeActive)
    };
  }

  global.DashboardLogic = {
    pad2: pad2,
    toDateKey: toDateKey,
    fromDateKey: fromDateKey,
    getTodayKey: getTodayKey,
    addDays: addDays,
    getDaysInMonth: getDaysInMonth,
    formatHeaderDate: formatHeaderDate,
    formatDayMonth: formatDayMonth,
    formatMonthYear: formatMonthYear,
    getISOWeekInfo: getISOWeekInfo,
    isRepeatingTask: isRepeatingTask,
    matchesRepeatRule: matchesRepeatRule,
    sortTasks: sortTasks,
    getTasksForDate: getTasksForDate,
    getOverdueCount: getOverdueCount,
    getTodayTasksSummary: getTodayTasksSummary,
    getTopFocusTasks: getTopFocusTasks,
    hasTodoContent: hasTodoContent,
    getNextWorkoutId: getNextWorkoutId,
    getGymSummary: getGymSummary,
    hasGymContent: hasGymContent,
    buildMonthHeatmapData: buildMonthHeatmapData,
    computeHeatmapStreaks: computeHeatmapStreaks
  };
})(window);
