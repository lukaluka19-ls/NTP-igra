// Puts what a read-only field holds on the clipboard. Where the page may not, the text is selected and
// tell(words) says what to press.

export function copyText(field, button, tell) {
  const selectInstead = () => {
    field.select();
    tell('Copying is blocked here. Press Ctrl+C to copy the selected text.');
  };
  if (!navigator.clipboard) { selectInstead(); return; }
  navigator.clipboard.writeText(field.value).then(() => { button.textContent = 'Copied'; }, selectInstead);
}
