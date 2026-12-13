/* ==========================================================================
   FILE: sync.js
   Read-only Supabase Auth + GET-only Data Fetch & Offline Cache
   ========================================================================== */
(function (global) {
  'use strict';

  var SUPABASE_URL = 'https://guqxxjtljodtbvmegizg.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_hqE8CojYTDw_0vquuoV3vg_BSuCeBU2';

  var SESSION_STORAGE_KEY = 'dashboard.session';
  var CACHE_STORAGE_KEY = 'dashboard.cache';

  var refreshPromise = null;

  function readStorage(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      if (value === null || value === undefined) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify(value));
      }
    } catch (e) {}
  }

  function normalizeSessionPayload(raw) {
    if (!raw || !raw.access_token || !raw.refresh_token || !raw.user || !raw.user.id) {
      throw new Error('Unexpected authentication response from Supabase.');
    }
    var expiresIn = Number(raw.expires_in) || 3600;
    return {
      access_token: raw.access_token,
      refresh_token: raw.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + expiresIn,
      user: {
        id: raw.user.id,
        email: raw.user.email || ''
      }
    };
  }

  function getSession() {
    var s = readStorage(SESSION_STORAGE_KEY);
    if (!s || typeof s !== 'object' || !s.access_token || !s.user || !s.user.id) return null;
    return s;
  }

  function saveSession(session) {
    writeStorage(SESSION_STORAGE_KEY, session);
  }

  function unwrapDataset(raw) {
    var cur = raw;
    for (var depth = 0; depth < 2; depth++) {
      if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return null;
      if (cur.data && typeof cur.data === 'object' && !Array.isArray(cur.data)
          && !cur.tasks && !cur.weeks && !cur.plan && !cur.testSeries) {
        cur = cur.data;
        continue;
      }
      return cur;
    }
    return cur;
  }

  function getCachedData() {
    var c = readStorage(CACHE_STORAGE_KEY);
    if (!c || typeof c !== 'object') return null;
    return {
      todos: unwrapDataset(c.todos),
      gym: unwrapDataset(c.gym),
      fetchedAt: Number(c.fetchedAt) || 0,
      todosUpdatedAt: c.todosUpdatedAt || '',
      gymUpdatedAt: c.gymUpdatedAt || ''
    };
  }

  function saveCachedData(cacheObj) {
    writeStorage(CACHE_STORAGE_KEY, cacheObj);
  }

  async function signIn(email, password) {
    var cleanEmail = typeof email === 'string' ? email.trim() : '';
    if (!cleanEmail || !password) {
      throw new Error('Enter both email and password.');
    }

    var resp = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY
      },
      body: JSON.stringify({ email: cleanEmail, password: password })
    });

    var payload = await resp.json().catch(function () { return {}; });
    if (!resp.ok) {
      throw new Error(payload.error_description || payload.msg || 'Invalid email or password.');
    }

    var normalized = normalizeSessionPayload(payload);
    saveSession(normalized);
    return normalized;
  }

  function signOut() {
    // Read-only policy: clear local session & cache only, no POST to /logout.
    saveSession(null);
    saveCachedData(null);
  }

  async function refreshSession() {
    var session = getSession();
    if (!session || !session.refresh_token) return null;
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async function () {
      try {
        var resp = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: SUPABASE_ANON_KEY
          },
          body: JSON.stringify({ refresh_token: session.refresh_token })
        });
        if (!resp.ok) {
          if (resp.status === 400 || resp.status === 401) {
            saveSession(null);
          }
          return null;
        }
        var payload = await resp.json();
        var normalized = normalizeSessionPayload(payload);
        saveSession(normalized);
        return normalized.access_token;
      } catch (e) {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  }

  async function getValidAccessToken() {
    var session = getSession();
    if (!session || !session.access_token) return null;
    var nowSec = Math.floor(Date.now() / 1000);
    if (session.expires_at && session.expires_at - nowSec > 60) {
      return session.access_token;
    }
    return refreshSession();
  }

  async function fetchTableRow(tableName, token, userId) {
    var url = SUPABASE_URL + '/rest/v1/' + tableName +
      '?user_id=eq.' + encodeURIComponent(userId) +
      '&select=data,updated_at';

    var resp = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + token
      }
    });

    if (!resp.ok) {
      var errText = await resp.text().catch(function () { return ''; });
      var err = new Error(errText || ('Failed to load ' + tableName + ' (' + resp.status + ').'));
      err.status = resp.status;
      throw err;
    }

    var rows = await resp.json();
    // Missing row is an empty state, not an error.
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  }

  async function fetchTableWithRetry(tableName, token, userId) {
    try {
      var row = await fetchTableRow(tableName, token, userId);
      return { ok: true, row: row };
    } catch (err) {
      if (err && err.status === 401) {
        var freshToken = await refreshSession();
        if (!freshToken) {
          return { ok: false, unauthenticated: true, error: 'Session expired — please sign in again.' };
        }
        try {
          var retryRow = await fetchTableRow(tableName, freshToken, userId);
          return { ok: true, row: retryRow };
        } catch (retryErr) {
          return { ok: false, error: retryErr.message || ('Failed to load ' + tableName) };
        }
      }
      return { ok: false, error: (err && err.message) || ('Failed to load ' + tableName) };
    }
  }

  async function fetchDashboardData() {
    var session = getSession();
    if (!session || !session.user) {
      return { status: 'signed_out' };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { status: 'offline', cached: getCachedData() };
    }

    var token = await getValidAccessToken();
    if (!token) {
      return { status: 'unauthenticated' };
    }

    var userId = session.user.id;
    var results = await Promise.all([
      fetchTableWithRetry('user_todos', token, userId),
      fetchTableWithRetry('user_gym', token, userId)
    ]);

    var todoRes = results[0];
    var gymRes = results[1];

    if (todoRes.unauthenticated || gymRes.unauthenticated) {
      return { status: 'unauthenticated' };
    }

    var prevCache = getCachedData() || {};
    var nowMs = Date.now();

    if (!todoRes.ok && !gymRes.ok) {
      return {
        status: 'error',
        todosError: todoRes.error,
        gymError: gymRes.error,
        cached: prevCache
      };
    }

    var nextCache = {
      todos: todoRes.ok ? (todoRes.row ? unwrapDataset(todoRes.row.data) : null) : unwrapDataset(prevCache.todos),
      gym: gymRes.ok ? (gymRes.row ? unwrapDataset(gymRes.row.data) : null) : unwrapDataset(prevCache.gym),
      fetchedAt: nowMs,
      todosUpdatedAt: todoRes.ok ? (todoRes.row && todoRes.row.updated_at ? todoRes.row.updated_at : '') : (prevCache.todosUpdatedAt || ''),
      gymUpdatedAt: gymRes.ok ? (gymRes.row && gymRes.row.updated_at ? gymRes.row.updated_at : '') : (prevCache.gymUpdatedAt || '')
    };

    saveCachedData(nextCache);

    return {
      status: 'ok',
      todos: nextCache.todos,
      gym: nextCache.gym,
      todosOk: todoRes.ok,
      gymOk: gymRes.ok,
      todosError: todoRes.ok ? '' : todoRes.error,
      gymError: gymRes.ok ? '' : gymRes.error,
      fetchedAt: nowMs
    };
  }

  global.DashboardSync = {
    getSession: getSession,
    getCachedData: getCachedData,
    signIn: signIn,
    signOut: signOut,
    fetchDashboardData: fetchDashboardData
  };
})(window);
