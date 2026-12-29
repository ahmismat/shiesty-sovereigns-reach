// SHIESTY — Sovereign's Reach | Supabase Auth, Profiles, Dota-Style Ranked MMR, Friends & Match History
window.ShiestySupabase = (() => {
  const _acctRaw = (typeof location !== 'undefined' ? new URLSearchParams(location.search).get('acct') : '') || '';
  const ACCT_TAG = _acctRaw.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16);
  const GUEST_KEY = ACCT_TAG ? `shiesty_guest_profile_v2_${ACCT_TAG}` : 'shiesty_guest_profile_v2';
  const GUEST_FRIENDS_KEY = ACCT_TAG ? `shiesty_guest_friends_v1_${ACCT_TAG}` : 'shiesty_guest_friends_v1';
  const DIV_ROMAN = ['I', 'II', 'III', 'IV', 'V'];
  const MEDAL_TIERS = [
    { name: 'IRON HERALD', short: 'HERALD', min: 0, max: 1000, color: '#94a3b8' },
    { name: 'BRONZE GUARDIAN', short: 'GUARDIAN', min: 1000, max: 1300, color: '#cd8c52' },
    { name: 'SILVER CRUSADER', short: 'CRUSADER', min: 1300, max: 1600, color: '#cbd5e1' },
    { name: 'GOLD ARCHON', short: 'ARCHON', min: 1600, max: 1900, color: '#f0be42' },
    { name: 'EMERALD LEGEND', short: 'LEGEND', min: 1900, max: 2200, color: '#34d399' },
    { name: 'SAPPHIRE ANCIENT', short: 'ANCIENT', min: 2200, max: 2500, color: '#38bdf8' },
    { name: 'CRIMSON DIVINE', short: 'DIVINE', min: 2500, max: 2900, color: '#f43f5e' },
    { name: 'SOVEREIGN IMMORTAL', short: 'IMMORTAL', min: 2900, max: 9999, color: '#fde047' }
  ];

  let client = null;
  let config = { supabaseUrl: '', supabasePublishableKey: '' };
  let user = null;
  let profile = null;
  let ready = false;
  let listeners = [];

  function computeRank(mmrRaw) {
    const mmr = Math.max(0, Math.round(Number(mmrRaw) || 1200));
    const t = MEDAL_TIERS.find((x) => mmr >= x.min && mmr < x.max) || MEDAL_TIERS[MEDAL_TIERS.length - 1];
    if (t.name === 'SOVEREIGN IMMORTAL') {
      return { tier: t.name, short: t.short, division: '', label: t.name, shortLabel: t.short, color: t.color, mmr, nextMmr: mmr, progressPct: 100 };
    }
    const span = Math.max(1, t.max - t.min);
    const step = span / 5;
    const divIdx = Math.max(0, Math.min(4, Math.floor((mmr - t.min) / step)));
    const roman = DIV_ROMAN[divIdx] || 'I';
    const divStart = Math.round(t.min + divIdx * step);
    const divEnd = Math.round(t.min + (divIdx + 1) * step);
    const progressPct = Math.max(0, Math.min(100, Math.round(((mmr - divStart) / Math.max(1, divEnd - divStart)) * 100)));
    return {
      tier: t.name,
      short: t.short,
      division: roman,
      label: `${t.name} ${roman}`,
      shortLabel: `${t.short} ${roman}`,
      color: t.color,
      mmr,
      nextMmr: divEnd,
      progressPct
    };
  }

  function computeMatchMmrDelta({ won, kills = 0, deaths = 0, assists = 0, cs = 0, dmgDealt = 0, comboFinishers = 0, isMvp = false, winStreak = 0 }) {
    const baseDelta = won ? 25 : -20;
    const rawPerf =
      Math.min(10, kills * 1.4) +
      Math.min(5, assists * 0.7) -
      Math.min(8, deaths * 1.1) +
      Math.min(4, cs * 0.05) +
      Math.min(4, dmgDealt * 0.0005) +
      Math.min(4, comboFinishers * 1.2) +
      (isMvp ? 6 : 0);
    const perfBonus = Math.max(-6, Math.min(18, Math.round(rawPerf)));
    const streakBonus = (won && winStreak >= 2) ? Math.min(6, winStreak * 2) : 0;
    const totalDelta = baseDelta + perfBonus + streakBonus;
    return { totalDelta, baseDelta, perfBonus, streakBonus, mvpBonus: isMvp ? 6 : 0 };
  }

  function emitChange() {
    const snap = getState();
    for (let i = 0; i < listeners.length; i++) {
      try { listeners[i](snap); } catch (_) {}
    }
  }

  function loadGuest() {
    try {
      const raw = localStorage.getItem(GUEST_KEY);
      if (raw) {
        const g = JSON.parse(raw);
        if (g && g.display_name) return g;
      }
    } catch (_) {}
    const rand = Math.floor(1000 + Math.random() * 9000);
    const r = computeRank(1200);
    return {
      id: null, display_name: `Warden${rand}`, favorite_champion: 'jb',
      elo_rating: 1200, peak_elo: 1200, rank_tier: r.label,
      wins: 0, losses: 0, total_kills: 0, total_deaths: 0, total_assists: 0,
      total_cs: 0, total_damage: 0, mvp_count: 0, win_streak: 0, isGuest: true
    };
  }

  function saveGuest(p) {
    try { localStorage.setItem(GUEST_KEY, JSON.stringify(p)); } catch (_) {}
  }

  async function init() {
    try {
      const res = await fetch('./api/config', { cache: 'no-store' });
      if (res.ok) {
        const parsed = await res.json();
        if (parsed && parsed.supabaseUrl) config = parsed;
      }
    } catch (_) {}
    if (!config || !config.supabaseUrl) {
      try {
        const res2 = await fetch('./supabase.config.json', { cache: 'no-store' });
        if (res2.ok) {
          const parsed2 = await res2.json();
          if (parsed2 && parsed2.supabaseUrl) config = parsed2;
        }
      } catch (_) {}
    }

    if (config && config.supabaseUrl && config.supabasePublishableKey && window.supabase && window.supabase.createClient) {
      try {
        const authOpts = { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true };
        if (ACCT_TAG) authOpts.storageKey = `shiesty_sb_auth_${ACCT_TAG}`;
        client = window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey, { auth: authOpts });
        const { data } = await client.auth.getSession();
        user = data?.session?.user || null;
        if (user) await ensureProfile(user);
        client.auth.onAuthStateChange(async (_evt, session) => {
          user = session?.user || null;
          if (user) await ensureProfile(user);
          else profile = loadGuest();
          emitChange();
        });
      } catch (err) {
        console.warn('[Supabase] Init fallback to offline guest:', err?.message || err);
        client = null;
      }
    }
    if (!profile) profile = loadGuest();
    ready = true;
    emitChange();
    return getState();
  }

  async function ensureProfile(u, preferredName = '') {
    if (!client || !u) return null;
    try {
      const { data: existing } = await client.from('profiles').select('*').eq('id', u.id).maybeSingle();
      if (existing) {
        profile = { ...existing, isGuest: false };
        return profile;
      }
      const fallback = preferredName || (u.email ? u.email.split('@')[0] : '') || loadGuest().display_name;
      const cleanName = String(fallback).replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 24) || 'Warden';
      const initRank = computeRank(1200);
      const { data: inserted, error } = await client.from('profiles').insert({
        id: u.id,
        display_name: cleanName.length >= 2 ? cleanName : `${cleanName}_1`,
        favorite_champion: 'jb',
        rank_tier: initRank.label,
        peak_elo: 1200
      }).select().single();
      if (!error && inserted) {
        profile = { ...inserted, isGuest: false };
        return profile;
      }
    } catch (_) {}
    profile = { ...loadGuest(), id: u.id, isGuest: false };
    return profile;
  }

  function getState() {
    const p = profile || loadGuest();
    const rank = computeRank(p.elo_rating || 1200);
    return { ready, configured: Boolean(client), user, profile: p, rank, displayName: p.display_name || 'Warden' };
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  async function signUp(email, password, displayName) {
    if (!client) return { ok: false, error: 'Supabase not configured.' };
    const cleanName = String(displayName || '').trim().slice(0, 24);
    const { data, error } = await client.auth.signUp({ email: String(email).trim(), password: String(password) });
    if (error) return { ok: false, error: error.message };
    if (data?.user) {
      user = data.user;
      if (data.session) await ensureProfile(data.user, cleanName);
      else saveGuest({ ...loadGuest(), display_name: cleanName || loadGuest().display_name });
      emitChange();
    }
    return { ok: true, needsConfirm: !data?.session, user: data?.user };
  }

  async function signIn(email, password) {
    if (!client) return { ok: false, error: 'Supabase not configured.' };
    const { data, error } = await client.auth.signInWithPassword({ email: String(email).trim(), password: String(password) });
    if (error) return { ok: false, error: error.message };
    user = data?.user || null;
    if (user) await ensureProfile(user);
    emitChange();
    return { ok: true, user };
  }

  function signInGuest(displayName) {
    const clean = String(displayName || '').replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 24) || 'Warden';
    const next = { ...loadGuest(), display_name: clean.length >= 2 ? clean : `${clean}1`, isGuest: true };
    saveGuest(next);
    if (!user) profile = next;
    emitChange();
    return { ok: true, profile: next };
  }

  async function signOut() {
    if (client) {
      try { await client.auth.signOut(); } catch (_) {}
    }
    user = null;
    profile = loadGuest();
    emitChange();
  }

  async function updateDisplayName(name) {
    const clean = String(name || '').replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 24);
    if (clean.length < 2) return { ok: false, error: 'Name must be 2–24 characters.' };
    if (client && user) {
      const { data, error } = await client.from('profiles')
        .update({ display_name: clean, updated_at: new Date().toISOString() })
        .eq('id', user.id).select().single();
      if (error) return { ok: false, error: error.message };
      profile = { ...data, isGuest: false };
      emitChange();
      return { ok: true, profile };
    }
    return signInGuest(clean);
  }

  async function fetchLeaderboard(limit = 10) {
    if (!client) return [];
    try {
      const { data, error } = await client
        .from('profiles')
        .select('id, display_name, favorite_champion, rank_tier, elo_rating, wins, losses, total_kills, total_deaths, total_assists, mvp_count')
        .order('elo_rating', { ascending: false })
        .limit(limit);
      return error ? [] : (data || []);
    } catch (_) {
      return [];
    }
  }

  async function fetchOpenLobbies() {
    if (!client) return [];
    try {
      const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { data, error } = await client
        .from('active_lobbies')
        .select('room_code, host_name, mode, status, player_count, max_players, ws_endpoint, updated_at')
        .in('status', ['waiting', 'in_match'])
        .gte('updated_at', cutoff)
        .order('updated_at', { ascending: false })
        .limit(20);
      return error ? [] : (data || []);
    } catch (_) {
      return [];
    }
  }

  async function upsertLobby(room) {
    if (!client || !user || !room || !room.roomCode) return;
    try {
      await client.from('active_lobbies').upsert({
        room_code: String(room.roomCode).toUpperCase(),
        host_id: user.id,
        host_name: String(getState().displayName || 'Host').slice(0, 24),
        mode: room.mode === 'bot' ? 'bot' : 'top',
        status: room.status || 'waiting',
        player_count: Math.max(0, Math.min(8, (room.players || []).length || 1)),
        max_players: room.maxPlayers || 8,
        ws_endpoint: `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}`,
        updated_at: new Date().toISOString()
      });
    } catch (_) {}
  }

  async function closeLobby(roomCode) {
    if (!client || !user || !roomCode) return;
    try {
      await client.from('active_lobbies').delete().eq('room_code', String(roomCode).toUpperCase()).eq('host_id', user.id);
    } catch (_) {}
  }

  // ---- Friends System (Supabase RLS-secured public.friendships + Guest local fallback) ----
  function loadGuestFriends() {
    try { const raw = localStorage.getItem(GUEST_FRIENDS_KEY); return raw ? JSON.parse(raw) : []; } catch (_) { return []; }
  }
  function saveGuestFriends(list) {
    try { localStorage.setItem(GUEST_FRIENDS_KEY, JSON.stringify(list)); } catch (_) {}
  }

  async function listFriends() {
    if (!client || !user) return loadGuestFriends();
    try {
      const { data: rows, error } = await client
        .from('friendships')
        .select('id, requester_id, addressee_id, status')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);
      if (error || !rows || !rows.length) return [];
      const otherIds = [...new Set(rows.map((r) => (r.requester_id === user.id ? r.addressee_id : r.requester_id)))];
      const { data: profs } = await client
        .from('profiles')
        .select('id, display_name, rank_tier, elo_rating, wins, losses')
        .in('id', otherIds);
      const pMap = new Map((profs || []).map((p) => [p.id, p]));
      return rows.map((r) => {
        const otherId = r.requester_id === user.id ? r.addressee_id : r.requester_id;
        const op = pMap.get(otherId) || { id: otherId, display_name: 'Warden', elo_rating: 1200, rank_tier: 'BRONZE GUARDIAN III' };
        return {
          friendshipId: r.id,
          userId: otherId,
          display_name: op.display_name,
          elo_rating: op.elo_rating || 1200,
          rank_tier: op.rank_tier || computeRank(op.elo_rating || 1200).label,
          status: r.status,
          direction: r.requester_id === user.id ? 'outgoing' : 'incoming'
        };
      });
    } catch (_) {
      return [];
    }
  }

  async function addFriendByName(name) {
    const clean = String(name || '').trim().slice(0, 24);
    if (clean.length < 2) return { ok: false, error: 'Enter a display name (2+ chars).' };
    if (!client || !user) {
      const cur = loadGuestFriends();
      if (cur.some((f) => f.display_name.toLowerCase() === clean.toLowerCase())) return { ok: false, error: 'Already in friends list.' };
      cur.push({ friendshipId: `local_${Date.now()}`, userId: null, display_name: clean, elo_rating: 1200, rank_tier: 'SIGN IN TO SYNC', status: 'accepted', direction: 'outgoing', isLocal: true });
      saveGuestFriends(cur);
      return { ok: true, localOnly: true };
    }
    try {
      const { data: matches } = await client
        .from('profiles')
        .select('id, display_name')
        .ilike('display_name', clean)
        .limit(1);
      const target = matches && matches[0];
      if (!target) return { ok: false, error: `No player named "${clean}" found yet.` };
      if (target.id === user.id) return { ok: false, error: 'You cannot add yourself.' };
      const { error } = await client.from('friendships').insert({ requester_id: user.id, addressee_id: target.id, status: 'pending' });
      if (error) return { ok: false, error: error.code === '23505' ? 'Friend request already exists.' : error.message };
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || 'Friend request failed.' };
    }
  }

  async function acceptFriend(friendshipId) {
    if (!client || !user) return { ok: false };
    const { error } = await client.from('friendships')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', friendshipId)
      .eq('addressee_id', user.id);
    return { ok: !error, error: error?.message };
  }

  async function removeFriend(friendshipId) {
    if (!client || !user) {
      saveGuestFriends(loadGuestFriends().filter((f) => f.friendshipId !== friendshipId));
      return { ok: true };
    }
    const { error } = await client.from('friendships').delete().eq('id', friendshipId);
    return { ok: !error, error: error?.message };
  }

  async function recordMatchResult({ roomCode, mode, winnerTeam, durationSec, blueKills, redKills, champions, playerTeam, isMvp = false }) {
    const me = (champions || []).find((c) => c.isPlayer);
    const won = winnerTeam === playerTeam;
    const baseProfile = profile || loadGuest();
    const oldElo = Math.round(baseProfile.elo_rating || 1200);
    const oldRank = computeRank(oldElo);
    const nextStreak = won ? ((baseProfile.win_streak || 0) + 1) : 0;
    const mmrCalc = computeMatchMmrDelta({
      won,
      kills: me?.kills || 0,
      deaths: me?.deaths || 0,
      assists: me?.assists || 0,
      cs: me?.cs || 0,
      dmgDealt: me?.dmgDealt || 0,
      comboFinishers: me?.comboFinishers || 0,
      isMvp: Boolean(isMvp),
      winStreak: nextStreak
    });
    const newElo = Math.max(400, oldElo + mmrCalc.totalDelta);
    const newRank = computeRank(newElo);
    const promoted = MEDAL_TIERS.findIndex((t) => t.name === newRank.tier) > MEDAL_TIERS.findIndex((t) => t.name === oldRank.tier) || newRank.label !== oldRank.label && newElo > oldElo;
    const updatedFields = {
      favorite_champion: me?.def?.id || baseProfile.favorite_champion || 'jb',
      elo_rating: newElo,
      peak_elo: Math.max(baseProfile.peak_elo || 1200, newElo),
      rank_tier: newRank.label,
      wins: (baseProfile.wins || 0) + (won ? 1 : 0),
      losses: (baseProfile.losses || 0) + (won ? 0 : 1),
      total_kills: (baseProfile.total_kills || 0) + Math.round(me?.kills || 0),
      total_deaths: (baseProfile.total_deaths || 0) + Math.round(me?.deaths || 0),
      total_assists: (baseProfile.total_assists || 0) + Math.round(me?.assists || 0),
      total_cs: (baseProfile.total_cs || 0) + Math.round(me?.cs || 0),
      total_damage: Math.round((baseProfile.total_damage || 0) + Math.round(me?.dmgDealt || 0)),
      mvp_count: (baseProfile.mvp_count || 0) + (isMvp ? 1 : 0),
      win_streak: nextStreak
    };
    const resultSummary = { ok: true, mmrDelta: mmrCalc, oldElo, newElo, oldRank, rank: newRank, promoted, syncedCloud: false };

    if (!client || !user) {
      profile = { ...baseProfile, ...updatedFields, isGuest: true };
      saveGuest(profile);
      emitChange();
      return resultSummary;
    }

    try {
      const { data: matchRow, error: mErr } = await client.from('matches').insert({
        room_code: String(roomCode || 'SOLO').slice(0, 12),
        mode: mode === 'bot' ? 'bot' : 'top',
        winner_team: winnerTeam === 'red' ? 'red' : 'blue',
        duration_sec: Math.max(0, Math.round(durationSec || 0)),
        blue_kills: Math.max(0, Math.round(blueKills || 0)),
        red_kills: Math.max(0, Math.round(redKills || 0)),
        reported_by: user.id
      }).select('id').single();

      if (!mErr && matchRow) {
        const participants = (champions || []).map((c) => ({
          match_id: matchRow.id,
          user_id: c.isPlayer ? user.id : null,
          player_name: c.isPlayer ? getState().displayName : (c.displayName || c.def?.name || 'Bot'),
          champion_id: c.def?.id || 'jb',
          team: c.team === 'red' ? 'red' : 'blue',
          kills: Math.max(0, Math.round(c.kills || 0)),
          deaths: Math.max(0, Math.round(c.deaths || 0)),
          assists: Math.max(0, Math.round(c.assists || 0)),
          cs: Math.max(0, Math.round(c.cs || 0)),
          dmg_dealt: Math.max(0, Math.round(c.dmgDealt || 0)),
          is_bot: !c.isPlayer && !c.remoteClientId,
          won: c.team === winnerTeam
        }));
        await client.from('match_participants').insert(participants);
      }

      const { data: updated } = await client.from('profiles').update({
        ...updatedFields,
        updated_at: new Date().toISOString()
      }).eq('id', user.id).select().single();
      if (updated) {
        profile = { ...updated, isGuest: false };
        resultSummary.syncedCloud = true;
      } else {
        profile = { ...baseProfile, ...updatedFields, isGuest: false };
      }
      emitChange();
      return resultSummary;
    } catch (err) {
      profile = { ...baseProfile, ...updatedFields, isGuest: false };
      emitChange();
      return { ...resultSummary, error: err?.message || String(err) };
    }
  }

  return {
    init,
    getState,
    getClient: () => client,
    onChange,
    computeRank,
    computeMatchMmrDelta,
    signUp,
    signIn,
    signInGuest,
    signOut,
    updateDisplayName,
    fetchLeaderboard,
    fetchOpenLobbies,
    upsertLobby,
    closeLobby,
    listFriends,
    addFriendByName,
    acceptFriend,
    removeFriend,
    recordMatchResult
  };
})();
