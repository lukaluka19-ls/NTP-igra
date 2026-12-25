// The HTML help and pause screen.

import { BURST_COST } from '../../constants/fighter.js';
import { CHARS, isLocked, playable } from '../../../shared/state/roster.js';
import { signatureOf, superOf } from '../fighters/signatures/registry.js';
import { app } from '../../../shared/state/appState.js';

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
    ['Perfect block: no damage, fills meter', 'press back just as the hit lands'],
    ['Roll through him (cannot be hit)', 'hold ' + keyCaps('S') + ', double-tap a direction'],
    ['Double jump', 'press jump again in the air (somersault)'],
    ['Wall jump', 'jump into the wall, press jump again to spring off it over him'],
    ['Crouch', keyCaps('S') + ' or ' + keyCaps('↓')], ['Block: hold BACK (away from him)', '+ ' + keyCaps('S') + ' = low block'],
    ['Dash / back-dash', 'double-tap forward / back'],
    ['🖱 Left punch', keyCaps('LEFT CLICK') + ' (or ' + keyCaps('J') + ')'], ['🖱 Right punch', keyCaps('RIGHT CLICK') + ' (or ' + keyCaps('K') + ')'],
    ['💥 Break away (costs meter)', keyCaps('Q')],
    ['🍲 CORBA: heal 25% HP', keyCaps('E') + ' — once per match'],
  ]);
}

function comboTable() {
  return helpTable([
    ['<b style="color:var(--plum)">★ Signature (half meter)</b>', keyCaps('L R R L')],
    ['<b style="color:var(--brick)">★★ Super (full meter)</b>', keyCaps('R L L R')],
    ['Roundhouse kick (knocks down)', keyCaps('L L R')],
    ['Hook', keyCaps('L R L')], ['Body kick', keyCaps('R R')], ['One-two', keyCaps('L R')],
    ['Uppercut (launches)', keyCaps('S') + ' + ' + keyCaps('L')], ['Sweep (low, knocks down)', keyCaps('S') + ' + ' + keyCaps('R')],
    ['Jump punch / jump kick', 'in the air ' + keyCaps('L') + ' / ' + keyCaps('R')],
    ['Throw (up close)', 'forward + ' + keyCaps('R')],
    ['Break a throw', keyCaps('R') + ' as you are grabbed'],
    ['Get up: roll away / stay down', 'hold back / hold ' + keyCaps('S')],
  ]);
}

function systemTable() {
  return helpTable([
    ['Pause + help', keyCaps('P')], ['Fighter select', keyCaps('Esc')], ['Music on / off', keyCaps('M')],
    ['Voice on / off (title screen)', keyCaps('V')], ['Rematch', keyCaps('Enter') + ' / click'],
    ['Hit boxes and move phases', keyCaps('F2')],
  ]);
}

function trainingTable() {
  return helpTable([
    ['Start', '<b>TRAINING</b> on the title screen (or ' + keyCaps('T') + '), pick your fighter, then the dummy'],
    ['Change the dummy', keyCaps('T') + ' — stands, blocks, blocks low, jumps, punches, fights back'],
    ['Reset positions', keyCaps('Backspace')],
    ['What is different', 'No timer or knockouts, the meter stays full, health comes back. Your clicks and last combo are shown.'],
  ]);
}

function phoneTable() {
  return helpTable([
    ['Move, jump, crouch, block', 'the joystick'],
    ['Punches', '<b>L</b> and <b>R</b>'],
    ['Signature / super', '<b>SPECIAL</b> / <b>SUPER</b>'],
    ['Break away / heal', '<b>BREAK</b> / <b>CORBA</b>'],
    ['Pause and help / leave', '<b>❚❚</b> / <b>✕</b>'],
    ['Training: dummy / reset', '<b>T</b> / <b>↺</b>'],
  ]);
}

function rulesText() {
  return `
    <p><b>L / R</b> = left / right mouse button. Click quickly (within ~0.4 s) for strings.</p>
    <p>Combos chain when a hit lands or is blocked. A missed move has to recover first. The fourth hit in a row knocks down.</p>
    <p><b>Stunned</b> (stars): free hits until it wears off, or until the third hit after the psychic blast. You cannot break away or break a throw while stunned. <b>Counter:</b> hitting a move as it starts does more damage.</p>
    <p><b>Blocking:</b> hold back. Standing block stops all but sweeps, low block stops all but jump attacks. Throws can't be blocked.</p>
    <p><b>Guard</b> (blue bar): every block drains it. Empty it and the guard breaks, leaving you stunned. It refills when you stop blocking.</p>
    <p><b>CORBA</b> heals 25 HP over 1 second, <b>once per match</b>. Get hit while drinking and it's spilled (and gone).</p>
    <p><b>Meter</b> (yellow bar) fills when you hit or get hit, faster when you get hit. Half buys the signature, full buys the stronger super. Every signature that hits does the same damage, and every super that hits does twice that. <b>Break away</b> (${BURST_COST}% of the bar) knocks the opponent off you, even while you are being hit, but not while held in a throw.</p>
    <p><b>Best of 3.</b> On match point the loser is dizzy: <b style="color:var(--brick)">FINISH HIM!</b><br>
       Type his <b>name</b> on the keyboard (e.g. <kbd>slavko</kbd>) for a <b style="color:var(--brick)">FATALITY</b>, or hit him for a normal finish. You have 10 s.</p>`;
}

function fighterCard(character, i) {
  const signature = signatureOf(character);
  const badge = !character.enabled ? ' — coming soon' : isLocked(character) ? ' 🔒' : '';
  return `<div class="fcard${playable(character) ? '' : ' off'}"><div class="fi" data-i="${i}"></div><div><b>${character.name}${badge}</b><br>
    <span class="sg">★ ${signature.name}</span><br><span class="ds">${signature.desc}<br><i>Super:</i> ${superOf(character).name}<br><i>Fatality:</i> ${signature.fatal}</span></div></div>`;
}

function buildHelp(note) {
  helpBody.innerHTML = `
    ${note ? `<p>${note}</p>` : ''}
    <div class="hcols">
      <div class="hcard"><h3>CONTROLS</h3>${movementTable()}<h3 style="margin-top:10px">GAME KEYS</h3>${systemTable()}</div>
      <div class="hcard"><h3>MOUSE COMBOS</h3>${comboTable()}</div>
      <div class="hcard"><h3>HOW IT WORKS</h3>${rulesText()}</div>
    </div>
    <div class="hcols two">
      <div class="hcard"><h3>TRAINING</h3>${trainingTable()}</div>
      <div class="hcard"><h3>ON A PHONE</h3>${phoneTable()}</div>
    </div>
    <div class="hcard" style="margin-top:12px"><h3>FIGHTERS</h3><div class="fighters">${CHARS.map(fighterCard).join('')}</div></div>`;
  helpBody.querySelectorAll('.fi').forEach(element => iconStyle(element, CHARS[Number(element.dataset.i)], 48, 56));
}

// note: what to say above the tables, if anything
export function openHelp(note = '') {
  buildHelp(note);
  app.helpOpen = true;
  helpEl.classList.add('open');
  if (window.speechSynthesis) speechSynthesis.cancel();
}

export function closeHelp() {
  app.helpOpen = false;
  helpEl.classList.remove('open');
}
document.getElementById('helpClose').addEventListener('click', closeHelp);
helpEl.addEventListener('click', event => { if (event.target === helpEl) closeHelp(); });
