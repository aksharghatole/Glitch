import { CARS, PARTS, purchaseCar, equipCar, purchasePart, equipPart } from './garage.js';

export function initGarage({ Save, UI, Input, saveProgress }) {
  const panel = document.getElementById('garage-panel');
  const cash = document.getElementById('garage-cash');
  const cars = document.getElementById('garage-cars');
  const parts = document.getElementById('garage-parts');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  panel.insertBefore(status, document.getElementById('btn-close-garage'));

  function render(message = '') {
    cash.textContent = 'Cash: $' + Math.floor(Save.data.cash || 0);
    status.textContent = message;
    cars.replaceChildren();
    for (const [id, profile] of Object.entries(CARS)) {
      const card = document.createElement('article');
      card.className = 'garage-card';
      const title = document.createElement('h4');
      title.textContent = profile.name + ' · $' + profile.price.toLocaleString('en-US');
      const stats = document.createElement('p');
      stats.textContent = 'Acceleration ' + profile.stats.accel + ' · Top speed ' + profile.stats.maxSpeed + ' · Momentum ' + profile.stats.momentum + ' · Nitro recovery ' + profile.stats.nitroRegenRate;
      const owned = Save.data.ownedCars.includes(id);
      const equipped = Save.data.equippedCar === id;
      const button = document.createElement('button');
      button.textContent = equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'BUY & EQUIP · $' + profile.price.toLocaleString('en-US');
      const shortfall = Math.max(0, profile.price - Save.data.cash);
      if (!owned && shortfall > 0) { button.disabled = true; button.textContent = 'NEED ('click', () => {
        const result = owned ? equipCar(Save.data, id) : purchaseCar(Save.data, id);
        if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that vehicle.' : 'That vehicle is unavailable.'; return; }
        if (!owned) equipCar(Save.data, id);
        saveProgress();
        render(profile.name + (owned ? ' equipped.' : ' purchased and equipped.'));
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
        const detail = document.createElement('p');
        detail.textContent = 'One-time upgrade · $' + part.price.toLocaleString('en-US') + ' · modifier +' + Math.round(part.modifier * 100) + '%';
        const owned = Save.data.ownedParts[category]?.includes(id) ?? false;
        const equipped = Save.data.equippedParts[category] === id;
        const button = document.createElement('button');
        button.textContent = equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'BUY & EQUIP · $' + part.price.toLocaleString('en-US');
        const shortfall = Math.max(0, part.price - Save.data.cash);
        if (!owned && shortfall > 0) { button.disabled = true; button.textContent = 'NEED ('click', () => {
          const result = owned ? equipPart(Save.data, category, id) : purchasePart(Save.data, category, id);
          if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that upgrade.' : 'That upgrade is unavailable.'; return; }
          if (!owned) equipPart(Save.data, category, id);
          saveProgress();
          render(part.name + (owned ? ' equipped.' : ' purchased and equipped.'));
        });
        card.append(title, detail, button);
        parts.append(card);
      }
    }
  }

  document.getElementById('btn-garage').addEventListener('click', () => {
    Input.clear();
    render();
    UI.hideSettings();
    UI.hideOverlay();
    panel.hidden = false;
  });
  document.getElementById('btn-close-garage').addEventListener('click', () => {
    panel.hidden = true;
    status.textContent = '';
    UI.showOverlay();
  });
}
 + shortfall.toLocaleString('en-US') + ' MORE'; }
      else button.disabled = equipped;
      button.addEventListener('click', () => {
        const result = owned ? equipCar(Save.data, id) : purchaseCar(Save.data, id);
        if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that vehicle.' : 'That vehicle is unavailable.'; return; }
        if (!owned) equipCar(Save.data, id);
        saveProgress();
        render(profile.name + (owned ? ' equipped.' : ' purchased and equipped.'));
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
        const detail = document.createElement('p');
        detail.textContent = 'One-time upgrade · $' + part.price.toLocaleString('en-US') + ' · modifier +' + Math.round(part.modifier * 100) + '%';
        const owned = Save.data.ownedParts[category]?.includes(id) ?? false;
        const equipped = Save.data.equippedParts[category] === id;
        const button = document.createElement('button');
        button.textContent = equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'BUY & EQUIP · $' + part.price.toLocaleString('en-US');
        button.disabled = equipped;
        button.addEventListener('click', () => {
          const result = owned ? equipPart(Save.data, category, id) : purchasePart(Save.data, category, id);
          if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that upgrade.' : 'That upgrade is unavailable.'; return; }
          if (!owned) equipPart(Save.data, category, id);
          saveProgress();
          render(part.name + (owned ? ' equipped.' : ' purchased and equipped.'));
        });
        card.append(title, detail, button);
        parts.append(card);
      }
    }
  }

  document.getElementById('btn-garage').addEventListener('click', () => {
    Input.clear();
    render();
    UI.hideSettings();
    UI.hideOverlay();
    panel.hidden = false;
  });
  document.getElementById('btn-close-garage').addEventListener('click', () => {
    panel.hidden = true;
    status.textContent = '';
    UI.showOverlay();
  });
}
 + shortfall.toLocaleString('en-US') + ' MORE'; }
        else button.disabled = equipped;
        button.addEventListener('click', () => {
          const result = owned ? equipPart(Save.data, category, id) : purchasePart(Save.data, category, id);
          if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that upgrade.' : 'That upgrade is unavailable.'; return; }
          if (!owned) equipPart(Save.data, category, id);
          saveProgress();
          render(part.name + (owned ? ' equipped.' : ' purchased and equipped.'));
        });
        card.append(title, detail, button);
        parts.append(card);
      }
    }
  }

  document.getElementById('btn-garage').addEventListener('click', () => {
    Input.clear();
    render();
    UI.hideSettings();
    UI.hideOverlay();
    panel.hidden = false;
  });
  document.getElementById('btn-close-garage').addEventListener('click', () => {
    panel.hidden = true;
    status.textContent = '';
    UI.showOverlay();
  });
}
 + shortfall.toLocaleString('en-US') + ' MORE'; }
      else button.disabled = equipped;
      button.addEventListener('click', () => {
        const result = owned ? equipCar(Save.data, id) : purchaseCar(Save.data, id);
        if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that vehicle.' : 'That vehicle is unavailable.'; return; }
        if (!owned) equipCar(Save.data, id);
        saveProgress();
        render(profile.name + (owned ? ' equipped.' : ' purchased and equipped.'));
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
        const detail = document.createElement('p');
        detail.textContent = 'One-time upgrade · $' + part.price.toLocaleString('en-US') + ' · modifier +' + Math.round(part.modifier * 100) + '%';
        const owned = Save.data.ownedParts[category]?.includes(id) ?? false;
        const equipped = Save.data.equippedParts[category] === id;
        const button = document.createElement('button');
        button.textContent = equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'BUY & EQUIP · $' + part.price.toLocaleString('en-US');
        button.disabled = equipped;
        button.addEventListener('click', () => {
          const result = owned ? equipPart(Save.data, category, id) : purchasePart(Save.data, category, id);
          if (!result.ok) { status.textContent = result.reason === 'insufficient-cash' ? 'Not enough cash for that upgrade.' : 'That upgrade is unavailable.'; return; }
          if (!owned) equipPart(Save.data, category, id);
          saveProgress();
          render(part.name + (owned ? ' equipped.' : ' purchased and equipped.'));
        });
        card.append(title, detail, button);
        parts.append(card);
      }
    }
  }

  document.getElementById('btn-garage').addEventListener('click', () => {
    Input.clear();
    render();
    UI.hideSettings();
    UI.hideOverlay();
    panel.hidden = false;
  });
  document.getElementById('btn-close-garage').addEventListener('click', () => {
    panel.hidden = true;
    status.textContent = '';
    UI.showOverlay();
  });
}
