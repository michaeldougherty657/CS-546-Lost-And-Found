import { createItemMap } from './item_map.js';

const deleteForm = document.getElementById('delete-group-form');
if (deleteForm) {
  deleteForm.addEventListener('submit', (event) => {
    if (!window.confirm('Delete this group for everyone? This cannot be undone.')) {
      event.preventDefault();
    }
  });
}

const dataEl = document.getElementById('group-items');
if (dataEl && document.getElementById('group-map')) {
  let mapItems = [];
  try {
    mapItems = JSON.parse(dataEl.textContent);
  } catch (e) {
    mapItems = [];
  }
  createItemMap('group-map').render(mapItems);
}
