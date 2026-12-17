(function () {
  const errorList = document.getElementById('error-list');

  function showError(message) {
    errorList.innerHTML = '';
    const li = document.createElement('li');
    li.textContent = message;
    errorList.appendChild(li);
    errorList.hidden = false;
    errorList.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function postJson(url, body, method = 'POST') {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    let data = {};
    try {
      data = await response.json();
    } catch (e) {
      data = {};
    }
    if (!response.ok) {
      throw new Error((data.errors && data.errors[0]) || 'Something went wrong. Please try again.');
    }
    return data;
  }

  const mapDiv = document.getElementById('map');
  try {
    const lat = parseFloat(mapDiv.dataset.lat);
    const lng = parseFloat(mapDiv.dataset.lng);
    if (typeof L !== 'undefined' && Number.isFinite(lat) && Number.isFinite(lng)) {
      const map = L.map('map', { scrollWheelZoom: false }).setView([lat, lng], 16);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(map);
      if (mapDiv.dataset.approximate === 'true') {
        // Area-only location: show the general area instead of a precise pin.
        L.circle([lat, lng], { radius: 400, color: '#2b59c3', dashArray: '6 6', fillOpacity: 0.12 }).addTo(map);
        map.setZoom(15);
      } else {
        L.marker([lat, lng]).addTo(map);
      }
    } else {
      mapDiv.hidden = true;
    }
  } catch (e) {
    console.error('Map failed to load:', e);
    mapDiv.hidden = true;
  }

  document.querySelectorAll('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  });

  const deleteButton = document.getElementById('delete-button');
  if (deleteButton) {
    const dialog = document.getElementById('delete-dialog');
    const cancelButton = document.getElementById('cancel-delete');
    const confirmButton = document.getElementById('confirm-delete');

    deleteButton.addEventListener('click', () => {
      errorList.hidden = true;
      dialog.showModal();
    });
    cancelButton.addEventListener('click', () => dialog.close());

    confirmButton.addEventListener('click', async () => {
      confirmButton.disabled = true;
      cancelButton.disabled = true;
      confirmButton.textContent = 'Deleting...';
      try {
        const data = await postJson(`/items/${deleteButton.dataset.id}`, null, 'DELETE');
        window.location.href = data.redirect;
        return;
      } catch (e) {
        dialog.close();
        showError(e.message);
      }
      confirmButton.disabled = false;
      cancelButton.disabled = false;
      confirmButton.textContent = 'Yes, delete';
    });
  }

  const panel = document.getElementById('claims');
  const itemId = panel ? panel.dataset.itemId : '';

  const openClaim = document.getElementById('open-claim');
  if (openClaim) {
    const dialog = document.getElementById('claim-dialog');
    const form = document.getElementById('claim-form');
    const textarea = document.getElementById('claimText');
    const count = document.getElementById('claim-count');
    const claimErrors = document.getElementById('claim-errors');
    const submit = document.getElementById('submit-claim');
    const min = parseInt(textarea.dataset.min, 10) || 10;
    const max = parseInt(textarea.getAttribute('maxlength'), 10) || 500;

    function claimError(message) {
      claimErrors.innerHTML = '';
      if (message) {
        const li = document.createElement('li');
        li.textContent = message;
        claimErrors.appendChild(li);
      }
      claimErrors.hidden = !message;
    }

    textarea.addEventListener('input', () => {
      count.textContent = textarea.value.length;
    });
    openClaim.addEventListener('click', () => {
      claimError('');
      dialog.showModal();
      textarea.focus();
    });
    document.getElementById('cancel-claim').addEventListener('click', () => dialog.close());

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const text = textarea.value.trim();
      if (text.length < min) return claimError(`Please describe your proof in at least ${min} characters.`);
      if (text.length > max) return claimError(`Your proof must be at most ${max} characters.`);

      submit.disabled = true;
      submit.textContent = 'Submitting...';
      try {
        await postJson(`/items/${itemId}/claims`, { claimText: text });
        window.location.reload();
        return;
      } catch (e) {
        claimError(e.message);
      }
      submit.disabled = false;
      submit.textContent = 'Submit Claim';
    });
  }

  const actionDialog = document.getElementById('action-dialog');
  const actionTitle = document.getElementById('action-title');
  const actionText = document.getElementById('action-text');
  const actionConfirm = document.getElementById('action-confirm');
  const actionCancel = document.getElementById('action-cancel');
  let pending = null;

  const ACTIONS = {
    accept: (btn) => ({
      title: `Approve ${btn.dataset.name}'s claim?`,
      text: 'The post will change to "Claim Pending" and any other claims will be put on hold while you arrange the handoff.',
      button: 'Approve',
      danger: false,
      url: `/items/${itemId}/claims/${btn.dataset.claimId}/accept`
    }),
    reject: (btn) => ({
      title: `Reject ${btn.dataset.name}'s claim?`,
      text: 'They will not be able to claim this item again.',
      button: 'Reject',
      danger: true,
      url: `/items/${itemId}/claims/${btn.dataset.claimId}/reject`
    }),
    return: (btn) => ({
      title: 'Confirm the item was returned?',
      text: `Only do this after you have handed the item to ${btn.dataset.name} in person. The post will be marked "Returned" and closed to new claims.`,
      button: 'Yes, it was returned',
      danger: false,
      url: `/items/${itemId}/return`
    }),
    withdraw: () => ({
      title: 'Withdraw your claim?',
      text: 'The finder will no longer see your claim as active. You can submit a new claim later if you change your mind.',
      button: 'Withdraw',
      danger: true,
      url: `/items/${itemId}/claims/withdraw`
    })
  };

  document.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const config = ACTIONS[btn.dataset.action](btn);
      pending = config;
      actionTitle.textContent = config.title;
      actionText.textContent = config.text;
      actionConfirm.textContent = config.button;
      actionConfirm.classList.toggle('danger', config.danger);
      errorList.hidden = true;
      actionDialog.showModal();
    });
  });

  actionCancel.addEventListener('click', () => actionDialog.close());

  actionConfirm.addEventListener('click', async () => {
    if (!pending) return;
    const originalText = actionConfirm.textContent;
    actionConfirm.disabled = true;
    actionCancel.disabled = true;
    actionConfirm.textContent = 'Working...';
    try {
      await postJson(pending.url);
      window.location.reload();
      return;
    } catch (e) {
      actionDialog.close();
      showError(e.message);
    }
    actionConfirm.disabled = false;
    actionCancel.disabled = false;
    actionConfirm.textContent = originalText;
  });
})();