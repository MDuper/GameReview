export function initModal(dialog, { onClose } = {}) {
  let opener;
  let pointerStartedOutside = false;

  dialog.addEventListener('pointerdown', (event) => {
    pointerStartedOutside = event.target === dialog;
  });

  dialog.addEventListener('click', (event) => {
    if ((event.target === dialog && pointerStartedOutside) || event.target.closest('[data-modal-close]')) {
      dialog.close();
    }
    pointerStartedOutside = false;
  });

  dialog.addEventListener('close', () => {
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
    onClose?.(dialog.returnValue);
  });

  return {
    open(trigger = document.activeElement) {
      if (dialog.open) return;
      opener = trigger;
      pointerStartedOutside = false;
      dialog.returnValue = '';
      dialog.showModal();
    },
  };
}
