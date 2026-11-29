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

export function initConfirmation(dialog) {
  const title = dialog.querySelector('[data-confirm-title]');
  const description = dialog.querySelector('[data-confirm-description]');
  let onConfirm;
  const modal = initModal(dialog, {
    onClose(value) {
      const action = onConfirm;
      onConfirm = null;
      if (value === 'delete') action?.();
    },
  });

  return (trigger, heading, message, action) => {
    title.textContent = heading;
    description.textContent = message;
    onConfirm = action;
    modal.open(trigger);
  };
}
