// The HTML parts of online play: the title screen button and the dialog with the invite link.

const byId = id => document.getElementById(id);
const playButton = byId('playOnline'), dialog = byId('online'), status = byId('onlineStatus');
const invite = byId('onlineInvite'), link = byId('onlineLink'), copy = byId('onlineCopy'), close = byId('onlineClose');

export function setUpOnlinePanel({ host, leave }) {
  playButton.addEventListener('click', host);
  copy.addEventListener('click', copyLink);
  close.addEventListener('click', () => { dialog.close(); leave(); });
  dialog.addEventListener('cancel', leave);      // Escape
}

export function showOnlineButton(visible) {
  if (playButton.hidden === visible) playButton.hidden = !visible;
}

function open(message, closeLabel) {
  status.textContent = message;
  close.textContent = closeLabel;
  if (!dialog.open) dialog.showModal();
}

export function showInvite(url) {
  link.value = url;
  copy.textContent = 'Copy link';
  invite.hidden = false;
  open('Waiting for your opponent to open the link.', 'Cancel');
}

export function showNotice(message) {
  invite.hidden = true;
  open(message, 'Close');
}

export function hidePanel() {
  if (dialog.open) dialog.close();
}

function copyLink() {
  const selectInstead = () => {
    link.select();
    status.textContent = 'Copying is blocked here. Press Ctrl+C to copy the selected link.';
  };
  if (!navigator.clipboard) { selectInstead(); return; }
  navigator.clipboard.writeText(link.value).then(() => { copy.textContent = 'Copied'; }, selectInstead);
}
