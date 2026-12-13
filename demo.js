/* ==========================================================================
   FILE: demo.js
   Built-in sample data for ?demo mode (relative to current local date)
   Covers all Phase 1 & Phase 2 features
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
    pushTask(L.addDays(todayKey, -3), {
      id: 'demo_od_1',
      title: 'Revise COA pipelining hazards',
      done: false,
      focused: false,
      priority: 'high',
      time: '',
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
      time: '',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: ['backend'],
      notes: '',
      subtasks: [],
      planId: 'plan_sde'
    });

    // Revision tasks ("Revise mistakes: ..." with tag "tests")
    pushTask(todayKey, {
      id: 'demo_rev_1',
      title: 'Revise mistakes: DBMS - DBMS & SQL Mock #2',
      done: false,
      focused: false,
      priority: 'medium',
      time: '',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: ['tests'],
      notes: 'Created from Test Series',
      subtasks: [],
      planId: ''
    });
    pushTask(L.addDays(todayKey, 2), {
      id: 'demo_rev_2',
      title: 'Revise mistakes: OS - OS Full Subject Test',
      done: false,
      focused: false,
      priority: 'medium',
      time: '',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: ['tests'],
      notes: 'Created from Test Series',
      subtasks: [],
      planId: ''
    });

    // Today's tasks (with timed tasks covering past & upcoming hours for Timeline)
    var curHour = ref.getHours();
    var pastTime1 = L.pad2(Math.max(6, curHour - 2)) + ':30';
    var nextHour = Math.min(23, curHour + 1);
    var nextTime = L.pad2(nextHour) + ':00';
    var laterTime = L.pad2(Math.min(23, nextHour + 2)) + ':30';

    pushTask(todayKey, {
      id: 'demo_t_1',
      title: 'Revise Trie & Segment Tree',
      done: false,
      focused: true,
      priority: 'high',
      time: nextTime,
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
      time: laterTime,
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
      time: '',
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
      time: pastTime1,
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
      time: '07:45',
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
      time: '',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: [],
      notes: '',
      subtasks: [],
      planId: 'plan_gate'
    });

    // Future linked task for Planner progress (<100%)
    var tmrKey = L.addDays(todayKey, 1);
    var in3Days = L.addDays(todayKey, 3);
    pushTask(tmrKey, {
      id: 'demo_plan_t1',
      title: 'Compiler LR(1) & SLR parsing table',
      done: false,
      focused: false,
      priority: 'medium',
      time: '10:00',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: ['gate'],
      notes: 'Plan: GATE 2027 Core',
      subtasks: [],
      planId: 'plan_gate'
    });
    pushTask(in3Days, {
      id: 'demo_plan_t2',
      title: 'Write integration tests for auth API',
      done: false,
      focused: false,
      priority: 'medium',
      time: '15:00',
      repeat: { type: 'none', days: [] },
      completedDates: {},
      tags: ['backend'],
      notes: 'Plan: SDE & Backend Prep',
      subtasks: [],
      planId: 'plan_sde'
    });

    // Historical tasks across current & previous month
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
        if (dk === todayKey || dk === L.addDays(todayKey, -1) || dk === L.addDays(todayKey, -3)) continue;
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
      {
        id: 'plan_gate',
        title: 'GATE 2027 Core',
        description: 'Core CS subjects & mock revision',
        steps: [
          {
            id: 'pg_s1',
            title: 'DBMS & CN Core',
            fromDate: todayKey,
            toDate: todayKey,
            linkedEntries: [
              { taskId: 'demo_t_4', date: todayKey },
              { taskId: 'demo_t_6', date: todayKey },
              { taskId: 'demo_t_2', date: todayKey }
            ]
          },
          {
            id: 'pg_s2',
            title: 'Compiler Design',
            fromDate: tmrKey,
            toDate: tmrKey,
            linkedEntries: [{ taskId: 'demo_plan_t1', date: tmrKey }]
          }
        ]
      },
      {
        id: 'plan_sde',
        title: 'SDE & Backend Prep',
        description: 'DSA + backend engineering',
        steps: [
          {
            id: 'ps_s1',
            title: 'Trees & SQL Lab',
            fromDate: todayKey,
            toDate: in3Days,
            linkedEntries: [
              { taskId: 'demo_t_1', date: todayKey },
              { taskId: 'demo_t_3', date: todayKey },
              { taskId: 'demo_plan_t2', date: in3Days }
            ]
          }
        ]
      }
    ];

    // Test series with scores, mistakes, syllabus items, and upcoming dates
    var testSeries = [
      {
        id: 'ts_demo',
        name: 'GATE CS Test Series',
        subjects: [
          {
            id: 'sub_os',
            name: 'Operating Systems',
            syllabus: [
              { id: 'sy_os1', title: 'Process & Threads', done: true },
              { id: 'sy_os2', title: 'CPU Scheduling', done: true },
              { id: 'sy_os3', title: 'Synchronization & Deadlocks', done: true },
              { id: 'sy_os4', title: 'Virtual Memory & Paging', done: false },
              { id: 'sy_os5', title: 'File Systems & Disk', done: false }
            ],
            tests: [
              {
                id: 't_os1',
                name: 'OS Full Subject Test',
                date: L.addDays(todayKey, -10),
                status: 'analysed',
                obtained: 19,
                total: 25,
                mistakes: [
                  { id: 'm1', reason: 'concept' },
                  { id: 'm2', reason: 'silly' },
                  { id: 'm3', reason: 'time' }
                ]
              }
            ]
          },
          {
            id: 'sub_dbms',
            name: 'DBMS',
            syllabus: [
              { id: 'sy_db1', title: 'ER & Relational Model', done: true },
              { id: 'sy_db2', title: 'SQL & Relational Algebra', done: true },
              { id: 'sy_db3', title: 'Normalization (BCNF/3NF)', done: true },
              { id: 'sy_db4', title: 'Transactions & Concurrency', done: true },
              { id: 'sy_db5', title: 'B+ Trees & Indexing', done: false }
            ],
            tests: [
              {
                id: 't_db1',
                name: 'DBMS & SQL Mock #2',
                date: L.addDays(todayKey, -6),
                status: 'analysed',
                obtained: 20.5,
                total: 25,
                mistakes: [
                  { id: 'm4', reason: 'concept' },
                  { id: 'm5', reason: 'silly' }
                ]
              }
            ]
          },
          {
            id: 'sub_cn',
            name: 'Computer Networks',
            syllabus: [
              { id: 'sy_cn1', title: 'IPv4 Subnetting & CIDR', done: true },
              { id: 'sy_cn2', title: 'TCP Flow & Congestion', done: false },
              { id: 'sy_cn3', title: 'Routing Protocols', done: false },
              { id: 'sy_cn4', title: 'Application Layer DNS/HTTP', done: false }
            ],
            tests: [
              {
                id: 't_cn1',
                name: 'CN Topic Quiz',
                date: L.addDays(todayKey, -3),
                status: 'attempted',
                obtained: 14,
                total: 20,
                mistakes: [
                  { id: 'm6', reason: 'concept' },
                  { id: 'm7', reason: 'concept' },
                  { id: 'm8', reason: 'other' }
                ]
              },
              {
                id: 't_cn2',
                name: 'Full Length Mock #5',
                date: L.addDays(todayKey, 4),
                status: 'upcoming',
                obtained: null,
                total: 100,
                mistakes: []
              }
            ]
          },
          {
            id: 'sub_algo',
            name: 'Algorithms',
            syllabus: [
              { id: 'sy_al1', title: 'Asymptotic & Recurrences', done: true },
              { id: 'sy_al2', title: 'Divide & Conquer + Greedy', done: true },
              { id: 'sy_al3', title: 'Dynamic Programming', done: false },
              { id: 'sy_al4', title: 'Graph Shortest Paths', done: false }
            ],
            tests: [
              {
                id: 't_al0',
                name: 'TOC Subject Test #1',
                date: L.addDays(todayKey, -24),
                status: 'analysed',
                obtained: 16,
                total: 25,
                mistakes: [{ id: 'm9', reason: 'time' }]
              },
              {
                id: 't_al1',
                name: 'Algorithms Sectional #3',
                date: L.addDays(todayKey, -1),
                status: 'analysed',
                obtained: 22,
                total: 25,
                mistakes: [{ id: 'm10', reason: 'silly' }]
              }
            ]
          }
        ]
      }
    ];

    var dailyNotes = {};
    dailyNotes[todayKey] = 'Focus on virtual memory page replacement numericals and review SQL query plans before evening.';

    var todoData = {
      version: 12,
      tasks: tasks,
      plans: plans,
      testSeries: testSeries,
      settings: {
        weekStart: 1,
        sortBy: 'time',
        clock24h: false,
        dailyNotes: dailyNotes
      }
    };

    // Gym Data: 3 consecutive days ending yesterday (today has NO gym session -> triggers Rest-day nudge!)
    var weeks = {};
    function addGymSession(dateKey, workoutId, workoutName, prExerciseId, prWeight, prReps, baseWeight) {
      var dt = L.fromDateKey(dateKey);
      var wk = L.getISOWeekInfo(dt).key;
      if (!weeks[wk]) weeks[wk] = { sessions: [] };
      var ts = dt.getTime();
      var exId = prExerciseId || 'lat_pulldown';
      var w = prWeight || baseWeight || 55;
      var r = prReps || 10;
      var sets = {};
      sets[exId] = [
        { reps: r, weight: Math.max(5, w - 2.5), done: true, pr: false },
        { reps: r, weight: w, done: true, pr: Boolean(prExerciseId) }
      ];
      sets.shoulder_press = [
        { reps: 10, weight: 32.5, done: true, pr: false },
        { reps: 9, weight: 32.5, done: true, pr: false }
      ];
      weeks[wk].sessions.push({
        id: 's_' + ts,
        workout: workoutId,
        date: dateKey,
        startedAt: ts,
        activeSeconds: 2280,
        finished: true,
        skipped: [],
        sets: sets,
        planSnapshot: {
          workoutName: workoutName,
          items: [
            { exId: exId, sets: 2, min: 6, max: 10 },
            { exId: 'shoulder_press', sets: 2, min: 8, max: 10 }
          ],
          exercises: {}
        }
      });
    }

    // 3 consecutive finished gym days ending yesterday (-3, -2, -1), none today
    addGymSession(L.addDays(todayKey, -3), 1, 'Push', 'incline_db_press', 27.5, 8);
    addGymSession(L.addDays(todayKey, -2), 2, 'Pull', 'chest_supported_row', 60, 10);
    addGymSession(L.addDays(todayKey, -1), 3, 'Legs', 'leg_press', 150, 8);

    // Additional finished gym sessions over past weeks (total >= 8 in last 84 days for Best-time insight + weekly streak)
    var pastOffsets = [-6, -8, -10, -12, -14, -17, -19, -21, -24, -26, -28, -31];
    var cycle = [
      { id: 4, name: 'Upper' },
      { id: 1, name: 'Push' },
      { id: 2, name: 'Pull' },
      { id: 3, name: 'Legs' }
    ];
    for (var pi = 0; pi < pastOffsets.length; pi++) {
      var dk = L.addDays(todayKey, pastOffsets[pi]);
      var sp = cycle[pi % cycle.length];
      addGymSession(dk, sp.id, sp.name, null, 0, 0, 50);
    }

    var gymData = {
      version: 3,
      weeks: weeks,
      plan: {
        exercises: {
          machine_chest_press: { id: 'machine_chest_press', name: 'Machine Chest Press', unit: 'kg' },
          incline_db_press: { id: 'incline_db_press', name: 'Incline DB Press', unit: 'kg per hand' },
          chest_supported_row: { id: 'chest_supported_row', name: 'Chest-Supported Row', unit: 'kg' },
          leg_press: { id: 'leg_press', name: 'Leg Press', unit: 'kg' },
          shoulder_press: { id: 'shoulder_press', name: 'Shoulder Press', unit: 'kg' }
        },
        workouts: [
          { id: 1, name: 'Push', items: [] },
          { id: 2, name: 'Pull', items: [] },
          { id: 3, name: 'Legs', items: [] },
          { id: 4, name: 'Upper', items: [] }
        ]
      },
      bodyweight: [
        { date: L.addDays(todayKey, -35), weight: 73.6 },
        { date: L.addDays(todayKey, -14), weight: 72.9 },
        { date: L.addDays(todayKey, -3), weight: 72.5 },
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
