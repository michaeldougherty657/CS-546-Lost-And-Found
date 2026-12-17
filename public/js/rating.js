(function () {
  const panel = document.getElementById('rating');
  const form = document.getElementById('rating-form');
  if (!panel || !form) return;

  const errorList = document.getElementById('rating-errors');
  const submit = document.getElementById('rating-submit');

  function showErrors(errors) {
    errorList.innerHTML = '';
    errors.forEach((msg) => {
      const li = document.createElement('li');
      li.textContent = msg;
      errorList.appendChild(li);
    });
    errorList.hidden = errors.length === 0;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const chosen = form.querySelector('input[name="score"]:checked');
    const comment = form.elements.comment.value.trim();
    const errors = [];
    if (!chosen) errors.push('Please choose a rating from 1 to 5.');
    if (comment.length > 200) errors.push('Comment must be at most 200 characters.');
    if (errors.length) return showErrors(errors);
    showErrors([]);

    submit.disabled = true;
    try {
      const response = await fetch(`/items/${panel.dataset.itemId}/rating`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: Number(chosen.value), comment })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        showErrors((data.errors && data.errors.length) ? data.errors : ['Could not save your rating.']);
        submit.disabled = false;
        return;
      }
      window.location.hash = 'rating';
      window.location.reload();
    } catch (e) {
      showErrors(['Could not reach the server. Please try again.']);
      submit.disabled = false;
    }
  });
})();
