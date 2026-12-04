// hud.js — DOOM-style angular HUD overlay (DOM/CSS, crisp at any resolution)
import { clamp } from './util.js';

export function buildHUD() {
  const el = document.createElement('div');
  el.id = 'hud';
  el.innerHTML = `
    <div id="hud-vignette"></div>
    <div id="hud-damage"></div>

    <!-- top center: target/locked enemy bar -->
    <div id="target-wrap">
      <div id="target-name">DEMON</div>
      <div id="target-bar"><div id="target-fill"></div></div>
    </div>

    <!-- top right: player status bars -->
    <div id="status-top">
      <div class="sbar"><div class="sbar-fill" id="hp-fill"></div><div class="sbar-seg"></div></div>
      <div class="sbar sbar-sm"><div class="sbar-fill armor" id="ar-fill"></div></div>
      <div id="lives">◆ <span id="lives-n">2</span></div>
    </div>

    <!-- top left: chevrons / runes -->
    <div id="top-left">
      <div class="chev">◆ <span id="pips">2</span></div>
    </div>

    <!-- objective markers -->
    <div id="objective"></div>

    <!-- center messages -->
    <div id="center-msg"></div>
    <div id="wave-msg"></div>

    <!-- crosshair -->
    <div id="crosshair">
      <div class="ch-dot"></div>
      <div class="ch-arm top"></div><div class="ch-arm bottom"></div>
      <div class="ch-arm left"></div><div class="ch-arm right"></div>
      <div id="hitmarker"></div>
    </div>

    <!-- bottom left: abilities -->
    <div id="bottom-left">
      <div class="rune-icons"><div class="rune-ic">✦</div><div class="rune-ic">◈</div></div>
      <div id="dash-pips"></div>
      <div id="hp-num">100</div>
    </div>

    <!-- bottom center: prompts -->
    <div id="bottom-center">
      <div id="glory-prompt">[ F ] GLORY KILL</div>
      <div id="low-health">LOW HEALTH</div>
      <div id="dash-cool"></div>
    </div>

    <!-- bottom right: ammo -->
    <div id="bottom-right">
      <div id="wpn-name">SUPER SHOTGUN</div>
      <div id="ammo"><span id="ammo-n">12</span></div>
      <div id="ammo-reserve">/ 60</div>
      <div class="ammo-icons"><span>▰</span><span>▰</span><span>▰</span></div>
    </div>

    <!-- kill feed -->
    <div id="kill-feed"></div>
  `;
  document.body.appendChild(el);

  const $ = (id) => document.getElementById(id);
  const refs = {
    el,
    vignette: $('hud-vignette'), damage: $('hud-damage'),
    targetWrap: $('target-wrap'), targetName: $('target-name'), targetFill: $('target-fill'),
    hpFill: $('hp-fill'), arFill: $('ar-fill'), livesN: $('lives-n'), pips: $('pips'),
    centerMsg: $('center-msg'), waveMsg: $('wave-msg'), crosshair: $('crosshair'),
    hitmarker: $('hitmarker'), dashPips: $('dash-pips'), hpNum: $('hp-num'),
    gloryPrompt: $('glory-prompt'), lowHealth: $('low-health'), dashCool: $('dash-cool'),
    ammoN: $('ammo-n'), ammoReserve: $('ammo-reserve'), wpnName: $('wpn-name'),
    killFeed: $('kill-feed'), objective: $('objective'),
  };
  // build dash pips
  refs.dashPips.innerHTML = '<i></i><i></i>';
  refs.dashEls = Array.from(refs.dashPips.children);
  return refs;
}

let hitmarkerT = 0;
let centerT = 0;
let waveT = 0;
let killMsgT = 0;

export function showHitmarker(hud, crit = false) {
  hitmarkerT = crit ? 0.22 : 0.13;
  hud.hitmarker.classList.add('on');
  if (crit) hud.hitmarker.classList.add('crit');
}
export function showCenter(hud, text, dur = 1.2, cls = '') {
  hud.centerMsg.textContent = text;
  hud.centerMsg.className = cls;
  centerT = dur;
}
export function showWave(hud, text, dur = 2.2) {
  hud.waveMsg.textContent = text;
  hud.waveMsg.classList.add('show');
  waveT = dur;
}
export function showKill(hud, text) {
  hud.killFeed.innerHTML = `<div class="kf-item">${text}</div>` + hud.killFeed.innerHTML.slice(0, 400);
  killMsgT = 1.6;
}

export function updateHUD(hud, state, dt, t) {
  const hp = clamp(state.hp / state.hpMax, 0, 1);
  const ar = clamp(state.armor / state.armorMax, 0, 1);
  hud.hpFill.style.width = (hp * 100).toFixed(1) + '%';
  hud.arFill.style.width = (ar * 100).toFixed(1) + '%';
  hud.hpNum.textContent = Math.ceil(state.hp);
  hud.hpNum.style.color = hp < 0.3 ? '#ff4030' : '#e8f0ff';
  hud.ammoN.textContent = state.ammo;
  hud.ammoReserve.textContent = '/ ' + state.reserve;
  hud.livesN.textContent = state.lives;
  hud.pips.textContent = state.lives;
  hud.wpnName.textContent = state.weaponName || 'SUPER SHOTGUN';

  // dash pips
  hud.dashEls.forEach((e, i) => e.classList.toggle('on', i < state.dash));

  // low health
  const low = hp < 0.3;
  hud.lowHealth.style.display = low ? 'block' : 'none';
  if (low) hud.lowHealth.style.opacity = (0.55 + Math.sin(t * 9) * 0.45).toFixed(2);
  // blood vignette intensity
  hud.vignette.style.opacity = low ? (0.35 + (0.3 - hp) * 1.2 + Math.sin(t * 7) * 0.08).toFixed(2) : '0.06';
  // damage flash
  if (state.damageFlash > 0) {
    hud.damage.style.opacity = Math.min(0.85, state.damageFlash).toFixed(2);
  } else hud.damage.style.opacity = '0';

  // target bar
  if (state.target) {
    hud.targetWrap.style.opacity = '1';
    const f = clamp(state.target.hp / state.target.hpMax, 0, 1);
    hud.targetFill.style.width = (f * 100).toFixed(1) + '%';
    hud.targetName.textContent = state.target.name;
    hud.targetFill.style.background = state.target.stagger ? '#66ff44' : '';
  } else hud.targetWrap.style.opacity = '0';

  // glory prompt
  hud.gloryPrompt.style.display = state.canGlory ? 'block' : 'none';
  if (state.canGlory) hud.gloryPrompt.style.opacity = (0.7 + Math.sin(t * 8) * 0.3).toFixed(2);

  // timers
  if (hitmarkerT > 0) {
    hitmarkerT -= dt;
    if (hitmarkerT <= 0) { hud.hitmarker.classList.remove('on', 'crit'); }
  }
  if (centerT > 0) {
    centerT -= dt;
    hud.centerMsg.style.opacity = '1';
    if (centerT <= 0) hud.centerMsg.style.opacity = '0';
  }
  if (waveT > 0) {
    waveT -= dt;
    if (waveT <= 0) hud.waveMsg.classList.remove('show');
  }
  if (killMsgT > 0) {
    killMsgT -= dt;
    if (killMsgT <= 0) hud.killFeed.innerHTML = '';
  }

  // crosshair spread on fire
  hud.crosshair.style.setProperty('--spread', (6 + (state.crossSpread || 0) * 10).toFixed(1) + 'px');
}
