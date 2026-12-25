// The HTML parts of online play: the title screen button and the party dialog.

const byId = id => document.getElementById(id);
const playButton = byId('playOnline'), dialog = byId('online'), status = byId('onlineStatus'), close = byId('onlineClose');
const menu = byId('onlineMenu'), create = byId('onlineCreate'), join = byId('onlineJoin'), joinCode = byId('onlineJoinCode'), error = byId('onlineError');
const invite = byId('onlineInvite'), code = byId('onlineCode'), link = byId('onlineLink');
const copyCode = byId('onlineCopyCode'), copyLink = byId('onlineCopyLink');

export function setUpOnlinePanel({ host, joinParty, leave }) {
  playButton.addEventListener('click', () => showMenu());
  create.addEventListener('click', host);
  join.addEventListener('submit', event => { event.preventDefault(); joinParty(joinCode.value); });
  copyCode.addEventListener('click', () => copyText(code, copyCode));
  copyLink.addEventListener('click', () => copyText(link, copyLink));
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
  open({ section: menu, message: '', closeLabel: 'Close', focus: problem ? joinCode : create });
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

function copyText(field, button) {
  const selectInstead = () => {
    field.select();
    status.textContent = 'Copying is blocked here. Press Ctrl+C to copy the selected text.';
  };
  if (!navigator.clipboard) { selectInstead(); return; }
  navigator.clipboard.writeText(field.value).then(() => { button.textContent = 'Copied'; }, selectInstead);
}
