const form = document.querySelector('#student-form');
const list = document.querySelector('#student-list');
const message = document.querySelector('#message');
const saveButton = document.querySelector('#save-button');
const cancelButton = document.querySelector('#cancel-edit');
const search = document.querySelector('#search');
const filterStudentId = document.querySelector('#filter-student-id');
const prevPageButton = document.querySelector('#prev-page');
const nextPageButton = document.querySelector('#next-page');
const pageInfo = document.querySelector('#page-info');
const dialog = document.querySelector('#delete-dialog');

const API_BASE = '/api/students';
const PAGE_LIMIT = 10;

let students = [];
let totalStudents = 0;
let currentPage = 1;
let totalPages = 1;
let editingId = null;
let deletingId = null;
let busy = false;
let loadSequence = 0;
let filterTimer = null;

function notify(text, error = false) {
  message.textContent = text;
  message.classList.toggle('error', error);
  message.hidden = false;
}

async function request(url, options) {
  const response = await fetch(url, options);
  if (response.status === 204) return null;
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || payload.message || 'The request could not be completed.');
  }
  return payload;
}

function cell(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `/icons.svg#${name}`);
  svg.append(use);
  return svg;
}

function saveLabel(editing = false) {
  saveButton.replaceChildren(
    icon(editing ? 'save' : 'add'),
    document.createTextNode(editing ? 'Save changes' : 'Add student')
  );
}

function render() {
  const hasFilter = Boolean(search.value.trim() || filterStudentId.value.trim());
  list.replaceChildren();
  document.querySelector('#student-count').textContent = totalStudents;
  document.querySelector('#result-count').textContent =
    `Showing ${students.length} of ${totalStudents} students`;
  pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;
  prevPageButton.disabled = busy || currentPage <= 1;
  nextPageButton.disabled = busy || currentPage >= totalPages;

  if (!students.length) {
    const row = document.createElement('tr');
    const empty = document.createElement('td');
    const illustration = icon(hasFilter ? 'search' : 'folder');
    illustration.classList.add('empty-icon');
    empty.append(
      illustration,
      cell('strong', hasFilter ? 'No matching students' : 'Your directory starts here'),
      cell(
        'p',
        hasFilter
          ? 'Try a different name, student ID, or course.'
          : 'Add your first student using the form above. Their details will appear here.'
      )
    );
    if (!hasFilter) {
      const link = cell('a', 'Register your first student');
      link.href = '#form-title';
      link.className = 'empty-link';
      empty.append(link);
    }
    empty.colSpan = 4;
    empty.className = 'empty';
    row.append(empty);
    list.append(row);
    return;
  }

  for (const student of students) {
    const row = document.createElement('tr');
    const identity = document.createElement('td');
    const profile = document.createElement('div');
    profile.className = 'student-profile';
    const avatar = cell(
      'span',
      student.name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()
    );
    avatar.className = `student-avatar tone-${student.name.length % 4}`;
    avatar.setAttribute('aria-hidden', 'true');
    const details = document.createElement('div');
    details.append(cell('strong', student.name), cell('small', student.studentId));
    profile.append(avatar, details);
    identity.append(profile);

    const course = document.createElement('td');
    course.append(cell('strong', student.course), cell('small', `Year ${student.yearLevel}`));

    const contact = document.createElement('td');
    contact.append(cell('strong', student.email), cell('small', student.contact || 'No contact number'));

    const actions = document.createElement('td');
    const buttons = document.createElement('div');
    buttons.className = 'row-actions';
    for (const action of ['Edit', 'Delete']) {
      const button = cell('button', action);
      button.prepend(icon(action.toLowerCase()));
      button.type = 'button';
      button.className = action === 'Edit' ? 'secondary' : 'delete-button';
      button.dataset.id = student._id;
      button.dataset.action = action.toLowerCase();
      button.setAttribute('aria-label', `${action} ${student.name}`);
      button.disabled = busy;
      buttons.append(button);
    }
    actions.append(buttons);
    row.append(identity, course, contact, actions);
    list.append(row);
  }
}

