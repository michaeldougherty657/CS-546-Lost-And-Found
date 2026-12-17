(function () {
  const form = document.getElementById('group-form');
  if (!form) return;
  const errorList = document.getElementById('group-errors');

  form.addEventListener('submit', (event) => {
    const errors = [];
    const name = form.elements.name.value.trim().replace(/\s+/g, ' ');
    const description = form.elements.description.value.trim();

    if (!name) errors.push('Group name is required.');
    else if (name.length < 3 || name.length > 40) errors.push('Group name must be between 3 and 40 characters.');
    else if (!/^[A-Za-z0-9 '&.,-]+$/.test(name)) errors.push("Group name can only use letters, numbers, spaces and ' & . , -");
    if (!description) errors.push('Description is required.');
    else if (description.length > 300) errors.push('Description must be at most 300 characters.');

    if (errors.length) {
      event.preventDefault();
      errorList.innerHTML = '';
      errors.forEach((msg) => {
        const li = document.createElement('li');
        li.textContent = msg;
        errorList.appendChild(li);
      });
      errorList.hidden = false;
    }
  });
})();
