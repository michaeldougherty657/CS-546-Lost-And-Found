(function () {
  const errorList = document.getElementById('reward-errors');
  const message = document.getElementById('reward-message');
  const balance = document.getElementById('points-balance');
  if (!errorList) return;

  function showError(text) {
    errorList.innerHTML = '';
    const li = document.createElement('li');
    li.textContent = text;
    errorList.appendChild(li);
    errorList.hidden = false;
    message.hidden = true;
  }

  document.querySelectorAll('.redeem-button').forEach((button) => {
    button.addEventListener('click', async () => {
      const rewardId = button.dataset.rewardId;
      const cost = Number(button.dataset.cost);
      const body = { rewardId };

      if (Number(balance.textContent) < cost) {
        showError('You do not have enough points for this reward.');
        return;
      }

      if (rewardId === 'feature-post') {
        const select = document.getElementById('feature-item');
        if (!select || !select.value) {
          showError('Please choose a post to feature.');
          return;
        }
        body.itemId = select.value;
      }

      if (!window.confirm(`Spend ${cost} points on "${button.dataset.rewardName}"?`)) return;

      button.disabled = true;
      try {
        const response = await fetch('/rewards/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          showError((data.errors && data.errors[0]) || 'Could not redeem this reward.');
          button.disabled = false;
          return;
        }
        window.location.reload();
      } catch (e) {
        showError('Could not reach the server. Please try again.');
        button.disabled = false;
      }
    });
  });
})();
