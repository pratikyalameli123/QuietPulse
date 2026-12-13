/* ==========================================================================
   FILE: demo.js
   Built-in sample data for ?demo mode (relative to current local date)
   ========================================================================== */
(function (global) {
  'use strict';

  function buildDemoData(now) {
    var L = global.DashboardLogic;
    var ref = now || new Date();
    var todayKey = L.getTodayKey(ref);
    var year = ref.getFullYear();
    var monthIdx = ref.getMonth();
    var todayDay = ref.getDate();

    var prevMonthDate = new Date(year, monthIdx - 1, 1, 12, 0, 0, 0);
    var prevYear = prevMonthDate.getFullYear();
    var prevMonthIdx = prevMonthDate.getMonth();
    var prevDays = L.getDaysInMonth(prevYear, prevMonthIdx);

    function keyInMonth(y, m, d) {
      return y + '-' + L.pad2(m + 1) + '-' + L.pad2(d);
    }

    var tasks = {};
    function pushTask(dateKey, task) {
      if (!tasks[dateKey]) tasks[dateKey] = [];
      tasks[dateKey].push(task);
    }

    // Repeating daily task started in previous month, completed on most days up to today
    var repeatStart = keyInMonth(prevYear, prevMonthIdx, 1);
    var completedDates = {};
    for (var pd = 1; pd <= prevDays; pd++) {
      if (pd % 4 !== 0) completedDates[keyInMonth(prevYear, prevMonthIdx, pd)] = true;
    }
    for (var cd = 1; cd <= todayDay; cd++) {
      if (cd % 5 !== 0) completedDates[keyInMonth(year, monthIdx, cd)] = true;
    }
    completedDates[todayKey] = true;

    pushTask(repeatStart, {
      id: 'demo_rep_1',
      title: 'Solve 2 LeetCode DP / Graph problems',
      done: false,
      focused: false,
      priority: 'medium',
      time: '09:00',
      repeat: { type: 'daily', days: [] },
      completedDates: completedDates,
      tags: ['dsa'],
      notes: 'Timed 45-min practice',
      subtasks: [],
      planId: 'plan_sde',
      fromDate: repeatStart
    });

    // Overdue tasks from past dates
    pushTask(L.addDays(todayKey, -2), {
      id: 'demo_od_1',
      title: 'Revise COA pipelining hazards',
      done: false,
      focused: false,
      priority: 'high',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: ['gate'],
      notes: '',
      subtasks: [],
      planId: 'plan_gate'
    });
    pushTask(L.addDays(todayKey, -1), {
      id: 'demo_od_2',
      title: 'Refactor REST API error middleware',
      done: false,
      focused: false,
      priority: 'medium',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: ['backend'],
      notes: '',
      subtasks: [],
      planId: 'plan_sde'
    });

    // Today's tasks (7 total including repeating task above: 4 done, 3 open & focused)
    pushTask(todayKey, {
      id: 'demo_t_1',
      title: 'Revise Trie & Segment Tree',
      done: false,
      focused: true,
      priority: 'high',
      time: '10:00',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: ['dsa'],
      notes: 'Tree range query patterns',
      subtasks: [],
      planId: 'plan_sde'
    });
    pushTask(todayKey, {
      id: 'demo_t_2',
      title: 'Review OS paging & TLB notes',
      done: false,
      focused: true,
      priority: 'high',
      time: '14:00',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: [],
      notes: 'Virtual memory numericals',
      subtasks: [{ id: 'st1', title: 'Multi-level page table Qs', done: false }],
      planId: 'plan_gate'
    });
    pushTask(todayKey, {
      id: 'demo_t_3',
      title: 'Finish SQL indexing & query plan lab',
      done: false,
      focused: true,
      priority: 'medium',
      time: '18:00',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: [],
      notes: 'PostgreSQL EXPLAIN ANALYZE',
      subtasks: [],
      planId: 'plan_sde'
    });
    pushTask(todayKey, {
      id: 'demo_t_4',
      title: 'Solve 15 DBMS normalization Qs',
      done: true,
      focused: false,
      priority: 'medium',
      time: '08:00',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: [],
      notes: 'BCNF and 3NF decomposition',
      subtasks: [],
      planId: 'plan_gate'
    });
    pushTask(todayKey, {
      id: 'demo_t_5',
      title: 'Algorithms & DP mock practice',
      done: true,
      focused: false,
      priority: 'high',
      time: '11:30',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: [],
      notes: 'Covers both GATE algorithms and SDE DP',
      subtasks: [],
      planId: ''
    });
    pushTask(todayKey, {
      id: 'demo_t_6',
      title: 'Read CN TCP congestion control summary',
      done: true,
      focused: false,
      priority: 'low',
      time: '16:00',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: [],
      notes: '',
      subtasks: [],
      planId: 'plan_gate'
    });

    // Historical tasks across current month (before today) & previous month for heatmap
    var gateTitles = [
      'TOC DFA & pumping lemma drill',
      'Compiler LR(1) parsing review',
      'Discrete math graph theory set',
      'Digital logic K-map practice',
      'Aptitude probability PYQs',
      'OS deadlock & semaphores sheet'
    ];
    var sdeTitles = [
      'Array sliding window problems',
      'Build Node auth service endpoint',
      'Graph BFS/DFS shortest path',
      'Backend project caching layer',
      'Tree LCA & diameter practice'
    ];

    function seedMonthTasks(y, m, maxDay) {
      for (var d = 1; d <= maxDay; d++) {
        var dk = keyInMonth(y, m, d);
        if (dk === todayKey) continue;
        var gCount = (d * 3 + m) % 6;
        for (var g = 0; g < gCount; g++) {
          pushTask(dk, {
            id: 'demo_hg_' + y + '_' + m + '_' + d + '_' + g,
            title: gateTitles[(d + g) % gateTitles.length],
            done: true,
            focused: false,
            priority: 'medium',
            repeat: { type: 'none', days: [] },
            completedDates: {},
            tags: [],
            notes: g === 0 ? 'TOC & Compiler revision' : '',
            subtasks: [],
            planId: 'plan_gate'
          });
        }
        var sCount = (d * 2 + 1) % 5;
        for (var s = 0; s < sCount; s++) {
          pushTask(dk, {
            id: 'demo_hs_' + y + '_' + m + '_' + d + '_' + s,
            title: sdeTitles[(d + s) % sdeTitles.length],
            done: true,
            focused: false,
            priority: 'medium',
            repeat: { type: 'none', days: [] },
            completedDates: {},
            tags: [],
            notes: '',
            subtasks: [{ id: 'sub_' + d + '_' + s, title: 'Implement API unit tests', done: true }],
            planId: ''
          });
        }
      }
    }

    seedMonthTasks(prevYear, prevMonthIdx, prevDays);
    seedMonthTasks(year, monthIdx, todayDay);

    var plans = [
      { id: 'plan_gate', title: 'GATE 2027 Core', description: 'Core CS subjects & mock revision' },
      { id: 'plan_sde', title: 'SDE & Backend Prep', description: 'DSA + backend engineering' }
    ];

    // GATE Tests across previous month and current month
    var testDaysCur = [
      { day: Math.max(1, Math.min(todayDay, 4)), name: 'OS Full Subject Test', status: 'analysed' },
      { day: Math.max(1, Math.min(todayDay, 7)), name: 'DBMS & SQL Mock #2', status: 'analysed' },
      { day: Math.max(1, Math.min(todayDay, 7)), name: 'CN Topic Quiz', status: 'attempted' },
      { day: Math.max(1, Math.min(todayDay, 11)), name: 'GATE Mock Test #4', status: 'attempted' },
      { day: Math.max(1, todayDay), name: 'Algorithms Sectional #3', status: 'analysed' }
    ];
    if (todayDay < 25) {
      testDaysCur.push({ day: Math.min(28, todayDay + 3), name: 'Full Length Mock #5', status: 'upcoming' });
    }

    var testSeries = [
      {
        id: 'ts_demo',
        name: 'GATE CS Test Series',
        subjects: [
          {
            id: 'sub_core',
            name: 'Core CS',
            tests: [
              { id: 't_p1', name: 'TOC Subject Test #1', date: keyInMonth(prevYear, prevMonthIdx, 3), status: 'analysed' },
              { id: 't_p2', name: 'COA Subject Test #1', date: keyInMonth(prevYear, prevMonthIdx, 10), status: 'analysed' },
              { id: 't_p3', name: 'Digital Logic Test', date: keyInMonth(prevYear, prevMonthIdx, 18), status: 'attempted' },
              { id: 't_p4', name: 'Full Mock #3', date: keyInMonth(prevYear, prevMonthIdx, 25), status: 'analysed' }
            ].concat(testDaysCur.map(function (item, idx) {
              return {
                id: 't_c_' + idx,
                name: item.name,
                date: keyInMonth(year, monthIdx, item.day),
                status: item.status
              };
            }))
          }
        ]
      }
    ];

    var todoData = {
      version: 12,
      tasks: tasks,
      plans: plans,
      testSeries: testSeries,
      settings: {
        weekStart: 1,
        sortBy: 'time',
        clock24h: false,
        dailyNotes: {}
      }
    };

    // Gym Data: sessions up to today (current week & past weeks)
    var weeks = {};
    function addGymSession(dateKey, workoutId, workoutName, prExerciseId, prWeight, prReps) {
      var dt = L.fromDateKey(dateKey);
      var wk = L.getISOWeekInfo(dt).key;
      if (!weeks[wk]) weeks[wk] = { sessions: [] };
      var ts = dt.getTime();
      var sets = {};
      if (prExerciseId) {
        sets[prExerciseId] = [
          { reps: prReps, weight: prWeight - 2.5, done: true, pr: false },
          { reps: prReps, weight: prWeight, done: true, pr: true }
        ];
      } else {
        sets.lat_pulldown = [
          { reps: 10, weight: 55, done: true, pr: false },
          { reps: 9, weight: 55, done: true, pr: false }
        ];
      }
      weeks[wk].sessions.push({
        id: 's_' + ts,
        workout: workoutId,
        date: dateKey,
        startedAt: ts,
        activeSeconds: 2280,
        finished: true,
        sets: sets,
        planSnapshot: {
          workoutName: workoutName,
          items: prExerciseId
            ? [{ exId: prExerciseId, sets: 2, min: 6, max: 10 }]
            : [{ exId: 'lat_pulldown', sets: 2, min: 6, max: 10 }],
          exercises: {}
        }
      });
    }

    // Current ISO week sessions on days <= today
    var dayOfWeekMon0 = (ref.getDay() + 6) % 7; // 0 = Mon .. 6 = Sun
    var mondayKey = L.addDays(todayKey, -dayOfWeekMon0);
    var gymOffsetsThisWeek = [0, 2, 4].filter(function (off) { return off <= dayOfWeekMon0; });
    if (gymOffsetsThisWeek.length === 0) gymOffsetsThisWeek = [0];

    var cycle = [
      { id: 1, name: 'Push', prEx: 'incline_db_press', w: 27.5, r: 8 },
      { id: 2, name: 'Pull', prEx: null, w: 0, r: 0 },
      { id: 3, name: 'Legs', prEx: 'leg_press', w: 145, r: 8 }
    ];

    for (var gi = 0; gi < gymOffsetsThisWeek.length; gi++) {
      var sessDate = L.addDays(mondayKey, gymOffsetsThisWeek[gi]);
      var spec = cycle[gi % cycle.length];
      var isLatestPush = gi === gymOffsetsThisWeek.length - 1;
      addGymSession(
        sessDate,
        spec.id,
        spec.name,
        isLatestPush ? 'machine_chest_press' : spec.prEx,
        isLatestPush ? 82.5 : spec.w,
        isLatestPush ? 5 : spec.r
      );
    }

    // Earlier sessions in current month & previous month for heatmap
    var earlierDays = [1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 27];
    for (var pgi = 0; pgi < earlierDays.length; pgi++) {
      var pDay = earlierDays[pgi];
      if (pDay <= prevDays) {
        var pSpec = cycle[pgi % cycle.length];
        addGymSession(keyInMonth(prevYear, prevMonthIdx, pDay), pSpec.id, pSpec.name, null, 0, 0);
      }
      if (pDay < todayDay - dayOfWeekMon0) {
        var cSpec = cycle[(pgi + 1) % cycle.length];
        addGymSession(keyInMonth(year, monthIdx, pDay), cSpec.id, cSpec.name, null, 0, 0);
      }
    }

    var gymData = {
      version: 3,
      weeks: weeks,
      plan: {
        exercises: {
          machine_chest_press: { id: 'machine_chest_press', name: 'Machine Chest Press', unit: 'kg' },
          incline_db_press: { id: 'incline_db_press', name: 'Incline DB Press', unit: 'kg per hand' },
          leg_press: { id: 'leg_press', name: 'Leg Press', unit: 'kg' }
        },
        workouts: [
          { id: 1, name: 'Push', items: [] },
          { id: 2, name: 'Pull', items: [] },
          { id: 3, name: 'Legs', items: [] },
          { id: 4, name: 'Upper', items: [] }
        ]
      },
      bodyweight: [
        { date: L.addDays(todayKey, -7), weight: 72.8 },
        { date: L.addDays(todayKey, -2), weight: 72.5 },
        { date: todayKey, weight: 72.4 }
      ],
      tomorrowPlan: {
        text: 'Rest day & 20 min light mobility. Prep next Upper session.',
        workoutId: 4
      },
      settings: { targetMinutes: 35 }
    };

    return {
      todos: todoData,
      gym: gymData,
      fetchedAt: Date.now()
    };
  }

  global.DashboardDemo = {
    buildDemoData: buildDemoData
  };
})(window);