async function loadStudents(page = currentPage) {
  const sequence = ++loadSequence;
  const params = new URLSearchParams({
    page: String(page),
    limit: String(PAGE_LIMIT)
  });

  if (search.value.trim()) {
    params.set('search', search.value.trim());
  }
  if (filterStudentId.value.trim()) {
    params.set('studentId', filterStudentId.value.trim());
  }

  const result = await request(`${API_BASE}?${params.toString()}`);
  if (sequence !== loadSequence) return;

  students = result.data;
  totalStudents = result.total;
  currentPage = result.page;
  totalPages = result.totalPages;
  render();
}

function resetForm() {
  editingId = null;
  form.reset();
  document.querySelector('#form-title').textContent = 'Add a student';
  document.querySelector('#form-description').textContent = 'Start with the details below.';
  saveLabel();
  cancelButton.hidden = true;
}

function setBusy(value) {
  busy = value;
  form.querySelectorAll('input, button').forEach((element) => {
    element.disabled = value;
  });
  document.querySelector('#refresh').disabled = value;
  render();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || !form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form));
  const isEditing = Boolean(editingId);
  setBusy(true);
  try {
    await request(editingId ? `${API_BASE}/${editingId}` : API_BASE, {
      method: editingId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    resetForm();
    await loadStudents(isEditing ? currentPage : 1);
    notify(isEditing ? 'Student details updated.' : 'Student added to your directory.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

list.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button || busy) return;
  const id = button.dataset.id;
  if (button.dataset.action === 'delete') {
    deletingId = id;
    const student = students.find((item) => item._id === id);
    document.querySelector('#delete-description').textContent =
      `${student.name} (${student.studentId}) will be removed from your directory.`;
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return;
  }

  setBusy(true);
  try {
    const result = await request(`${API_BASE}/${id}`);
    const student = result.data;
    editingId = id;
    for (const field of ['studentId', 'name', 'course', 'yearLevel', 'email', 'contact']) {
      form.elements[field].value = student[field];
    }
    document.querySelector('#form-title').textContent = 'Edit student';
    document.querySelector('#form-description').textContent = 'Update the details and save your changes.';
    saveLabel(true);
    cancelButton.hidden = false;
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
  if (editingId) form.elements.studentId.focus();
});

dialog.addEventListener('close', async () => {
  const id = deletingId;
  deletingId = null;
  if (dialog.returnValue !== 'delete' || !id) return;
  setBusy(true);
  try {
    await request(`${API_BASE}/${id}`, { method: 'DELETE' });
    if (editingId === id) resetForm();
    const targetPage = students.length === 1 && currentPage > 1 ? currentPage - 1 : currentPage;
    await loadStudents(targetPage);
    notify('Student removed from your directory.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

function scheduleFilterReload() {
  clearTimeout(filterTimer);
  filterTimer = setTimeout(() => {
    loadStudents(1).catch((error) => notify(error.message, true));
  }, 200);
}

cancelButton.addEventListener('click', resetForm);
search.addEventListener('input', scheduleFilterReload);
filterStudentId.addEventListener('input', scheduleFilterReload);

prevPageButton.addEventListener('click', async () => {
  if (busy || currentPage <= 1) return;
  setBusy(true);
  try {
    await loadStudents(currentPage - 1);
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

nextPageButton.addEventListener('click', async () => {
  if (busy || currentPage >= totalPages) return;
  setBusy(true);
  try {
    await loadStudents(currentPage + 1);
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

document.querySelector('#refresh').addEventListener('click', async () => {
  if (busy) return;
  setBusy(true);
  try {
    await loadStudents(currentPage);
    notify('Directory refreshed.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

loadStudents(1).catch((error) => {
  list.firstElementChild.firstElementChild.textContent =
    'Could not load student records. Use Refresh to try again.';
  document.querySelector('#result-count').textContent = 'Directory unavailable';
  notify(error.message, true);
});
