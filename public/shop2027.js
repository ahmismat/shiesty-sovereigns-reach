/* ============================================================================
   SHIESTY — Sovereign's Reach | Authentic LoL-Style Item Shop (v=81)
   Owns #shop-modal DOM when mounted via window.Shop2027.mount(api).
   Exposes: window.Shop2027 = { mount(api), refresh(force) }
   ============================================================================ */
(function () {
  'use strict';

  const IMG_V = 'v=84';
  const MAX_BAG_SLOTS = 6;
  const SELL_REFUND_RATE = 0.7;

  // --- Minimal crisp geometric inline SVG glyphs (LoL stat rail aesthetic) ---
  const SVG_ICONS = {
    grid: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1.5" y="1.5" width="3.5" height="3.5" rx="0.5"/><rect x="6.25" y="1.5" width="3.5" height="3.5" rx="0.5"/><rect x="11" y="1.5" width="3.5" height="3.5" rx="0.5"/><rect x="1.5" y="6.25" width="3.5" height="3.5" rx="0.5"/><rect x="6.25" y="6.25" width="3.5" height="3.5" rx="0.5"/><rect x="11" y="6.25" width="3.5" height="3.5" rx="0.5"/><rect x="1.5" y="11" width="3.5" height="3.5" rx="0.5"/><rect x="6.25" y="11" width="3.5" height="3.5" rx="0.5"/><rect x="11" y="11" width="3.5" height="3.5" rx="0.5"/></svg>',
    ad: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 2.5L6.5 9.5"/><path d="M10.5 2.5h3v3"/><path d="M5 8l3 3"/><path d="M3 13l3.2-3.2"/><path d="M2.5 11.5l2 2"/></svg>',
    range: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="4.5"/><circle cx="8" cy="8" r="1.2" fill="currentColor"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2"/></svg>',
    ap: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.5l2.2 4.3L14.5 8l-4.3 2.2L8 14.5l-2.2-4.3L1.5 8l4.3-2.2z"/></svg>',
    tank: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.6L13 3.6v4.2c0 3.2-2.2 5.4-5 6.6-2.8-1.2-5-3.4-5-6.6V3.6L8 1.6z"/></svg>',
    heal: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>',
    boots: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 2.5h4.5v5.5L13 10.5V13H3.5v-2.2L5 9.2V2.5z"/><path d="M2 5.5h2.2M1.5 7.8h2"/></svg>',
    star: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.5l2 4.2 4.5.6-3.3 3.1.8 4.6L8 11.8 4 14l.8-4.6L1.5 6.3 6 5.7z"/></svg>',
    crown: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M2 12l1.2-6.5L6.5 9 8 3.5 9.5 9l3.3-3.5L14 12z"/><path d="M2.5 13.5h11"/></svg>',
    gem: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 2.5h7L14 6.2 8 13.5 2 6.2z"/><path d="M2 6.2h12"/></svg>',
    search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg>',
    sort: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3v10M2.8 5.2L5 3l2.2 2.2M11 13V3M8.8 10.8L11 13l2.2-2.2"/></svg>',
    check: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.3 3.3L13 4.8"/></svg>',
    lock: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5a2.5 2.5 0 015 0v2"/></svg>',
    coin: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#d9a63a" stroke="#fff0b3" stroke-width="1"/><circle cx="8" cy="8" r="4.2" fill="none" stroke="#6c4910" stroke-width="1"/><path d="M8 5.2l1.8 2.8L8 10.8 6.2 8z" fill="#fff2be"/></svg>',
    shop: '<svg viewBox="0 0 16 16" fill="none" stroke="#e8c97a" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.5h11l-1 7h-9z"/><path d="M5 6.5V5a3 3 0 016 0v1.5"/></svg>',
    undo: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 3.5L2.5 6.5l3 3"/><path d="M3 6.5h6.2a4.3 4.3 0 010 8.6H7"/></svg>'
  };

  // --- Filter rail definitions ---
  const STAT_FILTERS = [
    { key: 'ALL', label: 'ALL', short: 'ALL', icon: 'grid' },
    { key: 'AD', label: 'ATTACK (AD)', short: 'AD', icon: 'ad' },
    { key: 'RANGE', label: 'RANGE', short: 'RNG', icon: 'range' },
    { key: 'AP', label: 'ABILITY (AP)', short: 'AP', icon: 'ap' },
    { key: 'TANK', label: 'TANK & ARMOR', short: 'TANK', icon: 'tank' },
    { key: 'HEALING', label: 'HEALING', short: 'HEAL', icon: 'heal' },
    { key: 'BOOTS', label: 'BOOTS', short: 'BOOT', icon: 'boots' }
  ];

  const TIER_FILTERS = [
    { key: 'STARTERS', label: 'STARTERS', icon: 'star' },
    { key: 'MYTHIC', label: 'MYTHICS', icon: 'crown' },
    { key: 'LEGEND', label: 'LEGENDS', icon: 'gem' }
  ];

  const ALL_ITEMS_SECTIONS = [
    { title: 'STARTERS & TONICS', match: (i) => i.tier === 'consumable' || i.tier === 'starter' },
    { title: 'BOOTS', match: (i) => i.tier === 'boots' || Boolean(i.isBoots) },
    { title: 'BASIC COMPONENTS', match: (i) => i.tier === 'basic' },
    { title: 'EPIC', match: (i) => i.tier === 'epic' },
    { title: 'MYTHIC & LEGENDARY', match: (i) => i.tier === 'mythic' || i.tier === 'legend' || Boolean(i.isMythic) || Boolean(i.isLegend) }
  ];

  // Champion-specific recommended builds (aligned with game.js RECOMMENDED_BUILDS)
  const CHAMP_REC_MAP = {
    jb:          { starter: ['iron_dirk', 'swiftblade_charm'], core: ['dawnbreaker', 'skyreach_halberd', 'night_shiv'], boots: 'skyhopper_boots', sit: ['exec_hook', 'spirit_aegis', 'keen_scope'], archetype: 'DUELIST', note: 'Agile melee skirmisher — rush Dawnbreaker & mid-air engages.' },
    abu:         { starter: ['oaken_targe', 'menders_blossom'], core: ['heartbloom_chalice', 'spirit_aegis', 'bastion_heart'], boots: 'ironwill_treads', sit: ['rime_spindle', 'rapidfire_longbow', 'exec_hook'], archetype: 'VANGUARD', note: 'Ranged monarch tank — hold lanes with sustain & spell shield.' },
    uncle_lu:    { starter: ['tracker_idol', 'runed_band'], core: ['whispering_orrery', 'skyreach_halberd', 'rime_spindle'], boots: 'tidewalker_boots', sit: ['kings_laurel', 'spirit_aegis', 'exec_hook'], archetype: 'MAGE', note: 'Chaos artificer — roam river freely with Tidewalker & burn.' },
    icy_bur:     { starter: ['iron_dirk', 'oaken_targe'], core: ['dawnbreaker', 'skyreach_halberd', 'crimson_chalice'], boots: 'ironwill_treads', sit: ['spirit_aegis', 'rime_spindle', 'night_shiv'], archetype: 'DUELIST', note: 'Glacier bruiser — stick to targets with Tenacity & cleave.' },
    demon:       { starter: ['iron_dirk', 'tracker_idol'], core: ['dawnbreaker', 'skyreach_halberd', 'crimson_chalice'], boots: 'tidewalker_boots', sit: ['kings_laurel', 'spirit_aegis', 'night_shiv'], archetype: 'DUELIST', note: 'Aggressive android diver — river ganks & anti-heal shred.' },
    ultra:       { starter: ['runed_band', 'apprentice_wand'], core: ['whispering_orrery', 'rapidfire_longbow', 'kings_laurel'], boots: 'vanguard_sabatons', sit: ['rime_spindle', 'keen_scope', 'spirit_aegis'], archetype: 'MAGE', note: 'Long-range paragon — poke hard with spell burn & range.' },
    smoke:       { starter: ['menders_blossom', 'spring_vial'], core: ['heartbloom_chalice', 'spirit_aegis', 'rime_spindle'], boots: 'tidewalker_boots', sit: ['whispering_orrery', 'exec_hook', 'bastion_heart'], archetype: 'VANGUARD', note: 'Plague alchemist — out-sustain skirmishes & mend allies.' },
    sprite626:   { starter: ['oaken_targe', 'menders_blossom'], core: ['bastion_heart', 'spirit_aegis', 'skyreach_halberd'], boots: 'skyhopper_boots', sit: ['rime_spindle', 'crimson_chalice', 'heartbloom_chalice'], archetype: 'VANGUARD', note: 'Bridge watchman — max HP shield & aerial bonk engages.' },
    jay_money:   { starter: ['iron_dirk', 'swiftblade_charm'], core: ['gale_recurve', 'rapidfire_longbow', 'dawnbreaker'], boots: 'vanguard_sabatons', sit: ['keen_scope', 'kings_laurel', 'exec_hook'], archetype: 'MARKSMAN', note: 'Cash carry — stack attack speed, crit & lethal range.' },
    king_jan_un: { starter: ['oaken_targe', 'runed_band'], core: ['bastion_heart', 'rapidfire_longbow', 'kings_laurel'], boots: 'ironwill_treads', sit: ['whispering_orrery', 'spirit_aegis', 'rime_spindle'], archetype: 'MARKSMAN', note: 'Artillery tank — durable siege range & armor/MR shred.' }
  };

  // Curated role-grouped Item Sets tab
  const ITEM_SETS = [
    {
      id: 'DUELIST',
      title: 'DUELIST / AD',
      subtitle: 'Auto-attack shred, lifesteal, anti-heal & finisher dueling',
      icon: 'ad',
      items: ['iron_dirk', 'swiftblade_charm', 'vanguard_sabatons', 'iron_shortsword', 'broad_steel', 'serrated_claymore', 'exec_hook', 'dawnbreaker', 'night_shiv', 'crimson_chalice', 'kings_laurel']
    },
    {
      id: 'MAGE',
      title: 'MAGE / AP',
      subtitle: 'Spell burst, cooldown haste, burn DPS & magic penetration',
      icon: 'ap',
      items: ['runed_band', 'apprentice_wand', 'amber_lens', 'ironwill_treads', 'runed_catalyst', 'pocket_sundial', 'whispering_orrery', 'rime_spindle', 'kings_laurel', 'heartbloom_chalice']
    },
    {
      id: 'VANGUARD',
      title: 'VANGUARD / TANK',
      subtitle: 'Frontline HP, armor, spirit resist, tenacity & team sustain',
      icon: 'tank',
      items: ['oaken_targe', 'menders_blossom', 'ironwill_treads', 'cloth_brigandine', 'ruby_gem', 'null_magic_charm', 'giants_buckle', 'mending_mantle', 'bastion_heart', 'spirit_aegis', 'skyreach_halberd', 'heartbloom_chalice']
    },
    {
      id: 'MARKSMAN',
      title: 'MARKSMAN / RANGE',
      subtitle: 'Extended attack range, crit scaling, attack speed & kiting',
      icon: 'range',
      items: ['swiftblade_charm', 'tracker_idol', 'vanguard_sabatons', 'recurve_twig', 'broad_steel', 'keen_scope', 'serrated_claymore', 'gale_recurve', 'rapidfire_longbow', 'dawnbreaker']
    }
  ];

  // --- Module state ---
  let api = null;
  let modalEl = null;
  let mounted = false;
  let mutationObs = null;
  let resizeObs = null;

  let state = {
    tab: 'recommended',   // 'recommended' | 'all' | 'sets'
    filter: 'ALL',        // 'ALL' | 'AD' | 'RANGE' | 'AP' | 'TANK' | 'HEALING' | 'BOOTS' | 'STARTERS' | 'MYTHIC' | 'LEGEND'
    sort: 'tier',         // 'tier' | 'asc' | 'desc'
    search: '',
    selectedId: 'dawnbreaker',
    flashItemId: '',
    flashTimer: 0,
    bagFlashIdx: -1,
    bagFlashCls: '',
    bagFlashTimer: 0
  };
  let wasModalHidden = true;

  let lastDataSig = '';
  let lastViewSig = '';
  let lastAffordSig = '';
  let lastRenderedGold = -1;
  let dirtyWhileHidden = true;
  let dom = {};

  // --- Helpers ---
  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatGold(n) {
    const val = Math.max(0, Math.floor(Number(n) || 0));
    return val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function getPlayerSafe() {
    try { return api && typeof api.getPlayer === 'function' ? api.getPlayer() : null; }
    catch (_) { return null; }
  }

  function getItemsSafe() {
    try {
      const list = api && typeof api.getItems === 'function' ? api.getItems() : [];
      return Array.isArray(list) ? list.filter(Boolean) : [];
    } catch (_) { return []; }
  }

  function findItem(items, id) {
    return items.find((it) => it && it.id === id) || null;
  }

  function uiIcon(id, alt, fallbackKey) {
    const fbKey = fallbackKey || id;
    if (fbKey === 'coin' || fbKey === 'shop' || id === 'gold' || id === 'shop') {
      return SVG_ICONS[fbKey === 'coin' || id === 'gold' ? 'coin' : 'shop'] || '';
    }
    const fb = SVG_ICONS[fbKey] || '';
    if (id) {
      return `<img src="assets/ui/${encodeURIComponent(id)}.png?v=84" alt="${escHtml(alt || id)}" data-ls-hide-err="1"/>`;
    }
    return fb;
  }

  function itemIconHtml(itemOrId, nameOpt) {
    const id = typeof itemOrId === 'string' ? itemOrId : (itemOrId?.id || '');
    const name = nameOpt || (typeof itemOrId === 'object' ? itemOrId?.name : '') || id;
    const mono = String(name || id || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '?';
    if (api && typeof api.itemImgHtml === 'function') {
      try {
        const custom = api.itemImgHtml(id, name);
        if (typeof custom === 'string' && custom.trim()) return custom;
      } catch (_) { /* fall through */ }
    }
    const src = `assets/items/${encodeURIComponent(id)}.png?${IMG_V}`;
    return `<img src="${src}" alt="${escHtml(name)}" draggable="false" data-ls-mono="${escHtml(mono)}"/>`;
  }

  function normalizeQuote(champ, item) {
    const cost = Math.max(0, Math.round(Number(item?.cost) || 0));
    const gold = Math.floor(Number(champ?.gold) || 0);
    const inv = Array.isArray(champ?.inventory) ? champ.inventory : [];
    const exactOwnedCount = inv.filter((o) => o && o.id === item?.id).length;

    if (item && item.isConsumable) {
      const missingGold = Math.max(0, Math.ceil(cost - gold));
      return {
        combineCost: cost,
        discount: 0,
        ownedIndices: [],
        ownedParts: [],
        mythBlocked: false,
        bootsBlocked: false,
        slotsAfter: inv.length,
        bagFull: false,
        missingGold,
        canAfford: Boolean(champ && gold >= cost),
        exactOwnedCount
      };
    }

    let raw = null;
    try {
      raw = api && typeof api.getQuote === 'function' ? api.getQuote(champ, item) : null;
    } catch (_) { raw = null; }

    const combineCost = raw
      ? (Number.isFinite(raw.combineCost) ? Math.max(0, raw.combineCost)
        : (Number.isFinite(raw.totalCost) ? Math.max(0, raw.totalCost) : cost))
      : cost;
    const discount = raw && Number.isFinite(raw.discount)
      ? Math.max(0, raw.discount)
      : Math.max(0, cost - combineCost);
    const ownedIndices = Array.isArray(raw?.ownedIndices) ? raw.ownedIndices.slice() : [];
    const ownedParts = Array.isArray(raw?.ownedParts) ? raw.ownedParts.slice() : ownedIndices;
    const mythBlocked = Boolean(raw?.mythBlocked ?? (item?.isMythic && inv.some((o) => o && o.isMythic)));
    const bootsBlocked = Boolean(raw?.bootsBlocked ?? (item?.isBoots && inv.some((o, i) => o && o.isBoots && !ownedIndices.includes(i))));
    const slotsAfter = Number.isFinite(raw?.slotsAfter)
      ? raw.slotsAfter
      : (inv.length - ownedIndices.length + 1);
    const bagFull = slotsAfter > MAX_BAG_SLOTS;
    const missingGold = Number.isFinite(raw?.missingGold)
      ? Math.max(0, Math.ceil(raw.missingGold))
      : Math.max(0, Math.ceil(combineCost - gold));
    const canAfford = raw && typeof raw.canAfford === 'boolean'
      ? raw.canAfford
      : Boolean(champ && gold >= combineCost && !bagFull && !mythBlocked && !bootsBlocked);

    return {
      combineCost,
      discount,
      ownedIndices,
      ownedParts,
      mythBlocked,
      bootsBlocked,
      slotsAfter,
      bagFull,
      missingGold,
      canAfford,
      exactOwnedCount
    };
  }

  function itemMatchesFilter(item, filterKey) {
    if (!item) return false;
    const tags = Array.isArray(item.tags) ? item.tags : [];
    switch (filterKey) {
      case 'ALL':      return true;
      case 'AD':       return tags.includes('AD') || tags.includes('CRIT');
      case 'RANGE':    return tags.includes('RANGE') || Boolean(item.stats && item.stats.bonusRange);
      case 'AP':       return tags.includes('AP');
      case 'TANK':     return tags.includes('TANK') || tags.includes('SPIRIT');
      case 'HEALING':  return tags.includes('HEALING') || tags.includes('ANTIHEAL');
      case 'BOOTS':    return Boolean(item.isBoots) || tags.includes('BOOTS');
      case 'STARTERS': return item.tier === 'starter' || item.tier === 'consumable' || tags.includes('EARLY');
      case 'MYTHIC':   return Boolean(item.isMythic) || item.tier === 'mythic';
      case 'LEGEND':   return Boolean(item.isLegend) || item.tier === 'legend';
      default:         return true;
    }
  }

  function itemMatchesSearch(item, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return true;
    const hay = `${item.name || ''} ${item.category || ''} ${item.tier || ''} ${item.statsText || ''} ${item.passiveText || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
    return hay.includes(q);
  }

  function sortItems(list) {
    if (state.sort === 'asc') return list.slice().sort((a, b) => (a.cost || 0) - (b.cost || 0) || a.name.localeCompare(b.name));
    if (state.sort === 'desc') return list.slice().sort((a, b) => (b.cost || 0) - (a.cost || 0) || a.name.localeCompare(b.name));
    return list;
  }

  function tierFrameClass(item) {
    if (!item) return '';
    if (item.isMythic || item.tier === 'mythic') return 'ls-tier-mythic';
    if (item.isLegend || item.tier === 'legend') return 'ls-tier-legend';
    if (item.tier === 'epic') return 'ls-tier-epic';
    if (item.isBoots || item.tier === 'boots') return 'ls-tier-boots';
    if (item.tier === 'starter') return 'ls-tier-starter';
    if (item.tier === 'consumable') return 'ls-tier-consumable';
    return 'ls-tier-basic';
  }

  function tierPipHtml(item) {
    if (!item) return '';
    if (item.isMythic || item.tier === 'mythic') return '<span class="ls-tier-pip m">M</span>';
    if (item.isLegend || item.tier === 'legend') return '<span class="ls-tier-pip l">L</span>';
    if (item.isTier2Boots) return '<span class="ls-tier-pip b2">II</span>';
    return '';
  }

  function classifyStatChip(chip) {
    const t = chip.toLowerCase();
    if (t.includes('rng') || t.includes('range') || t.includes('water') || t.includes('jump')) return 'rng';
    if (t.includes('hp') || t.includes('heal') || t.includes('ls') || t.includes('anti-heal')) return 'hp';
    if (t.includes('spell') || t.includes('m-pen') || t.includes('spr') || t.includes('cd') || t.includes('ten')) return 'ap';
    if (t.includes('dmg') || t.includes('crit') || t.includes('as') || t.includes('pen') || t.includes('auto')) return 'dmg';
    return '';
  }

  function highlightPassiveText(text) {
    const safe = escHtml(text || '');
    return safe.replace(
      /\b(WATER(?:\s+WALK)?|DOUBLE-JUMP|SPACE×2|STUN|TRAPPED|TRAPS|Anti-Heal|Spellblade|40%|35%|220\s*HP|10%|15%|6s\s*CD|4s\s*CD|70%)\b/gi,
      '<b>$1</b>'
    );
  }

  function getChampArchetype(champ) {
    const def = champ?.def || {};
    const rec = CHAMP_REC_MAP[def.id];
    if (rec) return rec;
    const isRanged = Number(def.atkRange) > 135;
    if (isRanged) {
      return {
        starter: ['swiftblade_charm', 'iron_dirk'],
        core: ['gale_recurve', 'rapidfire_longbow', 'dawnbreaker'],
        boots: 'vanguard_sabatons',
        sit: ['keen_scope', 'exec_hook', 'spirit_aegis'],
        archetype: 'MARKSMAN',
        note: 'Ranged damage dealer — extend reach & kite safely.'
      };
    }
    return {
      starter: ['iron_dirk', 'oaken_targe'],
      core: ['dawnbreaker', 'skyreach_halberd', 'crimson_chalice'],
      boots: champ?.roleTag === 'jungle' ? 'tidewalker_boots' : 'skyhopper_boots',
      sit: ['exec_hook', 'spirit_aegis', 'rime_spindle'],
      archetype: 'DUELIST',
      note: 'Balanced melee fighter — rush core mythic & situational defense.'
    };
  }

  function getQuickBuyCandidate(champ, items) {
    if (!champ || !items.length) return null;
    const inv = Array.isArray(champ.inventory) ? champ.inventory : [];
    const rec = getChampArchetype(champ);
    const orderedIds = [...rec.starter.slice(0, 1), rec.boots, ...rec.core];
    for (const rid of orderedIds) {
      const target = findItem(items, rid);
      if (!target || inv.some((o) => o && o.id === target.id)) continue;
      if (target.isMythic && inv.some((o) => o && o.isMythic)) continue;
      if (target.isBoots && inv.some((o) => o && o.isBoots && !(target.buildsFrom || []).includes(o.id))) continue;
      const qt = normalizeQuote(champ, target);
      if (qt.canAfford) return { item: target, quote: qt };
      if (Array.isArray(target.buildsFrom)) {
        for (const pid of target.buildsFrom) {
          if (inv.some((o) => o && o.id === pid)) continue;
          const part = findItem(items, pid);
          if (!part) continue;
          const qp = normalizeQuote(champ, part);
          if (qp.canAfford) return { item: part, quote: qp };
        }
      }
    }
    return null;
  }

  function getRationaleTag(item, champ) {
    if (!item) return { label: 'CORE', cls: 'gold' };
    if (item.isConsumable) return { label: item.stats?.instantHeal ? 'INSTANT HEAL' : 'VISION + SPD', cls: 'green' };
    if (item.tier === 'starter') {
      if ((item.tags || []).includes('TANK')) return { label: 'FRONTLINE GUARD', cls: 'green' };
      if ((item.tags || []).includes('AP')) return { label: 'SPELL POKE', cls: '' };
      if ((item.tags || []).includes('HEALING')) return { label: 'LANE SUSTAIN', cls: 'green' };
      if ((item.tags || []).includes('SPD')) return { label: champ?.roleTag === 'jungle' ? 'JUNGLE CLEAR' : 'ROAM & KITE', cls: '' };
      return { label: 'EARLY DUEL', cls: 'gold' };
    }
    if (item.id === 'tidewalker_boots') return { label: 'WATER WALK', cls: '' };
    if (item.id === 'skyhopper_boots') return { label: '2× JUMP ENGAGE', cls: '' };
    if (item.id === 'ironwill_treads') return { label: 'ANTI-CC / MR', cls: 'green' };
    if (item.id === 'vanguard_sabatons') return { label: 'HASTE + AS', cls: 'gold' };
    if (item.id === 'wind_spurs') return { label: 'UPGRADES T2', cls: '' };
    if (item.isMythic) return { label: 'CORE MYTHIC', cls: 'gold' };
    if ((item.tags || []).includes('ANTIHEAL')) return { label: 'ANTI-HEAL 40%', cls: 'red' };
    if ((item.stats || {}).bonusRange >= 35) return { label: 'EXTRA REACH', cls: '' };
    if ((item.tags || []).includes('SPIRIT') && (item.tags || []).includes('TANK')) return { label: 'VS MAGIC BURST', cls: 'green' };
    if ((item.tags || []).includes('TANK')) return { label: 'SURVIVABILITY', cls: 'green' };
    if (item.isLegend) return { label: 'MYTHIC BOOST', cls: 'gold' };
    return { label: item.category || 'UPGRADE', cls: '' };
  }

  // --- Purchase, Sell & Undo wrappers with tactile micro-feedback ---
  function showFeedback(kind, message) {
    if (!dom.feedbackPill) return;
    dom.feedbackPill.className = `ls-feedback-pill kind-${kind}`;
    dom.feedbackPill.textContent = message;
    void dom.feedbackPill.offsetWidth;
    dom.feedbackPill.classList.add('show');
  }

  function triggerPurchase(item, sourceEl) {
    const champ = getPlayerSafe();
    if (!champ || !item || typeof api?.buyItem !== 'function') return false;
    const preQuote = normalizeQuote(champ, item);
    let ok = false;
    try { ok = Boolean(api.buyItem(champ, item)); }
    catch (_) { ok = false; }

    if (ok) {
      state.selectedId = item.id;
      state.flashItemId = item.id;
      state.flashTimer = Date.now() + 560;
      const newInv = Array.isArray(champ.inventory) ? champ.inventory : [];
      state.bagFlashIdx = newInv.length - 1;
      state.bagFlashCls = 'just-bought';
      state.bagFlashTimer = Date.now() + 560;
      refresh(true);
      showFeedback('buy', `${preQuote.discount > 0 ? 'FORGED' : 'BOUGHT'}: ${item.name.split(' ')[0]}`);
      if (dom.ctaBtn) {
        dom.ctaBtn.classList.remove('just-bought', 'buy-denied');
        void dom.ctaBtn.offsetWidth;
        dom.ctaBtn.classList.add('just-bought');
      }
      if (sourceEl && sourceEl.isConnected) {
        sourceEl.classList.remove('just-bought');
        void sourceEl.offsetWidth;
        sourceEl.classList.add('just-bought');
      }
    } else {
      const denyMsg = preQuote.mythBlocked ? 'MAX 1 MYTHIC'
        : (preQuote.bootsBlocked ? 'MAX 1 BOOTS'
          : (preQuote.bagFull ? 'BAG FULL (6/6)'
            : `NEED ${formatGold(preQuote.missingGold)}G`));
      showFeedback('deny', denyMsg);
      if (dom.ctaBtn) {
        dom.ctaBtn.classList.remove('buy-denied', 'just-bought');
        void dom.ctaBtn.offsetWidth;
        dom.ctaBtn.classList.add('buy-denied');
      }
    }
    return ok;
  }

  function triggerSell(slotIdx) {
    const champ = getPlayerSafe();
    const soldItem = champ && Array.isArray(champ.inventory) ? champ.inventory[slotIdx] : null;
    if (!soldItem || typeof api?.sellItem !== 'function') return;
    const refund = Math.round((Number(soldItem.cost) || 0) * SELL_REFUND_RATE);
    try { api.sellItem(champ, slotIdx); } catch (_) { return; }
    state.bagFlashIdx = Math.max(0, Math.min(MAX_BAG_SLOTS - 1, slotIdx));
    state.bagFlashCls = 'just-sold';
    state.bagFlashTimer = Date.now() + 520;
    hideTooltip();
    refresh(true);
    showFeedback('sell', `SOLD +${formatGold(refund)}G`);
  }

  function triggerUndo() {
    if (typeof api?.undo !== 'function') return;
    let ok = false;
    try { ok = Boolean(api.undo()); } catch (_) { ok = false; }
    if (ok) {
      state.bagFlashIdx = -1;
      state.bagFlashCls = 'just-undone';
      state.bagFlashTimer = Date.now() + 520;
      refresh(true);
      showFeedback('undo', 'UNDONE');
    }
  }

  function selectItem(itemId) {
    if (!itemId) return;
    state.selectedId = itemId;
    renderInspector();
    syncSelectedHighlights();
  }

  function syncSelectedHighlights() {
    if (!modalEl) return;
    modalEl.querySelectorAll('[data-item-card]').forEach((el) => {
      el.classList.toggle('is-selected', el.dataset.itemCard === state.selectedId);
    });
  }

  // --- Hover Tooltip (clamped strictly inside #shop-modal) ---
  function showTooltip(anchorEl, item) {
    if (!dom.hoverTip || !modalEl || !item) return;
    const champ = getPlayerSafe();
    const q = normalizeQuote(champ, item);
    const costLabel = q.discount > 0
      ? `${formatGold(q.combineCost)} G <span class="ls-strike">${formatGold(item.cost)}</span>`
      : `${formatGold(item.cost)} G`;
    dom.hoverTip.innerHTML = `
      <div class="ls-ht-top"><span class="ls-ht-name">${escHtml(item.name)}</span><span class="ls-ht-cost">${costLabel}</span></div>
      <div class="ls-ht-cat">${escHtml(item.category || item.tier || '')}${q.exactOwnedCount > 0 ? ` · OWNED ×${q.exactOwnedCount}` : ''}</div>
      <div class="ls-ht-stats">${escHtml(item.statsText || '')}</div>
      <div class="ls-ht-passive">${escHtml(item.passiveText || '')}</div>
      <div class="ls-ht-hint">LMB Inspect · Dbl-Click / RMB Buy</div>`;
    dom.hoverTip.classList.remove('hidden');

    const mRect = modalEl.getBoundingClientRect();
    const aRect = anchorEl.getBoundingClientRect();
    const tW = dom.hoverTip.offsetWidth || 236;
    const tH = dom.hoverTip.offsetHeight || 120;

    let left = aRect.right - mRect.left + 8;
    if (left + tW > mRect.width - 8) left = aRect.left - mRect.left - tW - 8;
    left = Math.max(8, Math.min(mRect.width - tW - 8, left));

    let top = aRect.top - mRect.top;
    top = Math.max(8, Math.min(mRect.height - tH - 8, top));

    dom.hoverTip.style.left = `${Math.round(left)}px`;
    dom.hoverTip.style.top = `${Math.round(top)}px`;
  }

  function showBagTooltip(anchorEl, item, slotIdx) {
    if (!dom.hoverTip || !modalEl || !item) return;
    const refund = Math.round((Number(item.cost) || 0) * SELL_REFUND_RATE);
    dom.hoverTip.innerHTML = `
      <div class="ls-ht-top"><span class="ls-ht-name">${escHtml(item.name)}</span><span class="ls-ht-cost" style="color:#fca5a5">+${formatGold(refund)} G</span></div>
      <div class="ls-ht-cat">SLOT ${slotIdx + 1} · ${escHtml(item.category || '')}</div>
      <div class="ls-ht-stats">${escHtml(item.statsText || '')}</div>
      <div class="ls-ht-passive">${escHtml(item.passiveText || '')}</div>
      <div class="ls-ht-hint">LMB Inspect · RMB Sell (+${formatGold(refund)} G)</div>`;
    dom.hoverTip.classList.remove('hidden');

    const mRect = modalEl.getBoundingClientRect();
    const aRect = anchorEl.getBoundingClientRect();
    const tW = dom.hoverTip.offsetWidth || 236;
    const tH = dom.hoverTip.offsetHeight || 110;
    const left = Math.max(8, Math.min(mRect.width - tW - 8, aRect.right - mRect.left - tW));
    const top = Math.max(8, aRect.top - mRect.top - tH - 8);
    dom.hoverTip.style.left = `${Math.round(left)}px`;
    dom.hoverTip.style.top = `${Math.round(top)}px`;
  }

  function hideTooltip() {
    if (dom.hoverTip) dom.hoverTip.classList.add('hidden');
  }

  // --- Shared item tile builder (used in ALL ITEMS & ITEM SETS) ---
  function createTileEl(item, champ) {
    const q = normalizeQuote(champ, item);
    const isSel = item.id === state.selectedId;
    const isBlocked = !item.isConsumable && (q.mythBlocked || q.bootsBlocked);
    const isOwned = !item.isConsumable && q.exactOwnedCount > 0;
    const isJustBought = state.flashItemId === item.id && Date.now() < state.flashTimer;

    const btn = document.createElement('button');
    btn.type = 'button';
    const isForgeable = Boolean(q.canAfford && q.discount > 0 && !isOwned);
    btn.className = 'ls-tile'
      + (isSel ? ' is-selected' : '')
      + (isOwned ? ' is-owned' : '')
      + (q.canAfford ? ' is-affordable' : ' is-unaffordable')
      + (isForgeable ? ' is-forgeable' : '')
      + (isBlocked ? ' is-blocked' : '')
      + (isJustBought ? ' just-bought' : '');
    btn.dataset.itemCard = item.id;
    btn.setAttribute('aria-label', `${item.name} — ${q.combineCost} gold`);

    const ownedBadge = q.exactOwnedCount > 0
      ? `<span class="ls-owned-badge">${q.exactOwnedCount > 1 ? `×${q.exactOwnedCount}` : '✓'}</span>`
      : '';
    const lockBadge = isBlocked && q.exactOwnedCount === 0
      ? `<span class="ls-lock-badge">${SVG_ICONS.lock}</span>`
      : '';
    const discountDot = q.discount > 0 && !isOwned ? '<span class="ls-discount-dot" title="Component discount active"></span>' : '';
    const priceTxt = isOwned && (item.isMythic || item.isBoots)
      ? 'OWNED'
      : formatGold(q.combineCost);

    btn.innerHTML = `
      <div class="ls-tile-frame ${tierFrameClass(item)}">
        ${itemIconHtml(item)}
        ${tierPipHtml(item)}
        ${ownedBadge}
        ${discountDot}
        ${lockBadge}
      </div>
      <span class="ls-tile-cost${q.discount > 0 && !isOwned ? ' discounted' : ''}">${priceTxt}</span>`;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectItem(item.id);
    });
    btn.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      triggerPurchase(item, btn);
    });
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerPurchase(item, btn);
    });
    btn.addEventListener('mouseenter', () => showTooltip(btn, item));
    btn.addEventListener('mouseleave', hideTooltip);
    return btn;
  }

  // --- Shared recommendation row builder ---
  function createRecItemEl(item, champ, customTag) {
    const q = normalizeQuote(champ, item);
    const isSel = item.id === state.selectedId;
    const isOwned = !item.isConsumable && q.exactOwnedCount > 0;
    const isJustBought = state.flashItemId === item.id && Date.now() < state.flashTimer;
    const tag = customTag || getRationaleTag(item, champ);

    const isForgeable = Boolean(q.canAfford && q.discount > 0 && !isOwned);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ls-rec-item'
      + (isSel ? ' is-selected' : '')
      + (isOwned ? ' is-owned' : '')
      + (q.canAfford ? ' is-affordable' : ' is-unaffordable')
      + (isForgeable ? ' is-forgeable' : '')
      + (isJustBought ? ' just-bought' : '');
    btn.dataset.itemCard = item.id;

    const ownedBadge = q.exactOwnedCount > 0
      ? `<span class="ls-owned-badge">${q.exactOwnedCount > 1 ? `×${q.exactOwnedCount}` : '✓'}</span>`
      : '';
    const buyMicro = (q.canAfford && !isOwned)
      ? `<span class="ls-rec-item-tag buy">${isForgeable ? 'FORGE' : 'BUY'}</span>`
      : '';
    const costHtml = isOwned && (item.isMythic || item.isBoots)
      ? '<span>OWNED</span>'
      : (q.discount > 0
        ? `<span class="ls-strike">${formatGold(item.cost)}</span><span style="color:#67f8ec">${formatGold(q.combineCost)}G</span>`
        : `<span>${formatGold(q.combineCost)}G</span>`);

    btn.innerHTML = `
      <div class="ls-rec-item-ico ${tierFrameClass(item)}">
        ${itemIconHtml(item)}
        ${tierPipHtml(item)}
        ${ownedBadge}
      </div>
      <div class="ls-rec-item-info">
        <span class="ls-rec-item-name">${escHtml(item.name)}</span>
        <div class="ls-rec-tag-row">
          <span class="ls-rec-item-tag ${tag.cls}">${escHtml(tag.label)}</span>
          ${buyMicro}
        </div>
      </div>
      <div class="ls-rec-item-cost">${costHtml}</div>`;

    btn.addEventListener('click', (e) => { e.stopPropagation(); selectItem(item.id); });
    btn.addEventListener('dblclick', (e) => { e.stopPropagation(); triggerPurchase(item, btn); });
    btn.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); triggerPurchase(item, btn); });
    btn.addEventListener('mouseenter', () => showTooltip(btn, item));
    btn.addEventListener('mouseleave', hideTooltip);
    return btn;
  }

  // --- Render Left Rail & Quick Class Strip ---
  function renderFilters(items) {
    if (!dom.filterRail || !dom.quickClass) return;

    const makeRailBtn = (f) => {
      const count = items.filter((it) => itemMatchesFilter(it, f.key) && itemMatchesSearch(it, state.search)).length;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ls-rail-btn' + (state.filter === f.key ? ' active' : '');
      b.dataset.filter = f.key;
      b.innerHTML = `<span class="ls-rail-ico-well">${SVG_ICONS[f.icon] || ''}</span><span class="ls-rail-btn-label">${escHtml(f.label)}</span><span class="ls-rail-count">${count}</span>`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        state.filter = f.key;
        if (state.tab === 'recommended') state.tab = 'all';
        renderTabs();
        renderFilters(getItemsSafe());
        renderCenter();
      });
      return b;
    };

    dom.filterRail.innerHTML = '<div class="ls-rail-heading">STAT FILTERS</div>';
    STAT_FILTERS.forEach((f) => dom.filterRail.appendChild(makeRailBtn(f)));
    const sep = document.createElement('div');
    sep.className = 'ls-rail-sep';
    dom.filterRail.appendChild(sep);
    const tierH = document.createElement('div');
    tierH.className = 'ls-rail-heading';
    tierH.textContent = 'TIER QUICK';
    dom.filterRail.appendChild(tierH);
    TIER_FILTERS.forEach((f) => dom.filterRail.appendChild(makeRailBtn(f)));

    dom.quickClass.innerHTML = '';
    STAT_FILTERS.forEach((f) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ls-qc-btn' + (state.filter === f.key ? ' active' : '');
      b.title = f.label;
      b.innerHTML = `${SVG_ICONS[f.icon] || ''}<span>${escHtml(f.short)}</span>`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        state.filter = f.key;
        if (state.tab === 'recommended') state.tab = 'all';
        renderTabs();
        renderFilters(getItemsSafe());
        renderCenter();
      });
      dom.quickClass.appendChild(b);
    });
  }

  function renderTabs() {
    if (!modalEl) return;
    modalEl.querySelectorAll('.ls-nav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === state.tab);
    });
  }

  // --- Render Center Content Area ---
  function renderCenter() {
    if (!dom.centerPane) return;
    hideTooltip();
    const champ = getPlayerSafe();
    const items = getItemsSafe();
    dom.centerPane.innerHTML = '';

    const hasSearch = Boolean(state.search.trim());
    if (state.tab === 'recommended' && !hasSearch) {
      renderRecommendedView(champ, items);
    } else if (state.tab === 'sets') {
      renderItemSetsView(champ, items);
    } else {
      renderAllItemsView(champ, items);
    }
  }

  function renderRecommendedView(champ, items) {
    const rec = getChampArchetype(champ);
    const def = champ?.def || {};
    const champName = def.name || 'CHAMPION';
    const roleLabel = champ?.roleTag ? `${String(champ.roleTag).toUpperCase()} 2v2` : 'MATCH';
    const rangeTag = Number(def.atkRange) > 135 ? 'RANGED' : 'MELEE';
    const portSrc = def.id ? `assets/portraits/${encodeURIComponent(def.id)}.jpg?v=84` : '';

    const banner = document.createElement('div');
    banner.className = 'ls-rec-banner';
    banner.innerHTML = `
      <div class="ls-rec-champ">
        ${portSrc ? `<img class="ls-rec-port" src="${portSrc}" alt="${escHtml(champName)}" data-ls-hide-err="1"/>` : ''}
        <div>
          <div class="ls-rec-cname">${escHtml(champName)} &mdash; RECOMMENDED</div>
          <div class="ls-rec-crole"><span class="ls-rec-arch-pill">${escHtml(rec.archetype)}</span><span>${escHtml(roleLabel)} · ${rangeTag} · ${escHtml(def.role || '')}</span></div>
        </div>
      </div>
      <div class="ls-rec-tip">${escHtml(rec.note)}</div>`;
    dom.centerPane.appendChild(banner);

    const grid = document.createElement('div');
    grid.className = 'ls-rec-grid';

    // Card 1: STARTER
    const starterItems = [
      ...rec.starter.map((id) => findItem(items, id)),
      findItem(items, 'crimson_tonic'),
      findItem(items, 'warding_charm'),
      findItem(items, 'wind_spurs')
    ].filter(Boolean);

    // Card 2: CORE BUILD
    const coreItems = [
      ...rec.core.map((id) => findItem(items, id)),
      ...(rec.core[0] && findItem(items, rec.core[0])?.buildsFrom || []).map((pid) => findItem(items, pid))
    ].filter(Boolean);
    const seenCore = new Set();
    const dedupCore = coreItems.filter((it) => { if (seenCore.has(it.id)) return false; seenCore.add(it.id); return true; }).slice(0, 5);

    // Card 3: BOOTS & SITUATIONAL
    const sitIds = [rec.boots, ...rec.sit, 'tidewalker_boots', 'skyhopper_boots', 'ironwill_treads', 'vanguard_sabatons'];
    const seenSit = new Set();
    const sitItems = sitIds.map((id) => findItem(items, id)).filter((it) => {
      if (!it || seenSit.has(it.id)) return false;
      seenSit.add(it.id);
      return true;
    }).slice(0, 5);

    const cards = [
      { title: 'STARTER', sub: 'Opening lane sustain & first spike', accent: 'accent-starter', list: starterItems },
      { title: 'CORE BUILD', sub: 'Signature mythic & key components', accent: 'accent-core', list: dedupCore },
      { title: 'BOOTS & SITUATIONAL', sub: 'Adapt to river fights, CC & heals', accent: 'accent-sit', list: sitItems }
    ];

    cards.forEach((cardData) => {
      const card = document.createElement('section');
      card.className = `ls-rec-card ${cardData.accent}`;
      card.innerHTML = `
        <div class="ls-rec-card-hdr">
          <div>
            <div class="ls-rec-card-title">${escHtml(cardData.title)}</div>
            <div class="ls-rec-card-sub">${escHtml(cardData.sub)}</div>
          </div>
          <span class="ls-rec-card-cnt">${cardData.list.length}</span>
        </div>
        <div class="ls-rec-list"></div>`;
      const listEl = card.querySelector('.ls-rec-list');
      cardData.list.forEach((it) => listEl.appendChild(createRecItemEl(it, champ)));
      grid.appendChild(card);
    });

    dom.centerPane.appendChild(grid);
  }

  function renderAllItemsView(champ, items) {
    const filtered = items.filter((it) => itemMatchesFilter(it, state.filter) && itemMatchesSearch(it, state.search));
    if (!filtered.length) {
      dom.centerPane.innerHTML = '<div class="ls-empty">No items match your current filter or search.</div>';
      return;
    }

    if (state.search.trim() || state.sort !== 'tier') {
      const sorted = sortItems(filtered);
      const sec = document.createElement('section');
      sec.className = 'ls-section';
      const label = state.search.trim() ? `SEARCH RESULTS` : (state.sort === 'asc' ? 'SORTED: PRICE LOW → HIGH' : 'SORTED: PRICE HIGH → LOW');
      sec.innerHTML = `<div class="ls-section-hdr">${escHtml(label)} <span class="ls-section-cnt">(${sorted.length})</span></div><div class="ls-tile-grid"></div>`;
      const g = sec.querySelector('.ls-tile-grid');
      sorted.forEach((it) => g.appendChild(createTileEl(it, champ)));
      dom.centerPane.appendChild(sec);
      return;
    }

    ALL_ITEMS_SECTIONS.forEach((secDef) => {
      const group = filtered.filter(secDef.match);
      if (!group.length) return;
      const sec = document.createElement('section');
      sec.className = 'ls-section';
      sec.innerHTML = `<div class="ls-section-hdr">${escHtml(secDef.title)} <span class="ls-section-cnt">(${group.length})</span></div><div class="ls-tile-grid"></div>`;
      const g = sec.querySelector('.ls-tile-grid');
      group.forEach((it) => g.appendChild(createTileEl(it, champ)));
      dom.centerPane.appendChild(sec);
    });
  }

  function renderItemSetsView(champ, items) {
    const arch = getChampArchetype(champ).archetype;
    const wrap = document.createElement('div');
    wrap.className = 'ls-sets-wrap';
    let anyShown = false;

    const inv = Array.isArray(champ?.inventory) ? champ.inventory : [];
    ITEM_SETS.forEach((setDef) => {
      const setItems = setDef.items
        .map((id) => findItem(items, id))
        .filter((it) => it && itemMatchesFilter(it, state.filter) && itemMatchesSearch(it, state.search));
      if (!setItems.length) return;
      anyShown = true;
      const ordered = sortItems(setItems);
      const isMatch = setDef.id === arch;
      const ownedCount = ordered.filter((it) => inv.some((o) => o && o.id === it.id)).length;
      const pct = ordered.length ? Math.min(1, ownedCount / ordered.length) : 0;

      const card = document.createElement('section');
      card.className = 'ls-set-card' + (isMatch ? ' is-match' : '');
      card.innerHTML = `
        <div class="ls-set-hdr">
          <div class="ls-set-title-row">
            <span class="ls-set-ico-well">${SVG_ICONS[setDef.icon] || ''}</span>
            <div>
              <div class="ls-set-title">${escHtml(setDef.title)}</div>
              <div class="ls-set-sub">${escHtml(setDef.subtitle)}</div>
            </div>
          </div>
          <div class="ls-set-meta">
            <span class="ls-set-progress-lbl${ownedCount > 0 ? ' has-owned' : ''}">${ownedCount} / ${ordered.length} OWNED</span>
            ${isMatch ? '<span class="ls-set-badge">YOUR ARCHETYPE</span>' : ''}
          </div>
        </div>
        <div class="ls-set-bar"><div class="ls-set-bar-fill" style="transform:scaleX(${pct.toFixed(3)})"></div></div>
        <div class="ls-tile-grid"></div>`;
      const g = card.querySelector('.ls-tile-grid');
      ordered.forEach((it) => g.appendChild(createTileEl(it, champ)));
      wrap.appendChild(card);
    });

    if (!anyShown) {
      dom.centerPane.innerHTML = '<div class="ls-empty">No curated set items match your current filter or search.</div>';
      return;
    }
    dom.centerPane.appendChild(wrap);
  }

  // --- Recursive Build Tree Node Builder (exact ownership propagation!) ---
  function buildTreeNodeData(item, items, usedInvIndices, inv, depth, parentFulfilled) {
    let ownedSelf = false;
    if (!parentFulfilled && depth > 0 && item) {
      const matchIdx = inv.findIndex((o, idx) => o && o.id === item.id && !usedInvIndices.has(idx));
      if (matchIdx >= 0) {
        usedInvIndices.add(matchIdx);
        ownedSelf = true;
      }
    }
    const children = [];
    if (depth < 2 && item && Array.isArray(item.buildsFrom) && item.buildsFrom.length) {
      item.buildsFrom.forEach((pid) => {
        const part = findItem(items, pid);
        if (part) {
          children.push(buildTreeNodeData(part, items, usedInvIndices, inv, depth + 1, parentFulfilled || ownedSelf));
        }
      });
    }
    return {
      key: `n_${depth}_${Math.random().toString(36).slice(2, 7)}`,
      item,
      depth,
      ownedSelf,
      fulfilledByParent: parentFulfilled,
      children
    };
  }

  function renderTreeDom(node, rootQuote, edges, champ) {
    const wrap = document.createElement('div');
    wrap.className = 'ls-subtree';

    const btn = document.createElement('button');
    btn.type = 'button';
    const isRoot = node.depth === 0;
    const isOwned = !isRoot && node.ownedSelf;
    const isFulfilled = !isRoot && node.fulfilledByParent;
    const nq = isRoot ? rootQuote : normalizeQuote(champ, node.item);
    const isBlocked = !node.item.isConsumable && (nq.mythBlocked || nq.bootsBlocked);
    const isAff = !isOwned && !isFulfilled && nq.canAfford;
    const isLocked = !isOwned && !isFulfilled && (!nq.canAfford || isBlocked);
    const isRootOwned = isRoot && !node.item.isConsumable && rootQuote.exactOwnedCount > 0 && (node.item.isMythic || node.item.isBoots);

    btn.className = `ls-tree-node depth-${node.depth}`
      + (isRoot ? ' is-root' : '')
      + (isOwned || isRootOwned ? ' is-owned' : '')
      + (isAff ? ' is-affordable' : '')
      + (isLocked ? ' is-locked' : '')
      + (isFulfilled ? ' is-fulfilled' : '');
    btn.dataset.treeKey = node.key;
    btn.title = `${node.item.name} — LMB Inspect · Dbl/RMB Buy`;

    const checkOverlay = isOwned ? `<span class="ls-tree-check">${SVG_ICONS.check}</span>` : '';
    const lockOverlay = (!isOwned && !isFulfilled && isBlocked && !isRootOwned)
      ? `<span class="ls-tree-lock">${SVG_ICONS.lock}</span>` : '';
    const priceText = isRoot
      ? (isRootOwned ? 'OWNED' : (rootQuote.discount > 0 ? `${formatGold(rootQuote.combineCost)}` : `${formatGold(node.item.cost)}`))
      : (isOwned ? 'OWNED' : formatGold(node.item.cost));

    btn.innerHTML = `
      <div class="ls-tree-node-box ${tierFrameClass(node.item)}">
        ${itemIconHtml(node.item)}
        ${checkOverlay}
        ${lockOverlay}
      </div>
      <span class="ls-tree-price">${priceText}</span>`;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isRoot) selectItem(node.item.id);
    });
    btn.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      triggerPurchase(node.item, btn);
    });
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerPurchase(node.item, btn);
    });
    btn.addEventListener('mouseenter', () => highlightTreeBranch(node.key));
    btn.addEventListener('mouseleave', () => highlightTreeBranch(null));

    wrap.appendChild(btn);

    if (node.children.length) {
      const chRow = document.createElement('div');
      chRow.className = `ls-subtree-children depth-${node.depth + 1}`;
      node.children.forEach((child) => {
        const cq = normalizeQuote(champ, child.item);
        edges.push({
          fromKey: node.key,
          toKey: child.key,
          active: child.ownedSelf,
          affordable: !child.ownedSelf && !child.fulfilledByParent && cq.canAfford,
          muted: child.fulfilledByParent
        });
        chRow.appendChild(renderTreeDom(child, rootQuote, edges, champ));
      });
      wrap.appendChild(chRow);
    }
    return wrap;
  }

  let pendingEdges = [];
  let lastSvgMarkup = '';
  function highlightTreeBranch(activeKey) {
    if (!dom.treeStage || !dom.treeSvg) return;
    const nodes = dom.treeStage.querySelectorAll('.ls-tree-node');
    const paths = dom.treeSvg.querySelectorAll('path[data-from]');
    const joints = dom.treeSvg.querySelectorAll('rect[data-from]');

    if (!activeKey) {
      nodes.forEach((n) => n.classList.remove('is-branch-hl', 'is-branch-dim'));
      paths.forEach((p) => {
        p.setAttribute('stroke', p.getAttribute('data-base-color') || '#55687a');
        p.setAttribute('stroke-width', p.getAttribute('data-base-sw') || '1.4');
        p.setAttribute('opacity', '1');
      });
      joints.forEach((r) => {
        r.setAttribute('fill', r.getAttribute('data-base-fill') || '#8d6d34');
        r.setAttribute('opacity', '1');
      });
      return;
    }

    const childMap = new Map();
    pendingEdges.forEach((e) => {
      if (!childMap.has(e.fromKey)) childMap.set(e.fromKey, []);
      childMap.get(e.fromKey).push(e.toKey);
    });
    const descKeys = new Set([activeKey]);
    const stack = [activeKey];
    while (stack.length) {
      const k = stack.pop();
      (childMap.get(k) || []).forEach((ck) => {
        if (!descKeys.has(ck)) { descKeys.add(ck); stack.push(ck); }
      });
    }
    const parentEdgeKeys = new Set();
    pendingEdges.forEach((e) => {
      if (e.toKey === activeKey) {
        parentEdgeKeys.add(`${e.fromKey}>${e.toKey}`);
        descKeys.add(e.fromKey);
      }
    });

    nodes.forEach((n) => {
      const nk = n.dataset && n.dataset.treeKey;
      const inBranch = descKeys.has(nk);
      n.classList.toggle('is-branch-hl', inBranch && nk !== activeKey);
      n.classList.toggle('is-branch-dim', !inBranch);
    });
    paths.forEach((p) => {
      const fk = p.getAttribute('data-from');
      const tk = p.getAttribute('data-to');
      const isParentLink = parentEdgeKeys.has(`${fk}>${tk}`);
      const isChildLink = descKeys.has(fk) && descKeys.has(tk) && !isParentLink;
      if (isChildLink) {
        p.setAttribute('stroke', '#7ffbf0');
        p.setAttribute('stroke-width', '2.4');
        p.setAttribute('opacity', '1');
      } else if (isParentLink) {
        p.setAttribute('stroke', '#fff0b3');
        p.setAttribute('stroke-width', '2.2');
        p.setAttribute('opacity', '1');
      } else {
        p.setAttribute('stroke', p.getAttribute('data-base-color') || '#55687a');
        p.setAttribute('stroke-width', p.getAttribute('data-base-sw') || '1.4');
        p.setAttribute('opacity', '0.32');
      }
    });
    joints.forEach((r) => {
      const fk = r.getAttribute('data-from');
      const hl = fk === activeKey || (descKeys.has(fk) && !parentEdgeKeys.size) || (descKeys.has(fk) && (childMap.get(fk) || []).some((c) => descKeys.has(c)));
      r.setAttribute('fill', hl ? '#fff6dc' : (r.getAttribute('data-base-fill') || '#8d6d34'));
      r.setAttribute('opacity', hl ? '1' : '0.34');
    });
  }

  function drawTreeConnectors() {
    if (!dom.treeStage || !dom.treeSvg) return;
    const stageRect = dom.treeStage.getBoundingClientRect();
    if (stageRect.width < 10 || stageRect.height < 10) return;

    dom.treeSvg.setAttribute('viewBox', `0 0 ${stageRect.width} ${stageRect.height}`);
    dom.treeSvg.setAttribute('width', String(stageRect.width));
    dom.treeSvg.setAttribute('height', String(stageRect.height));

    const casing = [];
    const strokes = [];
    const joints = [];
    const jointSeen = new Set();

    pendingEdges.forEach((edge) => {
      const pAnchor = dom.treeStage.querySelector(`[data-tree-key="${edge.fromKey}"] .ls-tree-price`)
        || dom.treeStage.querySelector(`[data-tree-key="${edge.fromKey}"] .ls-tree-node-box`);
      const cNode = dom.treeStage.querySelector(`[data-tree-key="${edge.toKey}"] .ls-tree-node-box`);
      if (!pAnchor || !cNode) return;
      const pr = pAnchor.getBoundingClientRect();
      const cr = cNode.getBoundingClientRect();

      // Snap stems to crisp half-pixels and tuck y1 1px under opaque .ls-tree-price pill (zero gap!)
      const x1 = Math.round(pr.left + pr.width / 2 - stageRect.left) + 0.5;
      const y1 = Math.floor(pr.bottom - stageRect.top) - 1;
      const x2 = Math.round(cr.left + cr.width / 2 - stageRect.left) + 0.5;
      const y2 = Math.ceil(cr.top - stageRect.top) + 1;
      const midY = Math.round(y1 + (y2 - y1) * 0.5) + 0.5;

      const d = Math.abs(x1 - x2) < 1.5
        ? `M ${x1} ${y1} L ${x2} ${y2}`
        : `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;

      casing.push(`<path d="${d}" fill="none" stroke="rgba(4,8,14,0.92)" stroke-width="4" stroke-linecap="square" stroke-linejoin="miter"/>`);

      const color = edge.active ? '#2ee59d'
        : (edge.affordable ? '#f0d384'
          : (edge.muted ? 'rgba(72, 98, 96, 0.44)' : '#55687a'));
      const sw = edge.active ? '2' : (edge.affordable ? '1.8' : '1.4');
      strokes.push(`<path data-from="${edge.fromKey}" data-to="${edge.toKey}" data-base-color="${color}" data-base-sw="${sw}" d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="square" stroke-linejoin="miter"/>`);

      const jKey = `${x1},${midY}`;
      if (Math.abs(x1 - x2) >= 1.5 && !jointSeen.has(jKey)) {
        jointSeen.add(jKey);
        const jf = edge.active ? '#2ee59d' : (edge.affordable ? '#f0d384' : '#8d6d34');
        joints.push(`<rect data-from="${edge.fromKey}" data-base-fill="${jf}" x="${(x1 - 2.5).toFixed(1)}" y="${(midY - 2.5).toFixed(1)}" width="5" height="5" fill="${jf}" stroke="#060c14" stroke-width="1" transform="rotate(45 ${x1} ${midY})"/>`);
      }
    });
    const nextMarkup = casing.join('') + strokes.join('') + joints.join('');
    if (nextMarkup !== lastSvgMarkup) {
      lastSvgMarkup = nextMarkup;
      dom.treeSvg.innerHTML = nextMarkup;
    }
  }

  // --- Render Right-Hand Build Tree Inspector ---
  function renderInspector() {
    if (!dom.detailCard || !dom.treeRootWrap) return;
    const champ = getPlayerSafe();
    const items = getItemsSafe();
    const inv = Array.isArray(champ?.inventory) ? champ.inventory : [];
    const item = findItem(items, state.selectedId) || findItem(items, 'dawnbreaker') || items[0];
    if (!item) return;
    state.selectedId = item.id;

    const q = normalizeQuote(champ, item);

    // 1. BUILDS INTO slots
    const upgrades = items.filter((u) => Array.isArray(u.buildsFrom) && u.buildsFrom.includes(item.id));
    dom.intoSlots.innerHTML = '';
    const slotCount = Math.max(5, upgrades.length);
    for (let i = 0; i < slotCount; i++) {
      const up = upgrades[i];
      const sl = document.createElement('button');
      sl.type = 'button';
      if (up) {
        const upq = normalizeQuote(champ, up);
        sl.className = `ls-into-slot ${tierFrameClass(up)}${upq.canAfford ? ' is-affordable' : ''}`;
        sl.title = `Builds into ${up.name} (${formatGold(upq.combineCost)}G)`;
        sl.innerHTML = itemIconHtml(up);
        sl.addEventListener('click', (e) => { e.stopPropagation(); selectItem(up.id); });
        sl.addEventListener('dblclick', (e) => { e.stopPropagation(); triggerPurchase(up, sl); });
        sl.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); triggerPurchase(up, sl); });
        sl.addEventListener('mouseenter', () => showTooltip(sl, up));
        sl.addEventListener('mouseleave', hideTooltip);
      } else {
        sl.className = 'ls-into-slot is-empty';
        sl.tabIndex = -1;
      }
      dom.intoSlots.appendChild(sl);
    }
    if (!upgrades.length && dom.intoNone) {
      dom.intoNone.textContent = item.isConsumable ? 'INSTANT USE' : (item.tier === 'starter' ? 'EARLY ITEM' : 'FINAL TIER');
    } else if (dom.intoNone) {
      dom.intoNone.textContent = '';
    }

    // 2. Recursive Visual Build Tree
    pendingEdges = [];
    const usedInv = new Set();
    const rootTree = buildTreeNodeData(item, items, usedInv, inv, 0, false);
    dom.treeRootWrap.innerHTML = '';
    dom.treeRootWrap.appendChild(renderTreeDom(rootTree, q, pendingEdges, champ));

    if (dom.treeSublabel) {
      if (q.discount > 0 && q.canAfford) {
        dom.treeSublabel.className = 'ls-tree-sublabel is-forge-ready';
        dom.treeSublabel.textContent = `FORGE READY: ${formatGold(q.combineCost)}G · SAVE ${formatGold(q.discount)}G`;
      } else if (q.discount > 0) {
        dom.treeSublabel.className = 'ls-tree-sublabel';
        dom.treeSublabel.textContent = `COMBINE: ${formatGold(q.combineCost)}G (−${formatGold(q.discount)}G OWNED)`;
      } else if (rootTree.children.length > 0) {
        dom.treeSublabel.className = 'ls-tree-sublabel base';
        dom.treeSublabel.textContent = `RECIPE TOTAL: ${formatGold(item.cost)}G · CLICK NODE TO INSPECT`;
      } else {
        dom.treeSublabel.className = 'ls-tree-sublabel base';
        dom.treeSublabel.textContent = item.isConsumable
          ? 'INSTANT CONSUMABLE · NO BAG SLOT'
          : (item.tier === 'starter' ? 'STARTER ITEM' : (item.isBoots ? 'TIER 1 BOOTS' : 'BASE COMPONENT'));
      }
    }

    // Measure SVG connector geometry after DOM layout
    requestAnimationFrame(drawTreeConnectors);

    // 3. Purchase CTA Button
    let ctaLabel = `PURCHASE — ${formatGold(q.combineCost)} G`;
    let ctaCls = 'ls-cta-btn';
    let disabled = false;

    if (item.isConsumable) {
      if (q.canAfford) ctaLabel = `DRINK / USE — ${formatGold(item.cost)} G`;
      else { ctaLabel = `NEED ${formatGold(q.missingGold)} G`; ctaCls += ' is-disabled'; disabled = true; }
    } else if (q.mythBlocked) {
      ctaLabel = q.exactOwnedCount > 0 ? 'OWNED · MAX 1 MYTHIC' : 'MAX 1 MYTHIC EQUIPPED';
      ctaCls += q.exactOwnedCount > 0 ? ' is-disabled is-owned-locked' : ' is-disabled'; disabled = true;
    } else if (q.bootsBlocked) {
      ctaLabel = q.exactOwnedCount > 0 ? 'OWNED · MAX 1 BOOTS' : 'SELL OLD BOOTS FIRST';
      ctaCls += q.exactOwnedCount > 0 ? ' is-disabled is-owned-locked' : ' is-disabled'; disabled = true;
    } else if (q.bagFull) {
      ctaLabel = `BAG FULL (${inv.length} / ${MAX_BAG_SLOTS})`;
      ctaCls += ' is-disabled'; disabled = true;
    } else if (!q.canAfford) {
      ctaLabel = `NEED ${formatGold(q.missingGold)} G`;
      ctaCls += ' is-disabled'; disabled = true;
    } else if (q.discount > 0) {
      ctaLabel = `UPGRADE — ${formatGold(q.combineCost)} G`;
      ctaCls += ' is-forge';
    } else if (q.exactOwnedCount > 0) {
      ctaLabel = `OWNED (BUY EXTRA — ${formatGold(q.combineCost)} G)`;
      ctaCls += ' is-owned-extra';
    }

    dom.ctaBtn.className = ctaCls;
    dom.ctaBtn.disabled = disabled;
    dom.ctaBtn.textContent = ctaLabel;

    // 4. Detail Card
    const statsChips = String(item.statsText || '').split('•').map((s) => s.trim()).filter(Boolean)
      .map((chip) => `<span class="ls-stat-chip ${classifyStatChip(chip)}">${escHtml(chip)}</span>`).join('');
    const limitNote = item.isMythic ? ' · MAX 1 MYTHIC' : (item.isBoots ? ' · MAX 1 BOOTS' : '');
    const ownedNote = q.exactOwnedCount > 0 ? ` · OWNED ×${q.exactOwnedCount}` : '';

    dom.detailCard.innerHTML = `
      <div class="ls-detail-hdr">
        <div class="ls-detail-ico ${tierFrameClass(item)}">${itemIconHtml(item)}</div>
        <div class="ls-detail-meta">
          <div class="ls-detail-name">${escHtml(item.name)}</div>
          <div class="ls-detail-sub">
            <span>${escHtml(item.category || item.tier || '')}${limitNote}${ownedNote}</span>
            <span class="ls-detail-cost-inline">${uiIcon('gold', 'G', 'coin')}${formatGold(q.combineCost)}G</span>
          </div>
        </div>
      </div>
      <div class="ls-detail-stats">${statsChips}</div>
      <div class="ls-detail-passive">${highlightPassiveText(item.passiveText || '')}</div>`;
  }

  // --- Render Equipped 6-Slot Inventory Bag ---
  function renderBagBar() {
    if (!dom.bagSlots) return;
    const champ = getPlayerSafe();
    const inv = Array.isArray(champ?.inventory) ? champ.inventory : [];
    dom.bagSlots.innerHTML = '';
    for (let i = 0; i < MAX_BAG_SLOTS; i++) {
      const it = inv[i];
      const sl = document.createElement('div');
      const bagFlash = (Date.now() < state.bagFlashTimer) && (state.bagFlashIdx === i || (state.bagFlashCls === 'just-undone' && it))
        ? ` ${state.bagFlashCls}` : '';
      sl.className = 'ls-bag-slot' + (it ? ` filled ${tierFrameClass(it)}` : '') + bagFlash;
      sl.dataset.bagSlot = String(i);
      if (it) {
        sl.innerHTML = `${itemIconHtml(it)}<span class="ls-bag-idx">${i + 1}</span>`;
        sl.addEventListener('click', (e) => { e.stopPropagation(); selectItem(it.id); });
        sl.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); triggerSell(i); });
        sl.addEventListener('mouseenter', () => showBagTooltip(sl, it, i));
        sl.addEventListener('mouseleave', hideTooltip);
      } else {
        sl.innerHTML = `<span class="ls-bag-idx">${i + 1}</span>`;
      }
      dom.bagSlots.appendChild(sl);
    }
    if (dom.bagCount) dom.bagCount.textContent = `${inv.length} / ${MAX_BAG_SLOTS}`;
  }

  // --- Render Gold, Slot Count & Footer Quick Buy ---
  function renderMetaAndFooter() {
    const champ = getPlayerSafe();
    const items = getItemsSafe();
    const gold = Math.floor(Number(champ?.gold) || 0);
    const invLen = Array.isArray(champ?.inventory) ? champ.inventory.length : 0;

    if (dom.topGold) dom.topGold.textContent = `${formatGold(gold)}G`;
    if (dom.footerGold) dom.footerGold.textContent = `${formatGold(gold)} G`;
    if (dom.slotPill) {
      dom.slotPill.textContent = `${invLen} / ${MAX_BAG_SLOTS}`;
      dom.slotPill.classList.toggle('is-full', invLen >= MAX_BAG_SLOTS);
    }
    if (dom.undoBtn) {
      const hasUndo = typeof api?.undo === 'function';
      const canUndo = hasUndo && (typeof api?.canUndo === 'function' ? Boolean(api.canUndo()) : true);
      dom.undoBtn.classList.toggle('is-ready', canUndo);
      dom.undoBtn.disabled = !canUndo;
      dom.undoBtn.title = hasUndo ? 'Undo last shop transaction' : 'Undo not enabled in this match';
    }
    if (dom.quickBuyBtn) {
      const qb = getQuickBuyCandidate(champ, items);
      if (qb) {
        dom.quickBuyBtn.classList.remove('hidden');
        dom.quickBuyBtn.textContent = `QUICK BUY: ${qb.item.name} · ${formatGold(qb.quote.combineCost)}G`;
        dom.quickBuyBtn.onclick = (e) => { e.stopPropagation(); triggerPurchase(qb.item, dom.quickBuyBtn); };
      } else {
        dom.quickBuyBtn.classList.add('hidden');
        dom.quickBuyBtn.onclick = null;
      }
    }
  }

  // --- Build DOM Skeleton Inside #shop-modal ---
  function buildSkeleton() {
    const coinHtml = uiIcon('gold', 'Gold', 'coin');
    const shopHtml = uiIcon('shop', 'Shop', 'shop');

    modalEl.classList.add('lol-shop-v81');
    modalEl.innerHTML = `
      <div class="ls-root">
        <div class="ls-left-shell">
          <header class="ls-topbar">
            <div class="ls-brand-mark">
              <div class="ls-brand-ico">${shopHtml}</div>
              <span class="ls-brand-title">ARMORY</span>
              <kbd class="ls-kbd ls-brand-kbd" title="Toggle Shop [B]">B</kbd>
            </div>
            <nav class="ls-nav-tabs" aria-label="Shop Views">
              <button type="button" class="ls-nav-tab active" data-tab="recommended">RECOMMENDED</button>
              <button type="button" class="ls-nav-tab" data-tab="all">ALL ITEMS</button>
              <button type="button" class="ls-nav-tab" data-tab="sets">ITEM SETS</button>
            </nav>
            <div class="ls-top-meta">
              <span id="shop-slot-pill" class="ls-slot-pill">0 / 6</span>
              <span class="ls-top-gold"><span class="ls-coin-ico">${coinHtml}</span><span id="shop-modal-gold">0G</span></span>
            </div>
          </header>

          <div class="ls-searchbar">
            <div class="ls-search-wrap">
              <span class="ls-search-ico">${SVG_ICONS.search}</span>
              <input id="shop-search" class="ls-search-input" type="search" placeholder="Click here to search items, stats, or passives..." autocomplete="off" />
              <button type="button" class="ls-search-clear hidden" aria-label="Clear search">&times;</button>
            </div>
            <div class="ls-quickclass-row">
              <div class="ls-quickclass-icons"></div>
              <button type="button" class="ls-sort-btn" title="Cycle sort order">${SVG_ICONS.sort}<span>TIER</span></button>
            </div>
          </div>

          <div class="ls-body-grid">
            <aside class="ls-filter-rail ls-scroll" aria-label="Stat Filter Rail"></aside>
            <main id="shop-modal-grid" class="ls-center-pane ls-scroll"></main>
          </div>

          <footer class="ls-grid-footer">
            <div class="ls-footer-left">
              <button type="button" class="ls-undo-btn" disabled>${SVG_ICONS.undo}<span>UNDO</span></button>
              <button type="button" class="ls-quickbuy-btn hidden"></button>
              <span class="ls-feedback-pill" aria-live="polite"></span>
            </div>
            <span class="ls-footer-hint"><b>LMB</b> Inspect &bull; <b>Dbl/RMB</b> Buy &bull; <b>RMB Bag</b> Sell &bull; <kbd class="ls-kbd">B</kbd> / <kbd class="ls-kbd">Esc</kbd></span>
            <span class="ls-footer-gold"><span class="ls-coin-ico">${coinHtml}</span><span>0 G</span></span>
          </footer>
        </div>

        <aside class="ls-inspector" aria-label="Build Tree Inspector">
          <div class="ls-into-bar">
            <div class="ls-into-hdr">
              <span class="ls-into-lbl">BUILDS INTO <span class="ls-into-none"></span></span>
              <button type="button" id="shop-close-btn" class="ls-close-btn" title="Close Shop [Esc]">CLOSE <kbd class="ls-kbd">Esc</kbd> &times;</button>
            </div>
            <div class="ls-into-slots ls-scroll"></div>
          </div>

          <div class="ls-tree-stage">
            <svg class="ls-tree-svg" aria-hidden="true"></svg>
            <div class="ls-tree-root-wrap"></div>
            <div class="ls-tree-sublabel base"></div>
          </div>

          <div class="ls-cta-wrap">
            <button type="button" class="ls-cta-btn">PURCHASE</button>
          </div>

          <div id="shop-inspector" class="ls-item-detail ls-scroll"></div>

          <div class="ls-bag-bar">
            <div class="ls-bag-hdr">
              <span>EQUIPPED BAG &middot; <b class="ls-bag-cnt">0 / 6</b></span>
              <span>RMB SELL (70%)</span>
            </div>
            <div id="shop-bag-slots" class="ls-bag-slots"></div>
          </div>
        </aside>
      </div>
      <div class="ls-hover-tip hidden" role="tooltip"></div>`;

    dom = {
      topGold: modalEl.querySelector('#shop-modal-gold'),
      footerGold: modalEl.querySelector('.ls-footer-gold span:last-child'),
      slotPill: modalEl.querySelector('#shop-slot-pill'),
      searchInput: modalEl.querySelector('#shop-search'),
      searchClear: modalEl.querySelector('.ls-search-clear'),
      quickClass: modalEl.querySelector('.ls-quickclass-icons'),
      sortBtn: modalEl.querySelector('.ls-sort-btn'),
      filterRail: modalEl.querySelector('.ls-filter-rail'),
      centerPane: modalEl.querySelector('#shop-modal-grid'),
      undoBtn: modalEl.querySelector('.ls-undo-btn'),
      quickBuyBtn: modalEl.querySelector('.ls-quickbuy-btn'),
      feedbackPill: modalEl.querySelector('.ls-feedback-pill'),
      closeBtn: modalEl.querySelector('#shop-close-btn'),
      intoSlots: modalEl.querySelector('.ls-into-slots'),
      intoNone: modalEl.querySelector('.ls-into-none'),
      treeStage: modalEl.querySelector('.ls-tree-stage'),
      treeSvg: modalEl.querySelector('.ls-tree-svg'),
      treeRootWrap: modalEl.querySelector('.ls-tree-root-wrap'),
      treeSublabel: modalEl.querySelector('.ls-tree-sublabel'),
      ctaBtn: modalEl.querySelector('.ls-cta-btn'),
      detailCard: modalEl.querySelector('#shop-inspector'),
      bagSlots: modalEl.querySelector('#shop-bag-slots'),
      bagCount: modalEl.querySelector('.ls-bag-cnt'),
      hoverTip: modalEl.querySelector('.ls-hover-tip')
    };

    // Navigation Tabs
    modalEl.querySelectorAll('.ls-nav-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.tab = tabBtn.dataset.tab || 'all';
        renderTabs();
        renderCenter();
      });
    });

    // Search Input (isolate keybinds from gameplay!)
    dom.searchInput.addEventListener('input', (e) => {
      state.search = e.target.value || '';
      dom.searchClear.classList.toggle('hidden', !state.search);
      if (state.search.trim() && state.tab === 'recommended') {
        state.tab = 'all';
        renderTabs();
      }
      renderFilters(getItemsSafe());
      renderCenter();
    });
    dom.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (state.search) {
          e.stopPropagation();
          state.search = '';
          dom.searchInput.value = '';
          dom.searchClear.classList.add('hidden');
          renderFilters(getItemsSafe());
          renderCenter();
        } else {
          dom.searchInput.blur();
        }
        return;
      }
      e.stopPropagation();
    });
    dom.searchClear.addEventListener('click', (e) => {
      e.stopPropagation();
      state.search = '';
      dom.searchInput.value = '';
      dom.searchClear.classList.add('hidden');
      renderFilters(getItemsSafe());
      renderCenter();
      dom.searchInput.focus();
    });

    // Sort cycler
    dom.sortBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.sort = state.sort === 'tier' ? 'asc' : (state.sort === 'asc' ? 'desc' : 'tier');
      const label = state.sort === 'tier' ? 'TIER' : (state.sort === 'asc' ? 'PRICE ↑' : 'PRICE ↓');
      dom.sortBtn.querySelector('span').textContent = label;
      renderCenter();
    });

    // Undo button (only active when api.undo is supplied)
    dom.undoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerUndo();
    });

    // Primary Purchase CTA
    dom.ctaBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const it = findItem(getItemsSafe(), state.selectedId);
      if (it) triggerPurchase(it, dom.ctaBtn);
    });

    // Close button
    dom.closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hideTooltip();
      if (api && typeof api.closeShop === 'function') api.closeShop();
      else modalEl.classList.add('hidden');
    });

    // Guard canvas clicks/scrolls/contextmenu & CSP-safe image fallbacks on modal root once
    if (!modalEl.dataset.lsEventsBound) {
      modalEl.dataset.lsEventsBound = '1';
      modalEl.addEventListener('mousedown', (e) => e.stopPropagation());
      modalEl.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
      modalEl.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
      modalEl.addEventListener('error', (e) => {
        const img = e.target;
        if (!img || img.tagName !== 'IMG') return;
        if (img.dataset.lsMono && img.parentElement) {
          const fb = document.createElement('span');
          fb.className = 'ls-img-fb';
          fb.textContent = img.dataset.lsMono;
          img.parentElement.innerHTML = '';
          img.parentElement.appendChild(fb);
        } else {
          img.style.display = 'none';
        }
      }, true);
    }

    // Re-measure SVG connectors cleanly only on real hidden <-> visible transitions
    wasModalHidden = modalEl.classList.contains('hidden');
    if (mutationObs) mutationObs.disconnect();
    mutationObs = new MutationObserver(() => {
      const nowHidden = modalEl.classList.contains('hidden');
      if (nowHidden === wasModalHidden) return;
      wasModalHidden = nowHidden;
      if (!nowHidden) {
        refresh(true);
        requestAnimationFrame(drawTreeConnectors);
      } else {
        hideTooltip();
      }
    });
    mutationObs.observe(modalEl, { attributes: true, attributeFilter: ['class'] });

    if (typeof ResizeObserver === 'function') {
      if (resizeObs) resizeObs.disconnect();
      resizeObs = new ResizeObserver(() => {
        if (!modalEl.classList.contains('hidden')) drawTreeConnectors();
      });
      if (dom.treeStage) resizeObs.observe(dom.treeStage);
    }
  }

  // --- Public API ---
  function mount(shopApi) {
    api = shopApi || null;
    modalEl = document.getElementById('shop-modal');
    if (!modalEl) return false;

    if (!mounted) {
      buildSkeleton();
      mounted = true;
    } else {
      modalEl.classList.add('lol-shop-v81');
    }

    const items = getItemsSafe();
    if (items.length && !findItem(items, state.selectedId)) {
      const champ = getPlayerSafe();
      const rec = getChampArchetype(champ);
      state.selectedId = (rec.core && rec.core[0]) || items[0].id;
    }

    lastDataSig = '';
    lastViewSig = '';
    lastAffordSig = '';
    lastRenderedGold = -1;
    dirtyWhileHidden = true;
    refresh(true);
    return true;
  }

  function refresh(force) {
    if (!mounted || !modalEl || !api) return;
    const isVisible = !modalEl.classList.contains('hidden');
    if (!isVisible) {
      // Zero DOM churn during teamfights while shop is closed; flush cleanly on next open!
      dirtyWhileHidden = true;
      return;
    }
    const mustFlush = Boolean(force || dirtyWhileHidden);
    dirtyWhileHidden = false;

    const champ = getPlayerSafe();
    const items = getItemsSafe();
    const gold = Math.floor(Number(champ?.gold) || 0);
    const lvl = Math.floor(Number(champ?.lvl || champ?.level) || 0);
    const inv = Array.isArray(champ?.inventory) ? champ.inventory : [];
    const champId = champ?.def?.id || '';
    const roleTag = champ?.roleTag || '';

    const dataSig = `1|${champId}|${roleTag}|${lvl}|${inv.map((i) => i && i.id).join(',')}|${items.length}`;
    const viewSig = `${state.tab}|${state.filter}|${state.sort}|${state.search}|${state.selectedId}`;

    // Compact affordability signature: passive combat gold ticks only rebuild grid when thresholds flip!
    let affordMask = 0;
    let affordSalt = 0;
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      const q = normalizeQuote(champ, it);
      const code = (q.canAfford ? 1 : 0) | (q.discount > 0 ? 2 : 0) | ((q.mythBlocked || q.bootsBlocked) ? 4 : 0);
      affordMask = ((affordMask * 31) + code) | 0;
      affordSalt = ((affordSalt * 17) + (idx + 1) * (code + 1)) | 0;
    }
    const affordSig = `${affordMask}:${affordSalt}`;

    if (!mustFlush && dataSig === lastDataSig && viewSig === lastViewSig) {
      if (gold === lastRenderedGold && affordSig === lastAffordSig) return;
      if (affordSig === lastAffordSig) {
        // Fast path: passive gold tick — update ONLY numeric gold readouts & missing-gold CTA label!
        lastRenderedGold = gold;
        const gTxt = `${formatGold(gold)}G`;
        const gfTxt = `${formatGold(gold)} G`;
        if (dom.topGold) dom.topGold.textContent = gTxt;
        if (dom.footerGold) dom.footerGold.textContent = gfTxt;
        if (dom.ctaBtn && dom.ctaBtn.disabled) {
          const sel = findItem(items, state.selectedId);
          if (sel) {
            const sq = normalizeQuote(champ, sel);
            if (!sq.mythBlocked && !sq.bootsBlocked && !sq.bagFull && !sq.canAfford) {
              dom.ctaBtn.textContent = `NEED ${formatGold(sq.missingGold)} G`;
            }
          }
        }
        return;
      }
    }

    lastDataSig = dataSig;
    lastViewSig = viewSig;
    lastAffordSig = affordSig;
    lastRenderedGold = gold;

    renderTabs();
    renderMetaAndFooter();
    renderFilters(items);
    renderCenter();
    renderInspector();
    renderBagBar();
  }

  window.Shop2027 = { mount, refresh };
})();
