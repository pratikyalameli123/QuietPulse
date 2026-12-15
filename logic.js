/* ==========================================================================
   FILE: logic.js
   Pure date, To-Do, Gym, Heatmap, Streak, and Insight helpers
   (Ported directly from ChromeExt-Todoist and PersonalGymWebsite)
   ========================================================================== */
(function (global) {
  'use strict';

  var MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WEEKDAYS_MON_FIRST = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
  var TIME_RE = /^\d{2}:\d{2}$/;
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

  /* -------------------- Local Date Utilities -------------------- */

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

  function isValidDateKey(key) {
    if (typeof key !== 'string' || !DATE_KEY_RE.test(key)) return false;
    var y = Number(key.slice(0, 4));
    var m = Number(key.slice(5, 7));
    var d = Number(key.slice(8, 10));
    var dt = fromDateKey(key);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  function getTodayKey(now) {
    return toDateKey(now || new Date());
  }

  function addDays(dateKey, deltaDays) {
    var dt = fromDateKey(dateKey);
    dt.setDate(dt.getDate() + deltaDays);
    return toDateKey(dt);
  }

  function daysBetween(fromKey, toKey) {
    var a = fromDateKey(fromKey);
    var b = fromDateKey(toKey);
    return Math.round((b - a) / 86400000);
  }

  function getDaysInMonth(year, monthIdx) {
    return new Date(year, monthIdx + 1, 0).getDate();
  }

  function formatHeaderDate(dateKey) {
    var dt = fromDateKey(dateKey);
    return WEEKDAYS_LONG[dt.getDay()] + ', ' + dt.getDate() + ' ' + MONTHS_SHORT[dt.getMonth()] + ' ' + dt.getFullYear();
  }

  function formatDayMonth(dateKey) {
    if (!isValidDateKey(dateKey)) return '';
    var dt = fromDateKey(dateKey);
    return dt.getDate() + ' ' + MONTHS_SHORT[dt.getMonth()];
  }

  function formatMonthYear(year, monthIdx) {
    return MONTH_NAMES[monthIdx] + ' ' + year;
  }

  function formatTime(timeStr, use24h) {
    if (!timeStr || !TIME_RE.test(timeStr)) return '';
    if (use24h) return timeStr;
    var h = Number(timeStr.slice(0, 2));
    var mStr = timeStr.slice(3, 5);
    var period = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 || 12;
    return h12 + ':' + mStr + ' ' + period;
  }

  function getWeekStartKey(dateKey, weekStart) {
    var dt = fromDateKey(dateKey);
    var diff = (dt.getDay() - weekStart + 7) % 7;
    return addDays(dateKey, -diff);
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

  function getISOWeekBounds(weekKey) {
    var parts = String(weekKey || '').split('-W');
    var year = Number(parts[0]);
    var week = Number(parts[1]);
    var jan4 = new Date(year, 0, 4);
    var jan4Day = (jan4.getDay() + 6) % 7;
    var mon = new Date(year, 0, 4 - jan4Day + (week - 1) * 7);
    var sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
    var thu = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 3);
    return { mon: mon, sun: sun, thu: thu, year: year, week: week };
  }

  function getPrevISOWeekKey(weekKey) {
    var b = getISOWeekBounds(weekKey);
    var prevMon = new Date(b.mon.getFullYear(), b.mon.getMonth(), b.mon.getDate() - 7);
    return getISOWeekInfo(prevMon).key;
  }

  /* -------------------- To-Do Repeat Engine & Queries (tasks.js) -------------------- */

  function isRepeatingTask(task) {
    return Boolean(task && task.repeat && task.repeat.type && task.repeat.type !== 'none');
  }

  function getRepeatingIndex(todoData) {
    var tasksMap = (todoData && todoData.tasks) || {};
    var list = [];
    var keys = Object.keys(tasksMap);
    for (var k = 0; k < keys.length; k++) {
      var originDate = keys[k];
      if (!isValidDateKey(originDate)) continue;
      var dayList = tasksMap[originDate];
      if (!Array.isArray(dayList)) continue;
      for (var i = 0; i < dayList.length; i++) {
        var task = dayList[i];
        if (!isRepeatingTask(task)) continue;
        var start = task.fromDate || originDate;
        if (!isValidDateKey(start)) continue;
        var startDt = fromDateKey(start);
        var daysMask = 0;
        if (task.repeat.type === 'custom' && Array.isArray(task.repeat.days)) {
          for (var d = 0; d < task.repeat.days.length; d++) {
            var dayNum = Number(task.repeat.days[d]);
            if (Number.isInteger(dayNum) && dayNum >= 0 && dayNum <= 6) {
              daysMask |= (1 << dayNum);
            }
          }
        }
        list.push({
          task: task,
          originDate: originDate,
          start: start,
          originDow: startDt.getDay(),
          originDay: Number(start.slice(8, 10)),
          daysMask: daysMask
        });
      }
    }
    return list;
  }

  function matchesRepeatEntryFast(entry, dateKey, dow, year, monthIdx, dayNum) {
    if (dateKey < entry.start) return false;
    var type = entry.task.repeat.type;
    if (type === 'daily') return true;
    if (type === 'weekdays') return dow >= 1 && dow <= 5;
    if (type === 'weekly') return dow === entry.originDow;
    if (type === 'monthly') {
      var maxDay = new Date(year, monthIdx + 1, 0).getDate();
      return dayNum === (entry.originDay < maxDay ? entry.originDay : maxDay);
    }
    if (type === 'custom') {
      return (entry.daysMask & (1 << dow)) !== 0;
    }
    return false;
  }

  function getTasksForDate(todoData, dateKey, repeatingCache) {
    var tasksMap = (todoData && todoData.tasks) || {};
    var stored = Array.isArray(tasksMap[dateKey]) ? tasksMap[dateKey] : [];
    var regular = [];
    for (var i = 0; i < stored.length; i++) {
      var t = stored[i];
      if (t && !isRepeatingTask(t)) regular.push(t);
    }

    var repeating = repeatingCache || getRepeatingIndex(todoData);
    if (repeating.length === 0) return regular;

    var year = Number(dateKey.slice(0, 4));
    var monthIdx = Number(dateKey.slice(5, 7)) - 1;
    var dayNum = Number(dateKey.slice(8, 10));
    var dow = new Date(year, monthIdx, dayNum, 12, 0, 0, 0).getDay();

    for (var r = 0; r < repeating.length; r++) {
      var entry = repeating[r];
      if (matchesRepeatEntryFast(entry, dateKey, dow, year, monthIdx, dayNum)) {
        regular.push(Object.assign({}, entry.task, {
          done: Boolean(entry.task.completedDates && entry.task.completedDates[dateKey]),
          _originDate: entry.originDate,
          _isRepeatOccurrence: true
        }));
      }
    }
    return regular;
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

  function getOverdueSummary(todoData, todayKey) {
    var tasksMap = (todoData && todoData.tasks) || {};
    var items = [];
    var keys = Object.keys(tasksMap).filter(isValidDateKey).sort();
    for (var i = 0; i < keys.length; i++) {
      var dKey = keys[i];
      if (dKey >= todayKey) continue;
      var list = tasksMap[dKey];
      if (!Array.isArray(list)) continue;
      for (var j = 0; j < list.length; j++) {
        var t = list[j];
        if (t && !t.done && !isRepeatingTask(t)) {
          items.push({ title: t.title || '', date: dKey });
        }
      }
    }
    return { count: items.length, items: items };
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
      overdueCount: getOverdueSummary(todoData, todayKey).count,
      preview: ordered.slice(0, 3).map(function (t) {
        return { title: t.title || '', done: Boolean(t.done) };
      })
    };
  }

  function getTopFocusTasks(todoData, todayKey) {
    var tasks = getTasksForDate(todoData, todayKey);
    var sortBy = (todoData && todoData.settings && todoData.settings.sortBy) || 'time';
    var focusedAll = tasks.filter(function (t) { return Boolean(t.focused); });
    var unfinished = sortTasks(focusedAll.filter(function (t) { return !t.done; }), sortBy);
    return {
      items: unfinished.slice(0, 3).map(function (t) { return { title: t.title || '' }; }),
      totalFocusedCount: focusedAll.length
    };
  }

  function getTodayTimeline(todoData, todayKey, now) {
    var tasks = getTasksForDate(todoData, todayKey);
    var use24h = Boolean(todoData && todoData.settings && todoData.settings.clock24h);
    var timed = tasks.filter(function (t) {
      return Boolean(t && typeof t.time === 'string' && TIME_RE.test(t.time));
    });
    timed.sort(function (a, b) {
      return a.time.localeCompare(b.time);
    });

    var refNow = now || new Date();
    var currentHHMM = pad2(refNow.getHours()) + ':' + pad2(refNow.getMinutes());
    var nextFound = false;

    return timed.map(function (t) {
      var isDone = Boolean(t.done);
      var isNext = false;
      if (!nextFound && !isDone && t.time >= currentHHMM) {
        isNext = true;
        nextFound = true;
      }
      return {
        title: t.title || '',
        time: t.time,
        timeLabel: formatTime(t.time, use24h),
        done: isDone,
        isNext: isNext
      };
    });
  }

  function getTodayNote(todoData, todayKey) {
    var notesMap = (todoData && todoData.settings && todoData.settings.dailyNotes) || {};
    var raw = notesMap[todayKey];
    if (typeof raw !== 'string') return '';
    var lines = raw.split(/\r?\n/);
    var firstLine = '';
    for (var i = 0; i < lines.length; i++) {
      var trimmed = lines[i].trim();
      if (trimmed) {
        firstLine = trimmed;
        break;
      }
    }
    if (!firstLine) return '';
    if (firstLine.length > 90) {
      return firstLine.slice(0, 89).trimEnd() + '…';
    }
    return firstLine;
  }

  function isRevisionTask(task) {
    if (!task || typeof task.title !== 'string') return false;
    if (task.title.indexOf('Revise mistakes:') !== 0) return false;
    return Array.isArray(task.tags) && task.tags.indexOf('tests') !== -1;
  }

  function getRevisionDue(todoData, todayKey) {
    var tasksMap = (todoData && todoData.tasks) || {};
    var maxFutureKey = addDays(todayKey, 7);
    var dueNow = [];
    var comingUp = [];
    var keys = Object.keys(tasksMap).filter(isValidDateKey).sort();

    for (var i = 0; i < keys.length; i++) {
      var dKey = keys[i];
      if (dKey > maxFutureKey) continue;
      var list = tasksMap[dKey];
      if (!Array.isArray(list)) continue;
      for (var j = 0; j < list.length; j++) {
        var t = list[j];
        if (!t || t.done || isRepeatingTask(t) || !isRevisionTask(t)) continue;
        var item = { title: t.title, date: dKey };
        if (dKey <= todayKey) dueNow.push(item);
        else comingUp.push(item);
      }
    }
    return { dueNow: dueNow, comingUp: comingUp };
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

  /* -------------------- Test Series & Planner Logic -------------------- */

  function getScorePct(test) {
    if (!test || test.obtained === null || test.obtained === undefined) return null;
    var obt = Number(test.obtained);
    var tot = Number(test.total);
    if (!isFinite(obt) || !isFinite(tot) || tot <= 0) return null;
    return Math.round((obt / tot) * 1000) / 10;
  }

  function getSyllabusCoverage(todoData) {
    var seriesList = (todoData && Array.isArray(todoData.testSeries)) ? todoData.testSeries : [];
    var totalItems = 0;
    var doneItems = 0;
    var subjectsSummary = [];

    for (var i = 0; i < seriesList.length; i++) {
      var series = seriesList[i];
      var subjects = (series && Array.isArray(series.subjects)) ? series.subjects : [];
      for (var s = 0; s < subjects.length; s++) {
        var sub = subjects[s];
        var syl = (sub && Array.isArray(sub.syllabus)) ? sub.syllabus : [];
        if (syl.length === 0) continue;
        var subDone = 0;
        for (var j = 0; j < syl.length; j++) {
          if (syl[j] && syl[j].done) subDone += 1;
        }
        totalItems += syl.length;
        doneItems += subDone;
        subjectsSummary.push({
          name: sub.name || 'Subject',
          done: subDone,
          total: syl.length,
          pct: Math.round((subDone / syl.length) * 100)
        });
      }
    }

    if (totalItems === 0) return null;
    subjectsSummary.sort(function (a, b) {
      return (a.pct - b.pct) || a.name.localeCompare(b.name);
    });

    return {
      done: doneItems,
      total: totalItems,
      pct: Math.round((doneItems / totalItems) * 100),
      lowestSubjects: subjectsSummary.slice(0, 3)
    };
  }

  function getNextUpcomingTest(todoData, todayKey) {
    var seriesList = (todoData && Array.isArray(todoData.testSeries)) ? todoData.testSeries : [];
    var best = null;
    for (var i = 0; i < seriesList.length; i++) {
      var series = seriesList[i];
      var subjects = (series && Array.isArray(series.subjects)) ? series.subjects : [];
      for (var s = 0; s < subjects.length; s++) {
        var sub = subjects[s];
        var tests = (sub && Array.isArray(sub.tests)) ? sub.tests : [];
        for (var t = 0; t < tests.length; t++) {
          var test = tests[t];
          if (!test || test.status !== 'upcoming' || !isValidDateKey(test.date) || test.date < todayKey) continue;
          if (!best || test.date < best.date) {
            best = {
              name: test.name || 'Test',
              subjectName: sub.name || '',
              date: test.date,
              daysAway: daysBetween(todayKey, test.date)
            };
          }
        }
      }
    }
    return best;
  }

  function getTestScoreTrend(todoData) {
    var seriesList = (todoData && Array.isArray(todoData.testSeries)) ? todoData.testSeries : [];
    var scored = [];
    for (var i = 0; i < seriesList.length; i++) {
      var series = seriesList[i];
      var subjects = (series && Array.isArray(series.subjects)) ? series.subjects : [];
      for (var s = 0; s < subjects.length; s++) {
        var sub = subjects[s];
        var tests = (sub && Array.isArray(sub.tests)) ? sub.tests : [];
        for (var t = 0; t < tests.length; t++) {
          var test = tests[t];
          if (!test || !isValidDateKey(test.date)) continue;
          var pct = getScorePct(test);
          if (pct === null) continue;
          scored.push({
            name: test.name || 'Test',
            date: test.date,
            pct: pct,
            idx: scored.length
          });
        }
      }
    }

    if (scored.length < 2) return null;
    scored.sort(function (a, b) {
      return a.date.localeCompare(b.date) || (a.idx - b.idx);
    });

    var last5 = scored.slice(-5);
    var latest = last5[last5.length - 1];
    var prev = last5[last5.length - 2];
    var delta = Math.round((latest.pct - prev.pct) * 10) / 10;

    return {
      points: last5,
      latestPct: latest.pct,
      latestName: latest.name,
      delta: delta
    };
  }

  function getMistakeSummary(todoData) {
    var seriesList = (todoData && Array.isArray(todoData.testSeries)) ? todoData.testSeries : [];
    var taken = [];
    for (var i = 0; i < seriesList.length; i++) {
      var series = seriesList[i];
      var subjects = (series && Array.isArray(series.subjects)) ? series.subjects : [];
      for (var s = 0; s < subjects.length; s++) {
        var sub = subjects[s];
        var tests = (sub && Array.isArray(sub.tests)) ? sub.tests : [];
        for (var t = 0; t < tests.length; t++) {
          var test = tests[t];
          if (!test || (test.status !== 'attempted' && test.status !== 'analysed')) continue;
          taken.push({
            date: isValidDateKey(test.date) ? test.date : '',
            mistakes: Array.isArray(test.mistakes) ? test.mistakes : [],
            idx: taken.length
          });
        }
      }
    }

    taken.sort(function (a, b) {
      return b.date.localeCompare(a.date) || (b.idx - a.idx);
    });

    var recent10 = taken.slice(0, 10);
    var counts = { concept: 0, silly: 0, time: 0, other: 0 };
    var total = 0;

    for (var r = 0; r < recent10.length; r++) {
      var mList = recent10[r].mistakes;
      for (var m = 0; m < mList.length; m++) {
        var reason = mList[m] && mList[m].reason;
        if (reason === 'concept' || reason === 'silly' || reason === 'time') {
          counts[reason] += 1;
        } else {
          counts.other += 1;
        }
        total += 1;
      }
    }

    if (total === 0) return null;

    var LABELS = { concept: 'Concept', silly: 'Silly', time: 'Time', other: 'Other' };
    var ORDER = ['concept', 'silly', 'time', 'other'];
    var segments = [];
    var top = null;

    for (var o = 0; o < ORDER.length; o++) {
      var key = ORDER[o];
      var c = counts[key];
      var pct = Math.round((c / total) * 100);
      var item = { key: key, label: LABELS[key], count: c, pct: pct };
      segments.push(item);
      if (!top || c > top.count) {
        top = item;
      }
    }

    return {
      total: total,
      testCount: recent10.length,
      segments: segments,
      top: top
    };
  }

  function getPlannerProgress(todoData) {
    var plans = (todoData && Array.isArray(todoData.plans)) ? todoData.plans : [];
    var tasksMap = (todoData && todoData.tasks) || {};
    var result = [];

    for (var p = 0; p < plans.length; p++) {
      var plan = plans[p];
      if (!plan || !Array.isArray(plan.steps)) continue;
      var total = 0;
      var done = 0;

      for (var s = 0; s < plan.steps.length; s++) {
        var step = plan.steps[s];
        var entries = (step && Array.isArray(step.linkedEntries)) ? step.linkedEntries : [];
        for (var e = 0; e < entries.length; e++) {
          var entry = entries[e];
          if (!entry || !entry.date || !entry.taskId) continue;
          var dayList = Array.isArray(tasksMap[entry.date]) ? tasksMap[entry.date] : [];
          var matched = null;
          for (var ti = 0; ti < dayList.length; ti++) {
            if (dayList[ti] && dayList[ti].id === entry.taskId) {
              matched = dayList[ti];
              break;
            }
          }
          if (!matched) continue;
          total += 1;
          var isDone = isRepeatingTask(matched)
            ? Boolean(matched.completedDates && matched.completedDates[entry.date])
            : Boolean(matched.done);
          if (isDone) done += 1;
        }
      }

      if (total > 0 && done < total) {
        result.push({
          title: plan.title || plan.name || 'Plan',
          done: done,
          total: total,
          pct: Math.round((done / total) * 100)
        });
      }
    }

    return result.slice(0, 3);
  }

  /* -------------------- Gym Logic (PersonalGymWebsite/app.js) -------------------- */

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

  function isSetComplete(ex, st) {
    if (!st) return false;
    if (ex && ex.superset) return Boolean(st.a && st.a.done && st.b && st.b.done);
    return Boolean(st.done);
  }

  function getSessionStats(gymData, session) {
    var def = getSessionWorkoutMeta(gymData, session);
    var items = Array.isArray(def.items) ? def.items : [];
    var totalSets = 0;
    var doneSets = 0;
    var totalReps = 0;
    var volume = 0;
    var loggedSetsCount = 0;
    var skipped = Array.isArray(session.skipped) ? session.skipped : [];
    var setsMap = (session.sets && typeof session.sets === 'object') ? session.sets : {};

    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || !item.exId) continue;
      var ex = getExerciseDef(gymData, item.exId, session);
      var isSkipped = skipped.indexOf(item.exId) !== -1;
      var sets = Array.isArray(setsMap[item.exId]) ? setsMap[item.exId] : [];
      var itemTotal = isSkipped ? (Number(item.sets) || 0) : Math.max(Number(item.sets) || 0, sets.length);
      totalSets += itemTotal;
      if (isSkipped) {
        doneSets += itemTotal;
        continue;
      }
      for (var j = 0; j < sets.length; j++) {
        var st = sets[j];
        if (!st) continue;
        if (isSetComplete(ex, st)) loggedSetsCount += 1;
        if (ex && ex.superset) {
          if (st.a && st.a.done && st.b && st.b.done) doneSets += 1;
          if (st.a && st.a.done) {
            totalReps += Number(st.a.reps) || 0;
            if (!ex.excludeFromVolume && !isAssistedExercise(ex)) {
              volume += (Number(st.a.reps) || 0) * (Number(st.a.weight) || 0);
            }
          }
          if (st.b && st.b.done) {
            totalReps += Number(st.b.reps) || 0;
            if (!ex.excludeFromVolume && !isAssistedExercise(ex)) {
              volume += (Number(st.b.reps) || 0) * (Number(st.b.weight) || 0);
            }
          }
        } else if (st.done) {
          doneSets += 1;
          totalReps += Number(st.reps) || 0;
          if (!ex.excludeFromVolume && !isAssistedExercise(ex)) {
            volume += (Number(st.reps) || 0) * (Number(st.weight) || 0);
          }
        }
      }
    }

    return {
      totalSets: totalSets,
      doneSets: doneSets,
      loggedSets: loggedSetsCount,
      totalReps: totalReps,
      volume: Math.round(volume * 10) / 10
    };
  }

  function hasLoggedWork(gymData, s) {
    if (!s) return false;
    if (s.cardio && s.cardio.done) return true;
    return getSessionStats(gymData, s).loggedSets > 0;
  }

  function getSessionTimestamp(s) {
    if (!s) return 0;
    if (s.startedAt) return Number(s.startedAt) || 0;
    var fromId = Number(String(s.id || '').replace('s_', ''));
    if (isFinite(fromId) && fromId > 0) return fromId;
    return s.date && isValidDateKey(s.date) ? fromDateKey(s.date).getTime() : 0;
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

  function getSessionPRs(gymData, session) {
    var def = getSessionWorkoutMeta(gymData, session);
    var list = [];
    var items = Array.isArray(def.items) ? def.items : [];
    var setsMap = (session && session.sets && typeof session.sets === 'object') ? session.sets : {};
    var seen = {};
    var exIds = [];
    for (var k = 0; k < items.length; k++) {
      var eid = items[k] && items[k].exId;
      if (eid && !seen[eid]) {
        seen[eid] = true;
        exIds.push(eid);
      }
    }
    var setKeys = Object.keys(setsMap);
    for (var sk = 0; sk < setKeys.length; sk++) {
      if (!seen[setKeys[sk]]) exIds.push(setKeys[sk]);
    }

    for (var e = 0; e < exIds.length; e++) {
      var exId = exIds[e];
      var ex = getExerciseDef(gymData, exId, session);
      var sets = Array.isArray(setsMap[exId]) ? setsMap[exId] : [];
      var assisted = isAssistedExercise(ex);
      for (var idx = 0; idx < sets.length; idx++) {
        var st = sets[idx];
        if (!st) continue;
        if (ex.superset || (st.a && st.b)) {
          var subs = ['a', 'b'];
          for (var sb = 0; sb < subs.length; sb++) {
            var sub = subs[sb];
            if (st[sub] && st[sub].done && st[sub].pr) {
              list.push({
                name: sub === 'a' ? (ex.subA || 'Curl') : (ex.subB || 'Pushdown'),
                setNum: idx + 1,
                detail: formatWeight(st[sub].weight) + ' kg x ' + st[sub].reps
              });
            }
          }
        } else if (st.done && st.pr) {
          list.push({
            name: ex.name,
            setNum: idx + 1,
            detail: formatWeight(st.weight) + (assisted ? ' kg assistance' : ' kg') + ' x ' + st.reps
          });
        }
      }
    }
    return list;
  }

  function getRecentPRs(gymData, limit, allSessions) {
    var max = limit || 3;
    var all = (allSessions || getAllGymSessions(gymData)).filter(function (x) {
      return Boolean(x.session && x.session.finished);
    });
    var prs = [];
    for (var i = 0; i < all.length && prs.length < max; i++) {
      var s = all[i].session;
      var sPrs = getSessionPRs(gymData, s);
      // Reverse within session so the last-logged PR in the newest session comes first
      for (var j = sPrs.length - 1; j >= 0 && prs.length < max; j--) {
        prs.push({
          exercise: sPrs[j].name,
          detail: sPrs[j].detail,
          date: s.date || ''
        });
      }
    }
    return prs;
  }

  function isWeekCompleteAll4(gymData, weekKey) {
    var wk = gymData && gymData.weeks && gymData.weeks[weekKey];
    if (!wk || !Array.isArray(wk.sessions)) return false;
    var doneIds = {};
    for (var i = 0; i < wk.sessions.length; i++) {
      var s = wk.sessions[i];
      if (s && s.finished && s.workout > 0 && getSessionStats(gymData, s).loggedSets > 0) {
        doneIds[s.workout] = true;
      }
    }
    var targetCount = Math.max(1, getPlanWorkouts(gymData).length);
    return Object.keys(doneIds).length >= targetCount;
  }

  function computeFourWorkoutStreak(gymData, now) {
    var curKey = getISOWeekInfo(now || new Date()).key;
    var streak = 0;
    var cursor = curKey;
    if (isWeekCompleteAll4(gymData, curKey)) {
      streak = 1;
      cursor = getPrevISOWeekKey(curKey);
    } else {
      cursor = getPrevISOWeekKey(curKey);
    }
    var guard = 0;
    while (isWeekCompleteAll4(gymData, cursor) && guard < 520) {
      streak += 1;
      cursor = getPrevISOWeekKey(cursor);
      guard += 1;
    }

    // Best consecutive complete-week run across all recorded ISO weeks
    var weekKeys = Object.keys((gymData && gymData.weeks) || {}).filter(function (wk) {
      return /^\d{4}-W\d{2}$/.test(wk) && isWeekCompleteAll4(gymData, wk);
    }).sort();
    var best = streak;
    var run = 0;
    var prev = null;
    for (var i = 0; i < weekKeys.length; i++) {
      var wk = weekKeys[i];
      if (prev && getPrevISOWeekKey(wk) === prev) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prev = wk;
    }

    return { current: streak, best: best };
  }

  function getWeeklyWorkoutsDone(gymData, now, allSessions) {
    var refNow = now || new Date();
    var weekKey = getISOWeekInfo(refNow).key;
    var workouts = getPlanWorkouts(gymData);
    var all = allSessions || getAllGymSessions(gymData);
    var completedIds = {};

    for (var i = 0; i < all.length; i++) {
      var s = all[i].session;
      if (!s || !s.finished || !hasLoggedWork(gymData, s) || !isValidDateKey(s.date)) continue;
      if (getISOWeekInfo(fromDateKey(s.date)).key !== weekKey) continue;
      if (s.workout > 0) {
        completedIds[s.workout] = s.date;
      }
      var snapName = s.planSnapshot && s.planSnapshot.workoutName
        ? s.planSnapshot.workoutName.trim().toLowerCase()
        : '';
      if (snapName) {
        for (var w = 0; w < workouts.length; w++) {
          if (workouts[w].name && workouts[w].name.trim().toLowerCase() === snapName && !completedIds[workouts[w].id]) {
            completedIds[workouts[w].id] = s.date;
          }
        }
      }
    }

    var totalPlans = Math.max(1, workouts.length);
    var doneCount = 0;
    for (var j = 0; j < workouts.length; j++) {
      if (completedIds[workouts[j].id]) doneCount += 1;
    }

    return { doneCount: doneCount, totalPlans: totalPlans };
  }

  function getGymSummary(gymData, now) {
    var refNow = now || new Date();
    var weekKey = getISOWeekInfo(refNow).key;
    var all = getAllGymSessions(gymData);
    var finishedAll = all.filter(function (x) { return Boolean(x.session && x.session.finished); });

    var weekCount = 0;
    for (var i = 0; i < finishedAll.length; i++) {
      var s = finishedAll[i].session;
      if (s.date && isValidDateKey(s.date) && getISOWeekInfo(fromDateKey(s.date)).key === weekKey) {
        weekCount += 1;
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

    var recentPRs = getRecentPRs(gymData, 3, all);
    var latestPR = recentPRs.length > 0 ? recentPRs[0] : null;

    var tp = (gymData && gymData.tomorrowPlan && typeof gymData.tomorrowPlan === 'object')
      ? gymData.tomorrowPlan
      : { text: '', workoutId: null };
    var tpWorkoutName = '';
    if (tp.workoutId === 0) {
      tpWorkoutName = 'Cardio';
    } else if (tp.workoutId) {
      tpWorkoutName = getPlanWorkoutDef(gymData, Number(tp.workoutId)).name;
    }

    var bwList = (gymData && Array.isArray(gymData.bodyweight)) ? gymData.bodyweight.slice() : [];
    bwList = bwList.filter(function (b) { return b && isValidDateKey(b.date) && isFinite(Number(b.weight)); });
    bwList.sort(function (a, b) { return a.date.localeCompare(b.date); });
    var latestBodyweight = bwList.length > 0
      ? { date: bwList[bwList.length - 1].date, weight: formatWeight(bwList[bwList.length - 1].weight) }
      : null;

    return {
      weekCount: weekCount,
      lastWorkout: lastWorkout,
      nextWorkout: { name: nextWorkoutName, isActive: Boolean(active) },
      latestPR: latestPR,
      recentPRs: recentPRs,
      tomorrowPlan: {
        text: typeof tp.text === 'string' ? tp.text.trim() : '',
        workoutName: tpWorkoutName
      },
      latestBodyweight: latestBodyweight
    };
  }

  function getGymVolumeTrend(gymData, now) {
    var refNow = now || new Date();
    var curWeekKey = getISOWeekInfo(refNow).key;
    var prevWeekKey = getPrevISOWeekKey(curWeekKey);
    var all = getAllGymSessions(gymData);
    var curVol = 0;
    var prevVol = 0;

    for (var i = 0; i < all.length; i++) {
      var s = all[i].session;
      if (!s || !s.finished || !isValidDateKey(s.date)) continue;
      var wk = getISOWeekInfo(fromDateKey(s.date)).key;
      if (wk !== curWeekKey && wk !== prevWeekKey) continue;
      var vol = getSessionStats(gymData, s).volume;
      if (wk === curWeekKey) curVol += vol;
      else prevVol += vol;
    }

    curVol = Math.round(curVol * 10) / 10;
    prevVol = Math.round(prevVol * 10) / 10;
    var pctChange = prevVol > 0 ? Math.round(((curVol - prevVol) / prevVol) * 100) : null;

    return {
      currentVolume: curVol,
      prevVolume: prevVol,
      pctChange: pctChange
    };
  }

  function getBodyweightTrend(gymData, todayKey) {
    var bwList = (gymData && Array.isArray(gymData.bodyweight)) ? gymData.bodyweight.slice() : [];
    bwList = bwList.filter(function (b) { return b && isValidDateKey(b.date) && isFinite(Number(b.weight)); });
    bwList.sort(function (a, b) { return a.date.localeCompare(b.date); });
    if (bwList.length === 0) return null;

    var latest = bwList[bwList.length - 1];
    var latestNum = Number(latest.weight);
    if (bwList.length === 1) {
      return {
        latestWeight: formatWeight(latestNum),
        latestDate: latest.date,
        delta: null,
        label: ''
      };
    }

    var cutoffKey = addDays(todayKey, -30);
    var baseline = null;
    for (var i = bwList.length - 2; i >= 0; i--) {
      if (bwList[i].date <= cutoffKey) {
        baseline = bwList[i];
        break;
      }
    }

    var is30d = Boolean(baseline);
    if (!baseline) {
      baseline = bwList[0];
    }
    var delta = Math.round((latestNum - Number(baseline.weight)) * 10) / 10;
    return {
      latestWeight: formatWeight(latestNum),
      latestDate: latest.date,
      delta: delta,
      label: is30d ? '30d' : ('since ' + formatDayMonth(baseline.date))
    };
  }

  function getRestDayNudge(gymData, todayKey) {
    var all = getAllGymSessions(gymData);
    var activeDays = {};
    for (var i = 0; i < all.length; i++) {
      var s = all[i].session;
      if (s && s.finished && isValidDateKey(s.date)) {
        activeDays[s.date] = true;
      }
    }
    if (activeDays[todayKey]) return 0;

    var streak = 0;
    var cursor = addDays(todayKey, -1);
    while (activeDays[cursor] && streak < 60) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak >= 3 ? streak : 0;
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

  /* -------------------- Heatmap, Streaks & Weekly Review -------------------- */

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

  function buildActivityIndex(todoData, gymData, config) {
    var gateRe = buildKeywordRegex(config.keywords.GATE);
    var sdeRe = buildKeywordRegex(config.keywords.SDE_DSA);

    var planNameById = {};
    var plans = (todoData && Array.isArray(todoData.plans)) ? todoData.plans : [];
    for (var p = 0; p < plans.length; p++) {
      var plan = plans[p];
      if (plan && plan.id) planNameById[plan.id] = plan.title || plan.name || '';
    }

    var gymByDate = {};
    var weeks = (gymData && gymData.weeks) || {};
    var weekKeys = Object.keys(weeks);
    for (var w = 0; w < weekKeys.length; w++) {
      var sessions = (weeks[weekKeys[w]] && Array.isArray(weeks[weekKeys[w]].sessions))
        ? weeks[weekKeys[w]].sessions
        : [];
      for (var s = 0; s < sessions.length; s++) {
        var sess = sessions[s];
        if (sess && sess.finished && isValidDateKey(sess.date)) {
          gymByDate[sess.date] = (gymByDate[sess.date] || 0) + 1;
        }
      }
    }

    var testByDate = {};
    var seriesList = (todoData && Array.isArray(todoData.testSeries)) ? todoData.testSeries : [];
    for (var ts = 0; ts < seriesList.length; ts++) {
      var series = seriesList[ts];
      var subjects = (series && Array.isArray(series.subjects)) ? series.subjects : [];
      for (var sb = 0; sb < subjects.length; sb++) {
        var tests = (subjects[sb] && Array.isArray(subjects[sb].tests)) ? subjects[sb].tests : [];
        for (var tIdx = 0; tIdx < tests.length; tIdx++) {
          var test = tests[tIdx];
          if (test && isValidDateKey(test.date) && (test.status === 'attempted' || test.status === 'analysed')) {
            testByDate[test.date] = (testByDate[test.date] || 0) + 1;
          }
        }
      }
    }

    var gateByDate = {};
    var sdeByDate = {};
    var allCompletedTasksByDate = {};
    var tasksMap = (todoData && todoData.tasks) || {};
    var allDateKeys = Object.keys(tasksMap);

    for (var k = 0; k < allDateKeys.length; k++) {
      var dKey = allDateKeys[k];
      if (!isValidDateKey(dKey)) continue;
      var dayList = tasksMap[dKey];
      if (!Array.isArray(dayList)) continue;

      for (var ti = 0; ti < dayList.length; ti++) {
        var task = dayList[ti];
        if (!task) continue;
        var text = getTaskSearchText(task, planNameById);
        var isGate = Boolean(gateRe && gateRe.test(text));
        var isSde = Boolean(sdeRe && sdeRe.test(text));

        if (isRepeatingTask(task)) {
          if (task.completedDates && typeof task.completedDates === 'object') {
            var cdKeys = Object.keys(task.completedDates);
            for (var c = 0; c < cdKeys.length; c++) {
              var cdKey = cdKeys[c];
              if (isValidDateKey(cdKey) && task.completedDates[cdKey]) {
                allCompletedTasksByDate[cdKey] = (allCompletedTasksByDate[cdKey] || 0) + 1;
                if (isGate) gateByDate[cdKey] = (gateByDate[cdKey] || 0) + 1;
                if (isSde) sdeByDate[cdKey] = (sdeByDate[cdKey] || 0) + 1;
              }
            }
          }
        } else if (task.done) {
          allCompletedTasksByDate[dKey] = (allCompletedTasksByDate[dKey] || 0) + 1;
          if (isGate) gateByDate[dKey] = (gateByDate[dKey] || 0) + 1;
          if (isSde) sdeByDate[dKey] = (sdeByDate[dKey] || 0) + 1;
        }
      }
    }

    return {
      gymByDate: gymByDate,
      gateByDate: gateByDate,
      testByDate: testByDate,
      sdeByDate: sdeByDate,
      allCompletedTasksByDate: allCompletedTasksByDate
    };
  }

  function buildMonthHeatmapData(year, monthIdx, todoData, gymData, config, todayKey) {
    var daysInMonth = getDaysInMonth(year, monthIdx);
    var ymPrefix = year + '-' + pad2(monthIdx + 1) + '-';
    var idx = buildActivityIndex(todoData, gymData, config);

    function buildRow(id, label, unitSingular, unitPlural, dateMap, thresholds) {
      var activeDays = 0;
      var cells = [];
      for (var i = 1; i <= daysInMonth; i++) {
        var dateKey = ymPrefix + pad2(i);
        var count = dateMap[dateKey] || 0;
        if (count > 0) activeDays += 1;
        cells.push({
          day: i,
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

    return {
      year: year,
      monthIdx: monthIdx,
      monthLabel: formatMonthYear(year, monthIdx),
      shortMonth: MONTHS_SHORT[monthIdx],
      daysInMonth: daysInMonth,
      rows: [
        buildRow('daily-tasks', 'Daily Tasks', 'task', 'tasks', idx.allCompletedTasksByDate, (config.levels && config.levels.dailyTasks) || config.levels.tasks),
        buildRow('gym', 'Gym', 'workout', 'workouts', idx.gymByDate, config.levels.gymAndTests),
        buildRow('gate-tasks', 'GATE Tasks', 'task', 'tasks', idx.gateByDate, config.levels.tasks),
        buildRow('gate-tests', 'GATE Tests', 'test', 'tests', idx.testByDate, config.levels.gymAndTests),
        buildRow('sde-dsa', 'SDE & DSA', 'task', 'tasks', idx.sdeByDate, config.levels.tasks)
      ]
    };
  }

  function getMonthSummary(heatmapData) {
    if (!heatmapData || !Array.isArray(heatmapData.rows) || heatmapData.rows.length === 0) return null;
    var days = heatmapData.daysInMonth;
    var activeDays = 0;
    var weekdayTotals = [0, 0, 0, 0, 0, 0, 0]; // 0 = Mon .. 6 = Sun
    var hasDailyTasksRow = heatmapData.rows.some(function (row) { return row.id === 'daily-tasks'; });

    for (var d = 0; d < days; d++) {
      var daySum = 0;
      var dateKey = heatmapData.rows[0].cells[d].dateKey;
      for (var r = 0; r < heatmapData.rows.length; r++) {
        var rowId = heatmapData.rows[r].id;
        // Daily Tasks already includes GATE and SDE & DSA tasks, so skip sub-task rows to avoid double-counting.
        if (hasDailyTasksRow && (rowId === 'gate-tasks' || rowId === 'sde-dsa')) continue;
        daySum += heatmapData.rows[r].cells[d].count || 0;
      }
      if (daySum > 0) {
        activeDays += 1;
        var dowMon0 = (fromDateKey(dateKey).getDay() + 6) % 7;
        weekdayTotals[dowMon0] += daySum;
      }
    }

    if (activeDays === 0) return null;

    var bestIdx = 0;
    for (var w = 1; w < 7; w++) {
      if (weekdayTotals[w] > weekdayTotals[bestIdx]) {
        bestIdx = w;
      }
    }

    return {
      activeDays: activeDays,
      mostActiveWeekday: WEEKDAYS_MON_FIRST[bestIdx]
    };
  }

  function computeDailyStreakAndBest(dateMap, todayKey) {
    // Current streak: from today (or yesterday if today has 0)
    var current = 0;
    var cursor = dateMap[todayKey] ? todayKey : addDays(todayKey, -1);
    var guard = 0;
    while (dateMap[cursor] && guard < 3660) {
      current += 1;
      cursor = addDays(cursor, -1);
      guard += 1;
    }

    // Best streak across all recorded dates
    var dates = Object.keys(dateMap).filter(function (k) { return isValidDateKey(k) && dateMap[k] > 0; }).sort();
    var best = current;
    var run = 0;
    var prev = null;
    for (var i = 0; i < dates.length; i++) {
      var dk = dates[i];
      if (prev && addDays(prev, 1) === dk) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prev = dk;
    }

    return { current: current, best: best };
  }

  function computeWeeklyTestStreak(todoData, todayKey) {
    var weekStart = (todoData && todoData.settings && todoData.settings.weekStart === 1) ? 1 : 0;
    var weekMap = {};
    var seriesList = (todoData && Array.isArray(todoData.testSeries)) ? todoData.testSeries : [];
    for (var i = 0; i < seriesList.length; i++) {
      var subjects = (seriesList[i] && Array.isArray(seriesList[i].subjects)) ? seriesList[i].subjects : [];
      for (var s = 0; s < subjects.length; s++) {
        var tests = (subjects[s] && Array.isArray(subjects[s].tests)) ? subjects[s].tests : [];
        for (var t = 0; t < tests.length; t++) {
          var test = tests[t];
          if (test && (test.status === 'attempted' || test.status === 'analysed') && isValidDateKey(test.date)) {
            weekMap[getWeekStartKey(test.date, weekStart)] = true;
          }
        }
      }
    }

    var thisWeek = getWeekStartKey(todayKey, weekStart);
    var cursor = weekMap[thisWeek] ? thisWeek : addDays(thisWeek, -7);
    var current = 0;
    while (weekMap[cursor]) {
      current += 1;
      cursor = addDays(cursor, -7);
    }

    var sortedWeeks = Object.keys(weekMap).sort();
    var best = current;
    var run = 0;
    var prev = null;
    for (var w = 0; w < sortedWeeks.length; w++) {
      var wk = sortedWeeks[w];
      if (prev && addDays(prev, 7) === wk) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prev = wk;
    }

    return { current: current, best: best };
  }

  function computeHeatmapStreaks(todoData, gymData, config, todayKey, now) {
    var idx = buildActivityIndex(todoData, gymData, config);
    var dailyTasksStreak = computeDailyStreakAndBest(idx.allCompletedTasksByDate, todayKey);
    var gymStreak = computeFourWorkoutStreak(gymData, now);
    var gateStreak = computeDailyStreakAndBest(idx.gateByDate, todayKey);
    var testStreak = computeWeeklyTestStreak(todoData, todayKey);
    var sdeStreak = computeDailyStreakAndBest(idx.sdeByDate, todayKey);

    return {
      'daily-tasks': { current: dailyTasksStreak.current, best: dailyTasksStreak.best, unit: 'day' },
      'gym': { current: gymStreak.current, best: gymStreak.best, unit: 'week' },
      'gate-tasks': { current: gateStreak.current, best: gateStreak.best, unit: 'day' },
      'gate-tests': { current: testStreak.current, best: testStreak.best, unit: 'week' },
      'sde-dsa': { current: sdeStreak.current, best: sdeStreak.best, unit: 'day' }
    };
  }

  function buildYearHeatmapData(year, categoryId, todoData, gymData, config, todayKey) {
    var idx = buildActivityIndex(todoData, gymData, config);
    var metaByCat = {
      'daily-tasks': { label: 'Daily Tasks', unitSingular: 'task', unitPlural: 'tasks', map: idx.allCompletedTasksByDate, rules: (config.levels && config.levels.dailyTasks) || config.levels.tasks },
      'gym': { label: 'Gym', unitSingular: 'workout', unitPlural: 'workouts', map: idx.gymByDate, rules: config.levels.gymAndTests },
      'gate-tasks': { label: 'GATE Tasks', unitSingular: 'task', unitPlural: 'tasks', map: idx.gateByDate, rules: config.levels.tasks },
      'gate-tests': { label: 'GATE Tests', unitSingular: 'test', unitPlural: 'tests', map: idx.testByDate, rules: config.levels.gymAndTests },
      'sde-dsa': { label: 'SDE & DSA', unitSingular: 'task', unitPlural: 'tasks', map: idx.sdeByDate, rules: config.levels.tasks }
    };
    var meta = metaByCat[categoryId] || metaByCat['gym'];

    var jan1Key = year + '-01-01';
    var dec31Key = year + '-12-31';
    var jan1DowMon0 = (fromDateKey(jan1Key).getDay() + 6) % 7;
    var gridStartKey = addDays(jan1Key, -jan1DowMon0);

    var weeks = [];
    var monthLabels = [];
    var seenMonths = {};
    var cursor = gridStartKey;
    var activeDays = 0;

    while (cursor <= dec31Key) {
      var weekIdx = weeks.length;
      var col = [];
      for (var d = 0; d < 7; d++) {
        var cellKey = addDays(cursor, d);
        if (cellKey < jan1Key || cellKey > dec31Key) {
          col.push(null);
        } else {
          var mIdx = Number(cellKey.slice(5, 7)) - 1;
          var dayNum = Number(cellKey.slice(8, 10));
          if (!seenMonths[mIdx]) {
            seenMonths[mIdx] = true;
            monthLabels.push({ weekIdx: weekIdx, label: MONTHS_SHORT[mIdx] });
          }
          var count = meta.map[cellKey] || 0;
          if (count > 0) activeDays += 1;
          col.push({
            dateKey: cellKey,
            day: dayNum,
            shortMonth: MONTHS_SHORT[mIdx],
            count: count,
            level: computeShadeLevel(count, meta.rules),
            isToday: cellKey === todayKey,
            isFuture: cellKey > todayKey
          });
        }
      }
      weeks.push(col);
      cursor = addDays(cursor, 7);
    }

    return {
      year: year,
      categoryId: categoryId,
      label: meta.label,
      unitSingular: meta.unitSingular,
      unitPlural: meta.unitPlural,
      activeDays: activeDays,
      weeks: weeks,
      monthLabels: monthLabels
    };
  }

  /* -------------------- Phase 2: Weekly Review, Rings & Insights -------------------- */

  function getWeeklyReviewSummary(todoData, gymData, config, now) {
    var refNow = now || new Date();
    var todayKey = getTodayKey(refNow);
    var curWeekMon = getWeekStartKey(todayKey, 1);
    var prevWeekMon = addDays(curWeekMon, -7);
    var prevWeekSun = addDays(curWeekMon, -1);
    var curWeekSun = addDays(curWeekMon, 6);

    var idx = buildActivityIndex(todoData, gymData, config);
    var allSessions = getAllGymSessions(gymData);

    var curWorkouts = 0;
    var prevWorkouts = 0;
    for (var i = 0; i < allSessions.length; i++) {
      var s = allSessions[i].session;
      if (!s || !s.finished || !(s.workout > 0) || !isValidDateKey(s.date)) continue;
      if (s.date >= curWeekMon && s.date <= curWeekSun) curWorkouts += 1;
      else if (s.date >= prevWeekMon && s.date <= prevWeekSun) prevWorkouts += 1;
    }

    var curTasks = 0;
    var prevTasks = 0;
    var curTests = 0;
    var prevTests = 0;
    for (var d = 0; d < 7; d++) {
      var ck = addDays(curWeekMon, d);
      var pk = addDays(prevWeekMon, d);
      curTasks += idx.allCompletedTasksByDate[ck] || 0;
      prevTasks += idx.allCompletedTasksByDate[pk] || 0;
      curTests += idx.testByDate[ck] || 0;
      prevTests += idx.testByDate[pk] || 0;
    }

    function metric(cur, prev) {
      return {
        current: cur,
        prev: prev,
        dir: cur > prev ? 'up' : (cur < prev ? 'down' : 'flat')
      };
    }

    return {
      workouts: metric(curWorkouts, prevWorkouts),
      tasks: metric(curTasks, prevTasks),
      tests: metric(curTests, prevTests)
    };
  }

  function getWeeklyTaskGoalRing(todoData, todayKey) {
    var weekStart = (todoData && todoData.settings && todoData.settings.weekStart === 1) ? 1 : 0;
    var startKey = getWeekStartKey(todayKey, weekStart);
    var repeating = getRepeatingIndex(todoData);
    var total = 0;
    var done = 0;

    for (var i = 0; i < 7; i++) {
      var dk = addDays(startKey, i);
      var dayTasks = getTasksForDate(todoData, dk, repeating);
      total += dayTasks.length;
      for (var t = 0; t < dayTasks.length; t++) {
        if (dayTasks[t].done) done += 1;
      }
    }

    if (total === 0) return null;
    return {
      done: done,
      total: total,
      pct: Math.round((done / total) * 100)
    };
  }

  function getBestTimeInsights(todoData, gymData, config, todayKey) {
    var idx = buildActivityIndex(todoData, gymData, config);
    var taskByDow = [0, 0, 0, 0, 0, 0, 0]; // 0 = Mon .. 6 = Sun
    var gymByDow = [0, 0, 0, 0, 0, 0, 0];
    var totalTasks = 0;
    var totalGym = 0;

    for (var i = 0; i < 84; i++) {
      var dk = addDays(todayKey, -i);
      var dowMon0 = (fromDateKey(dk).getDay() + 6) % 7;
      var tCount = idx.allCompletedTasksByDate[dk] || 0;
      var gCount = idx.gymByDate[dk] || 0;
      taskByDow[dowMon0] += tCount;
      gymByDow[dowMon0] += gCount;
      totalTasks += tCount;
      totalGym += gCount;
    }

    var productiveDay = null;
    if (totalTasks >= 20) {
      var bestIdx = 0;
      for (var w = 1; w < 7; w++) {
        if (taskByDow[w] > taskByDow[bestIdx]) bestIdx = w;
      }
      productiveDay = WEEKDAYS_MON_FIRST[bestIdx];
    }

    var leastGymDay = null;
    if (totalGym >= 8) {
      var minIdx = 0;
      for (var g = 1; g < 7; g++) {
        if (gymByDow[g] < gymByDow[minIdx]) minIdx = g;
      }
      leastGymDay = WEEKDAYS_MON_FIRST[minIdx];
    }

    if (!productiveDay && !leastGymDay) return null;
    return {
      productiveDay: productiveDay,
      leastGymDay: leastGymDay
    };
  }

  global.DashboardLogic = {
    MONTH_NAMES: MONTH_NAMES,
    MONTHS_SHORT: MONTHS_SHORT,
    pad2: pad2,
    toDateKey: toDateKey,
    fromDateKey: fromDateKey,
    isValidDateKey: isValidDateKey,
    getTodayKey: getTodayKey,
    addDays: addDays,
    daysBetween: daysBetween,
    getDaysInMonth: getDaysInMonth,
    formatHeaderDate: formatHeaderDate,
    formatDayMonth: formatDayMonth,
    formatMonthYear: formatMonthYear,
    formatTime: formatTime,
    getISOWeekInfo: getISOWeekInfo,
    isRepeatingTask: isRepeatingTask,
    getRepeatingIndex: getRepeatingIndex,
    matchesRepeatEntryFast: matchesRepeatEntryFast,
    getTasksForDate: getTasksForDate,
    sortTasks: sortTasks,
    getOverdueSummary: getOverdueSummary,
    getTodayTasksSummary: getTodayTasksSummary,
    getTopFocusTasks: getTopFocusTasks,
    getTodayTimeline: getTodayTimeline,
    getTodayNote: getTodayNote,
    getRevisionDue: getRevisionDue,
    hasTodoContent: hasTodoContent,
    getScorePct: getScorePct,
    getSyllabusCoverage: getSyllabusCoverage,
    getNextUpcomingTest: getNextUpcomingTest,
    getTestScoreTrend: getTestScoreTrend,
    getMistakeSummary: getMistakeSummary,
    getPlannerProgress: getPlannerProgress,
    getSessionStats: getSessionStats,
    getSessionPRs: getSessionPRs,
    getRecentPRs: getRecentPRs,
    computeFourWorkoutStreak: computeFourWorkoutStreak,
    getWeeklyWorkoutsDone: getWeeklyWorkoutsDone,
    getNextWorkoutId: getNextWorkoutId,
    getGymSummary: getGymSummary,
    getGymVolumeTrend: getGymVolumeTrend,
    getBodyweightTrend: getBodyweightTrend,
    getRestDayNudge: getRestDayNudge,
    hasGymContent: hasGymContent,
    buildMonthHeatmapData: buildMonthHeatmapData,
    getMonthSummary: getMonthSummary,
    computeHeatmapStreaks: computeHeatmapStreaks,
    buildYearHeatmapData: buildYearHeatmapData,
    getWeeklyReviewSummary: getWeeklyReviewSummary,
    getWeeklyTaskGoalRing: getWeeklyTaskGoalRing,
    getBestTimeInsights: getBestTimeInsights
  };
})(window);
