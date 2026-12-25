export const SAVE_FAILURE_MESSAGE =
  'Progress could not be loaded or saved. Browser storage may be full or unavailable.';

export function updateSaveStatus(saved, element) {
  if (!element) return;
  const persisted = saved === true;
  element.hidden = persisted;
  element.textContent = persisted ? '' : SAVE_FAILURE_MESSAGE;
}
