(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AdaptiveAI = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STORAGE_KEY = 'inkbrawl_adaptive_ai_v1';
  const WEIGHT_KEYS = [
    'aggression',
    'kiteFactor',
    'dodgeSensitivity',
    'siegeCommitment',
    'bossPriority',
    'roamThreshold',
    'retreatHpRatio',
    'abilityLeadBias'
  ];

  const BOUNDS = {
    aggression: [0.45, 1.32],
    kiteFactor: [0.55, 1.30],
    dodgeSensitivity: [0.45, 1.35],
    siegeCommitment: [0.60, 1.35],
    bossPriority: [0.50, 1.35],
    roamThreshold: [0.40, 1.25],
    retreatHpRatio: [0.22, 0.42],
    abilityLeadBias: [0.35, 1.20]
  };

  const DEFAULT_ROLE_WEIGHTS = {
    top: {
      aggression: 0.92,
      kiteFactor: 0.88,
      dodgeSensitivity: 0.86,
      siegeCommitment: 0.98,
      bossPriority: 0.84,
      roamThreshold: 0.72,
      retreatHpRatio: 0.31,
      abilityLeadBias: 0.78
    },
    bot: {
      aggression: 0.90,
      kiteFactor: 1.02,
      dodgeSensitivity: 0.94,
      siegeCommitment: 0.96,
      bossPriority: 0.88,
      roamThreshold: 0.68,
      retreatHpRatio: 0.33,
      abilityLeadBias: 0.84
    },
    jungle: {
      aggression: 0.96,
      kiteFactor: 0.90,
      dodgeSensitivity: 0.88,
      siegeCommitment: 0.94,
      bossPriority: 1.12,
      roamThreshold: 0.95,
      retreatHpRatio: 0.29,
      abilityLeadBias: 0.82
    }
  };

  function clampVal(key, v) {
    const [lo, hi] = BOUNDS[key] || [0.35, 1.35];
    const n = Number(v);
    if (!Number.isFinite(n)) return (lo + hi) * 0.5;
    return Math.round(Math.max(lo, Math.min(hi, n)) * 1000) / 1000;
  }

  function cloneWeights(src) {
    const out = {};
    WEIGHT_KEYS.forEach((k) => {
      out[k] = clampVal(k, src && src[k] !== undefined ? src[k] : 0.9);
    });
    return out;
  }

  function createDefaultPolicy() {
    return {
      version: 1,
      generation: 1,
      matchesTrained: 0,
      blueWins: 0,
      redWins: 0,
      avgMatchSec: 0,
      skillRating: 1200,
      recentWinRate: 0.5,
      roles: {
        top: cloneWeights(DEFAULT_ROLE_WEIGHTS.top),
        bot: cloneWeights(DEFAULT_ROLE_WEIGHTS.bot),
        jungle: cloneWeights(DEFAULT_ROLE_WEIGHTS.jungle)
      },
      history: []
    };
  }

  function normalizePolicy(raw) {
    const base = createDefaultPolicy();
    if (!raw || typeof raw !== 'object') return base;
    base.generation = Math.max(1, Math.floor(Number(raw.generation) || 1));
    base.matchesTrained = Math.max(0, Math.floor(Number(raw.matchesTrained) || 0));
    base.blueWins = Math.max(0, Math.floor(Number(raw.blueWins) || 0));
    base.redWins = Math.max(0, Math.floor(Number(raw.redWins) || 0));
    base.avgMatchSec = Math.max(0, Number(raw.avgMatchSec) || 0);
    base.skillRating = Math.round(Number(raw.skillRating) || 1200);
    base.recentWinRate = Math.max(0, Math.min(1, Number(raw.recentWinRate ?? 0.5)));
    ['top', 'bot', 'jungle'].forEach((role) => {
      const src = (raw.roles && raw.roles[role]) || DEFAULT_ROLE_WEIGHTS[role];
      base.roles[role] = cloneWeights(src);
    });
    if (Array.isArray(raw.history)) base.history = raw.history.slice(-24);
    return base;
  }

  function getRoleWeights(policy, role) {
    const p = policy || createDefaultPolicy();
    const key = role === 'bot' ? 'bot' : (role === 'jungle' ? 'jungle' : 'top');
    return (p.roles && p.roles[key]) || DEFAULT_ROLE_WEIGHTS[key];
  }

  function loadPolicy(pretrainedOverride) {
    let saved = null;
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        const s = localStorage.getItem(STORAGE_KEY);
        if (s) saved = JSON.parse(s);
      }
    } catch (_) {
      saved = null;
    }
    const pre = pretrainedOverride || (typeof window !== 'undefined' ? window.PRETRAINED_BOT_WEIGHTS : null);
    if (pre && saved) {
      const preGen = Number(pre.generation) || 0;
      const savGen = Number(saved.generation) || 0;
      return normalizePolicy(preGen > savGen ? pre : saved);
    }
    return normalizePolicy(saved || pre || null);
  }

  function savePolicy(policy) {
    const clean = normalizePolicy(policy);
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (_) {
      // Ignore storage quota or sandbox errors
    }
    return clean;
  }

  // Online micro-learning after kills, deaths, turret plates, and objectives
  function recordCombatEvent(policy, role, reward, kind) {
    if (!policy) return policy;
    const w = getRoleWeights(policy, role);
    const step = Math.max(-0.025, Math.min(0.025, reward * 0.012));
    if (kind === 'kill') {
      w.aggression = clampVal('aggression', w.aggression + step);
      w.abilityLeadBias = clampVal('abilityLeadBias', w.abilityLeadBias + step * 0.5);
    } else if (kind === 'death') {
      w.aggression = clampVal('aggression', w.aggression - Math.abs(step) * 0.7);
      w.dodgeSensitivity = clampVal('dodgeSensitivity', w.dodgeSensitivity + Math.abs(step) * 0.65);
      w.kiteFactor = clampVal('kiteFactor', w.kiteFactor + Math.abs(step) * 0.45);
      w.retreatHpRatio = clampVal('retreatHpRatio', w.retreatHpRatio + 0.004);
    } else if (kind === 'turret') {
      w.siegeCommitment = clampVal('siegeCommitment', w.siegeCommitment + Math.abs(step) * 0.9);
    } else if (kind === 'boss') {
      w.bossPriority = clampVal('bossPriority', w.bossPriority + Math.abs(step) * 1.1);
      w.roamThreshold = clampVal('roamThreshold', w.roamThreshold + Math.abs(step) * 0.6);
    } else {
      w.aggression = clampVal('aggression', w.aggression + step * 0.4);
    }
    return policy;
  }

  function mutatePolicy(policy, spread = 0.08, seedFn = Math.random) {
    const out = normalizePolicy(policy);
    ['top', 'bot', 'jungle'].forEach((role) => {
      WEIGHT_KEYS.forEach((k) => {
        const delta = (seedFn() * 2 - 1) * spread;
        out.roles[role][k] = clampVal(k, out.roles[role][k] + delta);
      });
    });
    return out;
  }

  function blendPolicies(basePolicy, winnerPolicy, lr = 0.28) {
    const out = normalizePolicy(basePolicy);
    ['top', 'bot', 'jungle'].forEach((role) => {
      const bw = out.roles[role];
      const ww = getRoleWeights(winnerPolicy, role);
      WEIGHT_KEYS.forEach((k) => {
        bw[k] = clampVal(k, bw[k] * (1 - lr) + ww[k] * lr);
      });
    });
    return out;
  }

  function evolveAfterMatch(policy, summary = {}) {
    const p = normalizePolicy(policy);
    const winner = summary.winner === 'red' ? 'red' : 'blue';
    const matchSec = Math.max(30, Number(summary.durationSec) || 240);
    const prevN = p.matchesTrained;
    p.matchesTrained = prevN + 1;
    p.generation = p.generation + 1;
    if (winner === 'blue') p.blueWins++;
    else p.redWins++;
    p.avgMatchSec = Math.round(((p.avgMatchSec * prevN) + matchSec) / p.matchesTrained);

    // Elo-style internal AI skill progression tracking
    const expected = 0.5;
    const score = winner === 'blue' ? 1 : 0;
    const kFactor = summary.isPlayerAFK ? 16 : 24;
    const ratingGain = summary.playerWon === true ? 18 : (summary.playerWon === false ? 12 : Math.round(kFactor * (score - expected) + 8));
    p.skillRating = Math.max(900, Math.min(2800, p.skillRating + ratingGain));
    p.recentWinRate = Math.round(((p.blueWins / Math.max(1, p.matchesTrained)) * 1000)) / 1000;

    if (summary.winningPolicy) {
      const blended = blendPolicies(p, summary.winningPolicy, 0.25);
      p.roles = blended.roles;
    } else {
      // Gently reinforce decisive ending tempo
      ['top', 'bot', 'jungle'].forEach((role) => {
        const w = p.roles[role];
        if (matchSec > 480) w.siegeCommitment = clampVal('siegeCommitment', w.siegeCommitment + 0.03);
        if (matchSec > 420) w.bossPriority = clampVal('bossPriority', w.bossPriority + 0.025);
      });
    }

    p.history.push({
      gen: p.generation,
      winner,
      sec: Math.round(matchSec),
      rating: p.skillRating
    });
    if (p.history.length > 24) p.history = p.history.slice(-24);

    return savePolicy(p);
  }

  return {
    STORAGE_KEY,
    WEIGHT_KEYS,
    DEFAULT_POLICY: createDefaultPolicy(),
    createDefaultPolicy,
    normalizePolicy,
    getRoleWeights,
    loadPolicy,
    savePolicy,
    recordCombatEvent,
    mutatePolicy,
    blendPolicies,
    evolveAfterMatch
  };
});
