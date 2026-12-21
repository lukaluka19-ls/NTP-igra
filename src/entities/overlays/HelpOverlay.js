// The HTML help and pause screen.

import { BURST_COST } from '../../constants/fighter.js';
import { CHARS, isLocked, playable } from '../fighters/roster.js';
import { signatureOf, superOf } from '../fighters/signatures/registry.js';
import { G } from '../../state/gameState.js';

const helpEl = document.getElementById('help'), helpBody = document.getElementById('helpBody');
const keyCaps = names => names.split(' ').map(name => `<kbd>${name}</kbd>`).join(' ');
const helpTable = rows => '<table>' + rows.map(([label, value]) => `<tr><td>${label}</td><td>${value}</td></tr>`).join('') + '</table>';

function iconStyle(element, character, width, height) {
  if (!character.ok) return;
  const iw = character.img.naturalWidth, ih = character.img.naturalHeight;
  const face = character.face || { x: iw / 2, y: ih / 2, h: ih * 0.8 };
  const scale = height / (face.h * 1.05);
  element.style.backgroundImage = `url("${character.img.src}")`;
  element.style.backgroundSize = `${iw * scale}px ${ih * scale}px`;
  element.style.backgroundPosition = `${width / 2 - face.x * scale}px ${height / 2 - face.y * scale}px`;
}

function movementTable() {
  return helpTable([
    ['Walk left / right', keyCaps('A D') + ' or ' + keyCaps('← →')], ['Jump (hold a direction to jump that way)', keyCaps('W') + ' or ' + keyCaps('↑')],
    ['Crouch', keyCaps('S') + ' or ' + keyCaps('↓')], ['Block: hold BACK (away from him)', '+ ' + keyCaps('S') + ' = low block'],
    ['Dash / back-dash', 'double-tap forward / back'],
    ['🖱 Left punch', keyCaps('LEFT CLICK') + ' (or ' + keyCaps('J') + ')'], ['🖱 Right punch', keyCaps('RIGHT CLICK') + ' (or ' + keyCaps('K') + ')'],
    ['💥 Break away (costs meter)', keyCaps('Q')],
    ['🍲 CORBA: heal 25% HP', keyCaps('E') + ' — once per match'],
  ]);
}

function comboTable() {
  return helpTable([
    ['<b style="color:#ffcc00">★ Signature (half meter)</b>', keyCaps('L R R L')],
    ['<b style="color:#ff7043">★★ Super (full meter)</b>', keyCaps('R L L R')],
    ['Roundhouse kick (knocks down)', keyCaps('L L R')],
    ['Hook', keyCaps('L R L')], ['Body kick', keyCaps('R R')], ['One-two', keyCaps('L R')],
    ['Uppercut (launches)', keyCaps('S') + ' + ' + keyCaps('L')], ['Sweep (low, knocks down)', keyCaps('S') + ' + ' + keyCaps('R')],
    ['Jump punch / jump kick', 'in the air ' + keyCaps('L') + ' / ' + keyCaps('R')],
    ['Throw (up close)', 'forward + ' + keyCaps('R')],
  ]);
}

function systemTable() {
  return helpTable([
    ['Pause + help', keyCaps('P')], ['Fighter select', keyCaps('Esc')], ['Music on / off', keyCaps('M')],
    ['Voice on / off (title screen)', keyCaps('V')], ['Rematch', keyCaps('Enter') + ' / click'],
  ]);
}

function rulesText() {
  return `
    <p><b>L / R</b> = left / right mouse button. Click quickly (within ~0.4 s) for strings.</p>
    <p>Combos chain when a hit lands or is blocked. A missed move has to recover first.</p>
    <p><b>Blocking:</b> hold back. Standing block stops all but sweeps, low block stops all but jump attacks. Throws can't be blocked.</p>
    <p><b>CORBA</b> heals 25 HP over 1 second, <b>once per match</b>. Get hit while drinking and it's spilled (and gone).</p>
    <p><b>Meter</b> (yellow bar) fills when you hit or get hit, faster when you get hit. Half buys the signature, full buys the stronger super. <b>Break away</b> (${BURST_COST}% of the bar) knocks the opponent off you, even while you are being hit, but not while held in a throw. <b>Armour</b> (silver bar) soaks damage until it shatters.</p>
    <p><b>Best of 3.</b> On match point the loser is dizzy: <b style="color:#ff5252">FINISH HIM!</b><br>
       Type his <b>name</b> on the keyboard (e.g. <kbd>slavko</kbd>) for a <b style="color:#ff5252">FATALITY</b>, or hit him for a normal finish. You have 10 s.</p>`;
}

function fighterCard(character, i) {
  const signature = signatureOf(character);
  const badge = !character.enabled ? ' — coming soon' : isLocked(character) ? ' 🔒' : '';
  return `<div class="fcard${playable(character) ? '' : ' off'}"><div class="fi" data-i="${i}"></div><div><b>${character.name}${badge}</b><br>
    <span class="sg">★ ${signature.name}</span><br><span class="ds">${signature.desc}<br><i>Super:</i> ${superOf(character).name}<br><i>Fatality:</i> ${signature.fatal}</span></div></div>`;
}

function buildHelp() {
  helpBody.innerHTML = `
    <div class="hcols">
      <div class="hcard"><h3>CONTROLS</h3>${movementTable()}<h3 style="margin-top:10px">GAME KEYS</h3>${systemTable()}</div>
      <div class="hcard"><h3>MOUSE COMBOS</h3>${comboTable()}</div>
      <div class="hcard"><h3>HOW IT WORKS</h3>${rulesText()}</div>
    </div>
    <div class="hcard" style="margin-top:12px"><h3>FIGHTERS</h3><div class="fighters">${CHARS.map(fighterCard).join('')}</div></div>`;
  helpBody.querySelectorAll('.fi').forEach(element => iconStyle(element, CHARS[Number(element.dataset.i)], 48, 56));
}

export function openHelp() {
  buildHelp();
  G.helpOpen = true;
  helpEl.classList.add('open');
  if (window.speechSynthesis) speechSynthesis.cancel();
}

export function closeHelp() {
  G.helpOpen = false;
  helpEl.classList.remove('open');
}
document.getElementById('helpClose').addEventListener('click', closeHelp);
helpEl.addEventListener('click', event => { if (event.target === helpEl) closeHelp(); });
