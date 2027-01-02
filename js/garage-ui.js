import { CARS, PARTS, purchaseCar, equipCar, purchasePart, equipPart, unequipPart } from './garage.js';

export function garageIsReadOnly(save) {
  return Boolean(save?.readOnly);
}


export function handleGarageKeydown(event, focusable, close) {
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
    return true;
  }
  if (event.key !== 'Tab') return false;

  const enabled = Array.from(focusable ?? []).filter(element =>
    element && !element.disabled && element.tabIndex !== -1
  );
  if (!enabled.length) {
    event.preventDefault();
    return true;
  }

  const first = enabled[0];
  const last = enabled[enabled.length - 1];
  if (event.shiftKey && event.target === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && event.target === last) {
    event.preventDefault();
    first.focus();
  }
  return true;
}

export function restoreGarageFocus(elements, key) {
  const target = Array.from(elements ?? []).find(element =>
    element?.dataset?.garageFocus === key
  );
  target?.focus();
  return Boolean(target);
}

function statDelta(value, baseline) {
  const delta = Number((value - baseline).toFixed(2));
  return delta > 0 ? '+' + delta : String(delta);
}

export function initGarage({ Save, UI, Input, saveProgress }) {
  const panel = document.getElementById('garage-panel');
  const openButton = document.getElementById('btn-garage');
  const closeButton = document.getElementById('btn-close-garage');
  const cash = document.getElementById('garage-cash');
  const cars = document.getElementById('garage-cars');
  const parts = document.getElementById('garage-parts');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  panel.insertBefore(status, closeButton);

  function closeGarage() {
    panel.hidden = true;
    status.textContent = '';
    UI.showOverlay();
    openButton.focus();
  }

  function render(message = '', focusKey = null) {
    const readOnly = garageIsReadOnly(Save);
    cash.textContent = 'Cash: 
    cars.replaceChildren();
    const equippedProfile = CARS[Save.data.equippedCar] ?? CARS.starter;
    for (const [id, profile] of Object.entries(CARS)) {
      const card = document.createElement('article');
      card.className = 'garage-card';
      const title = document.createElement('h4');
      title.textContent = profile.name + ' · $' + profile.price.toLocaleString('en-US');
      title.tabIndex = -1;
      title.dataset.garageFocus = 'car:' + id;
      const stats = document.createElement('p');
      stats.textContent = 'Acceleration ' + profile.stats.accel + ' · Top speed ' + profile.stats.maxSpeed + ' · Momentum ' + profile.stats.momentum + ' · Nitro recovery ' + profile.stats.nitroRegenRate +
        ' · vs ' + equippedProfile.name + ': accel ' + statDelta(profile.stats.accel, equippedProfile.stats.accel) +
        ' · speed ' + statDelta(profile.stats.maxSpeed, equippedProfile.stats.maxSpeed) +
        ' · momentum ' + statDelta(profile.stats.momentum, equippedProfile.stats.momentum) +
        ' · nitro ' + statDelta(profile.stats.nitroRegenRate, equippedProfile.stats.nitroRegenRate);
      const owned = Save.data.ownedCars.includes(id);
      const equipped = Save.data.equippedCar === id;
      const button = document.createElement('button');
      button.textContent = equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'BUY & EQUIP · $' + profile.price.toLocaleString('en-US');
      const shortfall = Math.max(0, Math.ceil(profile.price - (Save.data.cash || 0)));
      button.disabled = readOnly || equipped || (!owned && shortfall > 0);
      if (!owned && shortfall > 0) button.textContent = 'NEED $' + shortfall.toLocaleString('en-US') + ' MORE';
      button.setAttribute('aria-label', profile.name + ': ' + button.textContent);
      button.addEventListener('click', () => {
        if (garageIsReadOnly(Save)) { status.textContent = 'This save was created by a newer game version. Garage changes are disabled.'; return; }
        const result = owned ? equipCar(Save.data, id) : purchaseCar(Save.data, id);
        if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that vehicle.' : 'That vehicle is unavailable.'; return; }
        if (!owned) equipCar(Save.data, id);
        const saved = saveProgress();
        const action = profile.name + (owned ? ' equipped.' : ' purchased and equipped.');
        render(saved ? action : action + ' This change is only active for this session; storage is unavailable.', 'car:' + id);
      });
      card.append(title, stats, button);
      cars.append(card);
    }

    parts.replaceChildren();
    for (const [category, catalog] of Object.entries(PARTS)) {
      for (const [id, part] of Object.entries(catalog)) {
        const card = document.createElement('article');
        card.className = 'garage-card';
        const title = document.createElement('h4');
        title.textContent = part.name + ' · ' + category;
        title.tabIndex = -1;
        title.dataset.garageFocus = 'part:' + category + ':' + id;
        const detail = document.createElement('p');
        detail.textContent = 'One-time upgrade · $' + part.price.toLocaleString('en-US') + ' · modifier +' + Math.round(part.modifier * 100) + '%';
        const owned = Save.data.ownedParts[category]?.includes(id) ?? false;
        const equipped = Save.data.equippedParts[category] === id;
        const button = document.createElement('button');
        button.textContent = equipped ? 'UNEQUIP' : owned ? 'EQUIP' : 'BUY & EQUIP · $' + part.price.toLocaleString('en-US');
        const shortfall = Math.max(0, Math.ceil(part.price - (Save.data.cash || 0)));
        button.disabled = readOnly || (!owned && shortfall > 0);
        if (!owned && shortfall > 0) button.textContent = 'NEED $' + shortfall.toLocaleString('en-US') + ' MORE';
        button.setAttribute('aria-label', part.name + ' ' + category + ': ' + button.textContent);
        button.addEventListener('click', () => {
          if (garageIsReadOnly(Save)) { status.textContent = 'This save was created by a newer game version. Garage changes are disabled.'; return; }
          const result = equipped ? unequipPart(Save.data, category) : owned ? equipPart(Save.data, category, id) : purchasePart(Save.data, category, id);
          if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that upgrade.' : 'That upgrade is unavailable.'; return; }
          if (!owned) equipPart(Save.data, category, id);
          const saved = saveProgress();
          const action = part.name + (equipped ? ' unequipped.' : owned ? ' equipped.' : ' purchased and equipped.');
          render(saved ? action : action + ' This change is only active for this session; storage is unavailable.', 'part:' + category + ':' + id);
        });
        card.append(title, detail, button);
        parts.append(card);
      }
    }

    if (focusKey) restoreGarageFocus(panel.querySelectorAll('[data-garage-focus]'), focusKey);
  }

  panel.addEventListener('keydown', event => {
    const focusable = panel.querySelectorAll(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    handleGarageKeydown(event, focusable, closeGarage);
  });

  openButton.addEventListener('click', () => {
    Input.clear();
    render();
    UI.hideSettings();
    UI.hideOverlay();
    panel.hidden = false;
    const first = panel.querySelector(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    (first ?? panel).focus();
  });
  closeButton.addEventListener('click', closeGarage);
}
 + Math.floor(Save.data.cash || 0);
    status.textContent = message || (readOnly ? 'This save was created by a newer game version. Garage changes are disabled until you open it in a compatible version.' : '');
    cars.replaceChildren();
    const equippedProfile = CARS[Save.data.equippedCar] ?? CARS.starter;
    for (const [id, profile] of Object.entries(CARS)) {
      const card = document.createElement('article');
      card.className = 'garage-card';
      const title = document.createElement('h4');
      title.textContent = profile.name + ' · $' + profile.price.toLocaleString('en-US');
      title.tabIndex = -1;
      title.dataset.garageFocus = 'car:' + id;
      const stats = document.createElement('p');
      stats.textContent = 'Acceleration ' + profile.stats.accel + ' · Top speed ' + profile.stats.maxSpeed + ' · Momentum ' + profile.stats.momentum + ' · Nitro recovery ' + profile.stats.nitroRegenRate +
        ' · vs ' + equippedProfile.name + ': accel ' + statDelta(profile.stats.accel, equippedProfile.stats.accel) +
        ' · speed ' + statDelta(profile.stats.maxSpeed, equippedProfile.stats.maxSpeed) +
        ' · momentum ' + statDelta(profile.stats.momentum, equippedProfile.stats.momentum) +
        ' · nitro ' + statDelta(profile.stats.nitroRegenRate, equippedProfile.stats.nitroRegenRate);
      const owned = Save.data.ownedCars.includes(id);
      const equipped = Save.data.equippedCar === id;
      const button = document.createElement('button');
      button.textContent = equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'BUY & EQUIP · $' + profile.price.toLocaleString('en-US');
      const shortfall = Math.max(0, Math.ceil(profile.price - (Save.data.cash || 0)));
      button.disabled = equipped || (!owned && shortfall > 0);
      if (!owned && shortfall > 0) button.textContent = 'NEED $' + shortfall.toLocaleString('en-US') + ' MORE';
      button.setAttribute('aria-label', profile.name + ': ' + button.textContent);
      button.addEventListener('click', () => {
        const result = owned ? equipCar(Save.data, id) : purchaseCar(Save.data, id);
        if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that vehicle.' : 'That vehicle is unavailable.'; return; }
        if (!owned) equipCar(Save.data, id);
        const saved = saveProgress();
        const action = profile.name + (owned ? ' equipped.' : ' purchased and equipped.');
        render(saved ? action : action + ' This change is only active for this session; storage is unavailable.', 'car:' + id);
      });
      card.append(title, stats, button);
      cars.append(card);
    }

    parts.replaceChildren();
    for (const [category, catalog] of Object.entries(PARTS)) {
      for (const [id, part] of Object.entries(catalog)) {
        const card = document.createElement('article');
        card.className = 'garage-card';
        const title = document.createElement('h4');
        title.textContent = part.name + ' · ' + category;
        title.tabIndex = -1;
        title.dataset.garageFocus = 'part:' + category + ':' + id;
        const detail = document.createElement('p');
        detail.textContent = 'One-time upgrade · $' + part.price.toLocaleString('en-US') + ' · modifier +' + Math.round(part.modifier * 100) + '%';
        const owned = Save.data.ownedParts[category]?.includes(id) ?? false;
        const equipped = Save.data.equippedParts[category] === id;
        const button = document.createElement('button');
        button.textContent = equipped ? 'UNEQUIP' : owned ? 'EQUIP' : 'BUY & EQUIP · $' + part.price.toLocaleString('en-US');
        const shortfall = Math.max(0, Math.ceil(part.price - (Save.data.cash || 0)));
        button.disabled = !owned && shortfall > 0;
        if (!owned && shortfall > 0) button.textContent = 'NEED $' + shortfall.toLocaleString('en-US') + ' MORE';
        button.setAttribute('aria-label', part.name + ' ' + category + ': ' + button.textContent);
        button.addEventListener('click', () => {
          const result = equipped ? unequipPart(Save.data, category) : owned ? equipPart(Save.data, category, id) : purchasePart(Save.data, category, id);
          if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that upgrade.' : 'That upgrade is unavailable.'; return; }
          if (!owned) equipPart(Save.data, category, id);
          const saved = saveProgress();
          const action = part.name + (equipped ? ' unequipped.' : owned ? ' equipped.' : ' purchased and equipped.');
          render(saved ? action : action + ' This change is only active for this session; storage is unavailable.', 'part:' + category + ':' + id);
        });
        card.append(title, detail, button);
        parts.append(card);
      }
    }

    if (focusKey) restoreGarageFocus(panel.querySelectorAll('[data-garage-focus]'), focusKey);
  }

  panel.addEventListener('keydown', event => {
    const focusable = panel.querySelectorAll(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    handleGarageKeydown(event, focusable, closeGarage);
  });

  openButton.addEventListener('click', () => {
    Input.clear();
    render();
    UI.hideSettings();
    UI.hideOverlay();
    panel.hidden = false;
    const first = panel.querySelector(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    (first ?? panel).focus();
  });
  closeButton.addEventListener('click', closeGarage);
}
