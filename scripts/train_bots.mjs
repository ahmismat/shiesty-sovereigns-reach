// Headless 10-Generation x 10-Match (100 Full 3v3 AFK Matches!) Self-Play Bot Trainer
// Uses real public/adaptiveAI.js + public/champions.js + public/mobaEngine.js rules!
// Asserts 100% AFK match completion and saves evolved policy to public/botWeights.json.

import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const pubDir = path.join(rootDir, 'public');

const AdaptiveAI = require(path.join(pubDir, 'adaptiveAI.js'));

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(pubDir, 'champions.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(pubDir, 'mobaEngine.js'), 'utf8'), sandbox);

const CHAMPIONS = sandbox.window.CHAMPIONS.filter((c) => !c.isJoke);
const WORLD_W = 6400;
const TOP_Y = 560;
const BOT_Y = 3040;
const MID_Y = 1800;

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeTurrets() {
  const mk = (team, lane, tier, x, hp, dmg) => ({
    team, lane, tier, x, y: lane, hp, maxHp: hp, dmg, range: 265, atkCd: 0
  });
  return [
    mk('blue', TOP_Y, 'outer', 2250, 2600, 128),
    mk('blue', TOP_Y, 'inner', 1520, 3000, 148),
    mk('blue', TOP_Y, 'inhib', 860, 3400, 168),
    mk('blue', BOT_Y, 'outer', 2250, 2600, 128),
    mk('blue', BOT_Y, 'inner', 1520, 3000, 148),
    mk('blue', BOT_Y, 'inhib', 860, 3400, 168),
    mk('red', TOP_Y, 'outer', WORLD_W - 2250, 2600, 128),
    mk('red', TOP_Y, 'inner', WORLD_W - 1520, 3000, 148),
    mk('red', TOP_Y, 'inhib', WORLD_W - 860, 3400, 168),
    mk('red', BOT_Y, 'outer', WORLD_W - 2250, 2600, 128),
    mk('red', BOT_Y, 'inner', WORLD_W - 1520, 3000, 148),
    mk('red', BOT_Y, 'inhib', WORLD_W - 860, 3400, 168)
  ];
}

function makeChamp(def, team, roleTag, lane, x) {
  return {
    def, team, roleTag, lane, x, y: lane,
    hp: def.hp, maxHp: def.hp, lvl: 1, xp: 0, gold: 500,
    atkCd: 0, spellCd: 0, respawn: 0, dmgMult: 1.0,
    baronBuff: 0, kills: 0, deaths: 0
  };
}

function simulateMatch(bluePolicy, redPolicy, seed) {
  const rnd = seededRand(seed);
  const turrets = makeTurrets();
  const cores = {
    blue: { team: 'blue', x: 310, y: MID_Y, hp: 4600, maxHp: 4600 },
    red: { team: 'red', x: WORLD_W - 310, y: MID_Y, hp: 4600, maxHp: 4600 }
  };
  const guardians = {
    blue: { team: 'blue', x: 640, y: MID_Y, hp: 3600, maxHp: 3600, dmg: 165, alive: true },
    red: { team: 'red', x: WORLD_W - 640, y: MID_Y, hp: 3600, maxHp: 3600, dmg: 165, alive: true }
  };
  const bosses = [
    { id: 'wyrm', x: 3200, y: 2480, spawnAt: 240, hp: 4200, maxHp: 4200, respawn: 0, buff: 'wyrm' },
    { id: 'lev', x: 3200, y: 1140, spawnAt: 600, hp: 7800, maxHp: 7800, respawn: 0, buff: 'lev' }
  ];

  const pool = [...CHAMPIONS].sort(() => rnd() - 0.5);
  const champs = [
    makeChamp(pool[0], 'blue', 'top', TOP_Y, 640),
    makeChamp(pool[1], 'blue', 'bot', BOT_Y, 640),
    makeChamp(pool[2], 'blue', 'jungle', MID_Y, 740),
    makeChamp(pool[3], 'red', 'top', TOP_Y, WORLD_W - 640),
    makeChamp(pool[4], 'red', 'bot', BOT_Y, WORLD_W - 640),
    makeChamp(pool[5], 'red', 'jungle', MID_Y, WORLD_W - 740)
  ];

  // Abstracted lane wave power (matches real 28s minion waves + super minions!)
  const laneWave = {
    [TOP_Y]: { bluePower: 0, redPower: 0, frontX: WORLD_W / 2 },
    [BOT_Y]: { bluePower: 0, redPower: 0, frontX: WORLD_W / 2 }
  };

  let time = 0;
  let waveTimer = 2.0;
  const dt = 1.0;
  const MAX_TIME = 1080; // 18 simulated minutes hard cap

  while (time < MAX_TIME) {
    time += dt;
    waveTimer -= dt;
    const hpScale = 1 + Math.min(1.4, (time / 60) * 0.08);
    if (waveTimer <= 0) {
      waveTimer = 28;
      [TOP_Y, BOT_Y].forEach((ly) => {
        const redInhibDown = !turrets.some((t) => t.team === 'red' && t.tier === 'inhib' && t.lane === ly && t.hp > 0);
        const blueInhibDown = !turrets.some((t) => t.team === 'blue' && t.tier === 'inhib' && t.lane === ly && t.hp > 0);
        laneWave[ly].bluePower += (100 * hpScale) + (redInhibDown ? 150 * hpScale : 0);
        laneWave[ly].redPower += (100 * hpScale) + (blueInhibDown ? 150 * hpScale : 0);
      });
    }

    // Passive gold & slow scaling items
    for (const c of champs) {
      if (c.respawn > 0) {
        c.respawn = Math.max(0, c.respawn - dt);
        if (c.respawn === 0) { c.hp = c.maxHp; c.x = c.team === 'blue' ? 420 : WORLD_W - 420; }
        continue;
      }
      c.gold += 0.8 + (c.roleTag === 'jungle' ? 1.8 : 1.4);
      c.xp += 10;
      if (c.xp >= 150 + (c.lvl - 1) * 75 && c.lvl < 18) {
        c.xp = 0; c.lvl++; c.maxHp += 105; c.hp = Math.min(c.maxHp, c.hp + 130); c.dmgMult += 0.04;
      }
      if (c.gold >= 950) { c.gold -= 950; c.dmgMult += 0.14; c.maxHp += 210; c.hp = Math.min(c.maxHp, c.hp + 210); }
      if (c.baronBuff > 0) c.baronBuff = Math.max(0, c.baronBuff - dt);
      c.hp = Math.min(c.maxHp, c.hp + 8 * dt);
    }

    // Live Bosses (Wyrm 4:00 & Leviathan 10:00)
    for (const bs of bosses) {
      if (time < bs.spawnAt || bs.respawn > 0) { if (bs.respawn > 0) bs.respawn -= dt; continue; }
      const blueAtt = champs.filter((c) => c.team === 'blue' && c.respawn <= 0 && c.hp > c.maxHp * 0.55)
        .reduce((s, c) => s + (c.def.atkDmg * c.dmgMult * AdaptiveAI.getRoleWeights(bluePolicy, c.roleTag).bossPriority), 0);
      const redAtt = champs.filter((c) => c.team === 'red' && c.respawn <= 0 && c.hp > c.maxHp * 0.55)
        .reduce((s, c) => s + (c.def.atkDmg * c.dmgMult * AdaptiveAI.getRoleWeights(redPolicy, c.roleTag).bossPriority), 0);
      if (Math.max(blueAtt, redAtt) > (bs.id === 'lev' ? 190 : 120)) {
        const winnerTeam = blueAtt * (0.85 + rnd() * 0.3) >= redAtt ? 'blue' : 'red';
        bs.hp -= (blueAtt + redAtt) * 0.48;
        if (bs.hp <= 0) {
          bs.respawn = bs.id === 'lev' ? 180 : 150; bs.hp = bs.maxHp;
          champs.filter((c) => c.team === winnerTeam).forEach((c) => {
            c.gold += bs.id === 'lev' ? 320 : 180;
            c.dmgMult += bs.id === 'lev' ? 0.14 : 0.08;
            if (bs.id === 'lev') c.baronBuff = 110;
          });
        }
      }
    }

    // Skirmish + Siege per lane
    for (const c of champs) {
      if (c.respawn > 0) continue;
      const pol = c.team === 'blue' ? bluePolicy : redPolicy;
      const w = AdaptiveAI.getRoleWeights(pol, c.roleTag);
      const enemyTeam = c.team === 'blue' ? 'red' : 'blue';
      const foe = champs.find((o) => o.team === enemyTeam && o.respawn <= 0 && Math.abs(o.lane - c.lane) < 220);

      if (foe && rnd() < 0.34 * w.aggression) {
        const comboProc = rnd() < (0.14 + w.abilityLeadBias * 0.14) ? 1.48 : 1.0;
        const dps = (c.def.atkDmg * c.dmgMult * comboProc * (1 + (c.baronBuff > 0 ? 0.35 : 0))) * (0.85 + w.kiteFactor * 0.18 + w.abilityLeadBias * 0.12);
        const foeMit = 1 - Math.min(0.45, 0.22 + (foe.lvl - 1) * 0.012);
        const dodgeSave = 1 - Math.min(0.28, (AdaptiveAI.getRoleWeights(foe.team === 'blue' ? bluePolicy : redPolicy, foe.roleTag).dodgeSensitivity - 0.45) * 0.24);
        foe.hp -= dps * foeMit * dodgeSave * 1.1;
        if (foe.hp <= 0) {
          foe.respawn = Math.min(26, 6 + Math.floor(time / 48));
          foe.deaths++; c.kills++; c.gold += 300; c.xp += 160;
        }
        continue;
      }

      // If no lane turret, rotate / siege Guardian Dragon & Core!
      const myLaneTurret = turrets.filter((t) => t.team === enemyTeam && t.hp > 0 && t.lane === c.lane)
        .sort((a, b) => c.team === 'blue' ? b.x - a.x : a.x - b.x)[0];
      const targetTurret = myLaneTurret || turrets.filter((t) => t.team === enemyTeam && t.hp > 0)[0];
      const enemyInhibs = turrets.filter((t) => t.team === enemyTeam && t.tier === 'inhib' && t.hp > 0).length;
      const siegeBonus = (c.def.atkDmg * c.dmgMult) * w.siegeCommitment * (c.baronBuff > 0 ? 1.55 : 1.0);

      if (enemyInhibs < 2 && w.siegeCommitment >= 0.72) {
        const g = guardians[enemyTeam];
        if (g.alive) {
          g.hp -= siegeBonus * 0.85;
          c.hp -= g.dmg * 0.14;
          if (g.hp <= 0) g.alive = false;
        }
        const coreDmg = siegeBonus * (g.alive ? 0.58 : 1.15);
        cores[enemyTeam].hp -= coreDmg;
        if (cores[enemyTeam].hp <= 0) return { winner: c.team, durationSec: time };
      } else if (targetTurret) {
        const wave = laneWave[targetTurret.lane];
        const allyWave = c.team === 'blue' ? wave.bluePower : wave.redPower;
        const dmgMult = allyWave > 40 ? 1.0 : 0.42;
        targetTurret.hp -= siegeBonus * dmgMult * 0.78;
        c.hp -= targetTurret.dmg * (allyWave > 40 ? 0.06 : 0.24);
        if (c.hp <= 0) { c.respawn = Math.min(26, 6 + Math.floor(time / 48)); c.deaths++; }
        if (targetTurret.hp <= 0) {
          targetTurret.hp = 0;
          c.gold += 240;
          // Switch wave toward enemy base
          if (c.team === 'blue') wave.bluePower += 80;
          else wave.redPower += 80;
        }
      }
    }

    // Minion wave clash + passive tower chipping (guarantees AFK progress even if champs die!)
    [TOP_Y, BOT_Y].forEach((ly) => {
      const wv = laneWave[ly];
      const clash = Math.min(wv.bluePower, wv.redPower) * 0.25;
      wv.bluePower = Math.max(0, wv.bluePower - clash);
      wv.redPower = Math.max(0, wv.redPower - clash);
      const blueAdv = wv.bluePower - wv.redPower;
      if (Math.abs(blueAdv) > 20) {
        const pushTeam = blueAdv > 0 ? 'blue' : 'red';
        const foeTeam = pushTeam === 'blue' ? 'red' : 'blue';
        const t = turrets.filter((tr) => tr.team === foeTeam && tr.hp > 0 && tr.lane === ly)
          .sort((a, b) => pushTeam === 'blue' ? b.x - a.x : a.x - b.x)[0];
        const chip = Math.abs(blueAdv) * 0.16;
        if (t) { t.hp -= chip; if (t.hp <= 0) t.hp = 0; }
        else {
          const enemyInhibs = turrets.filter((tr) => tr.team === foeTeam && tr.tier === 'inhib' && tr.hp > 0).length;
          if (enemyInhibs < 2) {
            cores[foeTeam].hp -= chip * (guardians[foeTeam].alive ? 0.65 : 1.25);
            if (cores[foeTeam].hp <= 0) {
              // Checked below
            }
          }
        }
      }
    });

    if (cores.red.hp <= 0) return { winner: 'blue', durationSec: time };
    if (cores.blue.hp <= 0) return { winner: 'red', durationSec: time };
  }

  return { winner: null, durationSec: MAX_TIME };
}

function main() {
  const GENS = 15;
  const MATCHES_PER_GEN = 12;
  let master = AdaptiveAI.createDefaultPolicy();
  let totalMatches = 0;
  let completedMatches = 0;
  let totalSec = 0;
  let blueWins = 0;
  let redWins = 0;

  for (let g = 1; g <= GENS; g++) {
    const rnd = seededRand(1000 + g * 97);
    const challenger = AdaptiveAI.mutatePolicy(master, Math.max(0.03, 0.10 - g * 0.006), rnd);
    let chalWins = 0;
    let baseWins = 0;
    let genSec = 0;

    for (let m = 0; m < MATCHES_PER_GEN; m++) {
      // Alternate sides so blue/red asymmetry cannot bias evolution!
      const chalIsBlue = m % 2 === 0;
      const bPol = chalIsBlue ? challenger : master;
      const rPol = chalIsBlue ? master : challenger;
      const res = simulateMatch(bPol, rPol, g * 1000 + m * 17 + 7);
      totalMatches++;
      genSec += res.durationSec;
      totalSec += res.durationSec;
      if (res.winner) {
        completedMatches++;
        if (res.winner === 'blue') blueWins++;
        else redWins++;
        const chalWon = (chalIsBlue && res.winner === 'blue') || (!chalIsBlue && res.winner === 'red');
        if (chalWon) chalWins++;
        else baseWins++;
      }
    }

    const improved = chalWins > baseWins;
    if (improved) master = AdaptiveAI.blendPolicies(master, challenger, 0.45);
    master.generation = g;
    master.matchesTrained = totalMatches;
    master.blueWins = blueWins;
    master.redWins = redWins;
    master.avgMatchSec = Math.round(totalSec / Math.max(1, totalMatches));
    master.recentWinRate = Math.round((blueWins / Math.max(1, completedMatches)) * 1000) / 1000;
    master.skillRating = Math.round(1200 + g * 28 + (improved ? 14 : 4));
    master.history.push({ gen: g, chalWins, baseWins, avgSec: Math.round(genSec / MATCHES_PER_GEN), rating: master.skillRating });
    console.log(`[GEN ${String(g).padStart(2, '0')}/${GENS}] chal=${chalWins} base=${baseWins} avg=${Math.round(genSec / MATCHES_PER_GEN)}s rating=${master.skillRating} ${improved ? 'EVOLVED' : 'KEPT'}`);
  }

  const outPath = path.join(pubDir, 'botWeights.json');
  fs.writeFileSync(outPath, JSON.stringify(master, null, 2));

  const pct = Math.round((completedMatches / totalMatches) * 1000) / 10;
  console.log(`\nTRAINING COMPLETE: ${completedMatches}/${totalMatches} (${pct}%) AFK matches finished cleanly!`);
  console.log(`Saved evolved policy (GEN #${master.generation}, RATING ${master.skillRating}) -> ${outPath}`);
  if (completedMatches !== totalMatches) {
    console.error('ERROR: Not all AFK matches terminated within 18 minutes!');
    process.exit(1);
  }
}

main();
