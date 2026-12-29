// Zero-dependency Web Audio API retro PS2/Zelda/OSRS MOBA combat & parkour sound synthesizer
window.SFX = (() => {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, endFreq, dur, type = 'sawtooth', gainVal = 0.07) {
    try {
      const c = ensure();
      if (!c) return;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), c.currentTime + dur);
      g.gain.setValueAtTime(gainVal, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch (_) {}
  }

  return {
    slash: () => tone(520, 140, 0.09, 'sawtooth', 0.055),
    autoMelee: () => { tone(360, 95, 0.08, 'sawtooth', 0.068); tone(160, 60, 0.06, 'triangle', 0.045); },
    autoRanged: () => tone(840, 340, 0.075, 'triangle', 0.058),
    hitThud: () => tone(210, 68, 0.065, 'square', 0.048),
    crit: () => { tone(880, 220, 0.14, 'square', 0.085); tone(1320, 440, 0.12, 'triangle', 0.065); },
    lastHit: () => { tone(784, 1175, 0.07, 'triangle', 0.068); setTimeout(() => tone(1319, 1660, 0.10, 'sine', 0.058), 52); },
    plateBreak: () => { tone(220, 80, 0.24, 'square', 0.11); setTimeout(() => tone(660, 1320, 0.18, 'triangle', 0.08), 80); },
    crate: () => tone(260, 75, 0.11, 'triangle', 0.09),
    ability: () => tone(420, 780, 0.12, 'triangle', 0.07),
    aerialCast: () => { tone(660, 1320, 0.13, 'triangle', 0.085); setTimeout(() => tone(990, 440, 0.11, 'sawtooth', 0.05), 40); },
    jump: () => tone(240, 560, 0.12, 'triangle', 0.075),
    vault: () => { tone(320, 920, 0.14, 'sawtooth', 0.07); setTimeout(() => tone(660, 1180, 0.10, 'triangle', 0.06), 60); },
    land: () => tone(135, 42, 0.09, 'triangle', 0.085),
    ult: () => { tone(180, 45, 0.36, 'sawtooth', 0.13); tone(660, 220, 0.28, 'square', 0.07); },
    ko: () => { tone(150, 40, 0.32, 'sawtooth', 0.13); tone(540, 880, 0.18, 'triangle', 0.08); setTimeout(() => tone(880, 1320, 0.20, 'sine', 0.07), 110); },
    cough: () => tone(190, 120, 0.15, 'sine', 0.05),
    pickup: () => tone(620, 980, 0.08, 'sine', 0.05),
    upgrade: () => { tone(523, 784, 0.11, 'triangle', 0.07); tone(784, 1046, 0.14, 'sine', 0.06); },
    levelUp: () => { tone(440, 554, 0.1, 'triangle', 0.07); setTimeout(() => tone(554, 659, 0.1, 'triangle', 0.07), 90); setTimeout(() => tone(659, 880, 0.18, 'sine', 0.08), 180); },
    buy: () => { tone(587, 880, 0.09, 'triangle', 0.07); setTimeout(() => tone(880, 1175, 0.11, 'sine', 0.06), 55); },
    craftMythic: () => { tone(392, 587, 0.14, 'triangle', 0.085); setTimeout(() => tone(587, 880, 0.18, 'triangle', 0.085), 90); setTimeout(() => tone(880, 1320, 0.26, 'sine', 0.095), 180); },
    sell: () => { tone(740, 440, 0.12, 'triangle', 0.06); },
    ward: () => { tone(520, 980, 0.14, 'sine', 0.055); },
    recall: () => { tone(392, 784, 0.22, 'triangle', 0.06); },
    turretWarn: () => { tone(620, 480, 0.11, 'square', 0.06); },
    dragonRoar: () => { tone(95, 42, 0.55, 'sawtooth', 0.13); tone(190, 72, 0.45, 'square', 0.07); },
    bossSpawn: () => { tone(110, 82, 0.45, 'sawtooth', 0.11); setTimeout(() => tone(220, 165, 0.35, 'triangle', 0.08), 140); },
    buffGain: () => { tone(523, 1046, 0.2, 'triangle', 0.08); },
    rally: () => { tone(294, 440, 0.22, 'sawtooth', 0.09); setTimeout(() => tone(440, 587, 0.28, 'triangle', 0.09), 120); },
    waterSplash: () => { tone(420, 180, 0.10, 'sine', 0.055); tone(680, 290, 0.07, 'triangle', 0.04); },
    doubleJump: () => { tone(440, 980, 0.13, 'triangle', 0.075); setTimeout(() => tone(660, 1320, 0.11, 'sine', 0.065), 45); },
    parkourReset: () => {
      tone(587.33, 880, 0.11, 'triangle', 0.09);
      setTimeout(() => tone(880, 1174.66, 0.12, 'sine', 0.085), 55);
      setTimeout(() => tone(1174.66, 1760, 0.22, 'sine', 0.095), 115);
    },
    bossWallStun: () => {
      tone(140, 48, 0.26, 'square', 0.11);
      setTimeout(() => tone(520, 1040, 0.18, 'triangle', 0.08), 70);
    },
    bossExposed: () => {
      tone(660, 990, 0.12, 'triangle', 0.08);
      setTimeout(() => tone(990, 1480, 0.18, 'sine', 0.085), 65);
    },
    questDone: () => { tone(523, 659, 0.09, 'triangle', 0.08); setTimeout(() => tone(659, 784, 0.09, 'triangle', 0.08), 80); setTimeout(() => tone(784, 1046, 0.18, 'sine', 0.09), 160); },
    hitMagic: () => { tone(620, 260, 0.08, 'triangle', 0.055); }
  };
})();
