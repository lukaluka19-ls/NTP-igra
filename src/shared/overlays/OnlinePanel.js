// The HTML parts of online play that both games use: the title screen button and the dialog in which a party
// is created or joined, and in which the 2D game waits for its opponent.

import { copyText } from './copyText.js';

const byId = id => document.getElementById(id);
const playButton = byId('playOnline'), dialog = byId('online'), status = byId('onlineStatus'), close = byId('onlineClose');
const menu = byId('onlineMenu'), create = byId('onlineCreate'), create3d = byId('onlineCreate3d'), join = byId('onlineJoin'), joinCode = byId('onlineJoinCode'), error = byId('onlineError');
const invite = byId('onlineInvite'), code = byId('onlineCode'), link = byId('onlineLink');
const copyCode = byId('onlineCopyCode'), copyLink = byId('onlineCopyLink');

const tellBlocked = words => { status.textContent = words; };

// host3d: null where the 3D game cannot run; join(typed): what was typed as a party code
export function setUpOnlinePanel({ host, host3d, join: joinTyped, leave }) {
  create3d.hidden = !host3d;
  playButton.addEventListener('click', () => showMenu());
  create.addEventListener('click', host);
  if (host3d) create3d.addEventListener('click', host3d);
  join.addEventListener('submit', event => { event.preventDefault(); joinTyped(joinCode.value); });
  copyCode.addEventListener('click', () => copyText(code, copyCode, tellBlocked));
  copyLink.addEventListener('click', () => copyText(link, copyLink, tellBlocked));
  close.addEventListener('click', () => { dialog.close(); leave(); });
  dialog.addEventListener('cancel', leave);      // Escape
}

export function showOnlineButton(visible) {
  if (playButton.hidden === visible) playButton.hidden = !visible;
}

function open({ section, message, closeLabel, focus }) {
  menu.hidden = section !== menu;
  invite.hidden = section !== invite;
  status.textContent = message;
  close.textContent = closeLabel;
  if (!dialog.open) dialog.showModal();
  focus.focus();
}

export function showMenu(problem = '') {
  error.textContent = problem;
  joinCode.setAttribute('aria-invalid', String(Boolean(problem)));
  open({ section: menu, message: '', closeLabel: 'Close', focus: problem ? joinCode : create3d.hidden ? create : create3d });
}

export function showInvite({ name, url }) {
  code.value = name;
  link.value = url;
  copyCode.textContent = 'Copy code';
  copyLink.textContent = 'Copy link';
  open({ section: invite, message: 'Waiting for your opponent to join.', closeLabel: 'Cancel', focus: code });
}

export function showJoining() {
  open({ section: null, message: 'Joining the party...', closeLabel: 'Cancel', focus: close });
}

export function showNotice(message) {
  open({ section: null, message, closeLabel: 'Close', focus: close });
}

export function hidePanel() {
  if (dialog.open) dialog.close();
}
