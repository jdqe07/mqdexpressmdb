// --- AUTH & WORKSPACE ELEMENTS ---
const authScreen = document.querySelector('#auth-screen');
const appShell = document.querySelector('#app-shell');
const tabLogin = document.querySelector('#tab-login');
const tabRegister = document.querySelector('#tab-register');
const loginForm = document.querySelector('#login-form');
const registerForm = document.querySelector('#register-form');
const authMessage = document.querySelector('#auth-message');
const authCardTitle = document.querySelector('#auth-card-title');
const authCardSubtitle = document.querySelector('#auth-card-subtitle');
const authSwitchNote = document.querySelector('#auth-switch-note');
const registerRoleInput = document.querySelector('#register-role');
const registerSubmit = document.querySelector('#register-submit');
const teacherExtraField = document.querySelector('#teacher-extra-field');
const studentExtraField = document.querySelector('#student-extra-field');
const povPreview = document.querySelector('#pov-preview');
const povPreviewPill = document.querySelector('#pov-preview-pill');
const povPreviewTitle = document.querySelector('#pov-preview-title');
const povPreviewDesc = document.querySelector('#pov-preview-desc');

// --- STUDENT CRUD ELEMENTS ---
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

const AUTH_API = '/api/auth';
const API_BASE = '/api/students';
const TOKEN_KEY = 'mdq_auth_token';
const PAGE_LIMIT = 10;

let authToken = localStorage.getItem(TOKEN_KEY) || '';
let currentUser = null;
let authMode = 'login';
let selectedRole = 'teacher';

let students = [];
let totalStudents = 0;
let currentPage = 1;
let totalPages = 1;
let editingId = null;
let deletingId = null;
let busy = false;
let loadSequence = 0;
let filterTimer = null;

function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] || '')
    .join('')
    .toUpperCase() || 'U';
}

function showAuthMessage(text, error = false) {
  authMessage.textContent = text;
  authMessage.classList.toggle('error', error);
  authMessage.hidden = false;
}

function clearAuthMessage() {
  authMessage.hidden = true;
}

function notify(text, error = false) {
  message.textContent = text;
  message.classList.toggle('error', error);
  message.hidden = false;
}

async function request(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const response = await fetch(url, { ...options, headers });
  if (response.status === 204) return null;
  const payload = await response.json();
  if (response.status === 401 && url.startsWith(API_BASE)) {
    signOut('Your session expired. Please sign in again.');
    throw new Error(payload.message || 'Authentication required.');
  }
  if (!response.ok) {
    throw new Error(payload.error || payload.message || 'The request could not be completed.');
  }
  return payload;
}

// --- AUTH SCREEN INTERACTIONS ---
function updatePovPreview(role) {
  selectedRole = role;
  registerRoleInput.value = role;
  povPreview.dataset.pov = role;
  povPreviewPill.className = `pov-pill ${role}`;
  if (role === 'teacher') {
    povPreviewPill.textContent = 'Teacher POV';
    povPreviewTitle.textContent = 'Faculty Management Console';
    povPreviewDesc.textContent =
      'Create, view, update, and remove student records, filter by Student ID, and navigate paginated rosters.';
    registerSubmit.textContent = 'Create Teacher Account';
    document.querySelector('#register-name').placeholder = 'e.g. Prof. Maria Santos';
    teacherExtraField.hidden = false;
    studentExtraField.hidden = true;
  } else {
    povPreviewPill.textContent = 'Student POV';
    povPreviewTitle.textContent = 'Student Collaborative Directory';
    povPreviewDesc.textContent =
      'Access the student portal to add, view, edit, and delete student records with instant Student ID filtering.';
    registerSubmit.textContent = 'Create Student Account';
    document.querySelector('#register-name').placeholder = 'e.g. Juan Dela Cruz';
    teacherExtraField.hidden = true;
    studentExtraField.hidden = false;
  }

  document.querySelectorAll('.role-option').forEach((btn) => {
    const active = btn.dataset.role === role;
    btn.classList.toggle('selected', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

function setAuthMode(mode) {
  authMode = mode;
  clearAuthMessage();
  const isLogin = mode === 'login';
  tabLogin.classList.toggle('active', isLogin);
  tabRegister.classList.toggle('active', !isLogin);
  tabLogin.setAttribute('aria-selected', String(isLogin));
  tabRegister.setAttribute('aria-selected', String(!isLogin));
  loginForm.hidden = !isLogin;
  registerForm.hidden = isLogin;

  if (isLogin) {
    authCardTitle.textContent = 'Welcome back';
    authCardSubtitle.textContent = 'Enter your Teacher or Student credentials to open the student directory.';
    authSwitchNote.innerHTML =
      'Need an account? <button type="button" id="switch-to-register">Register as Teacher or Student</button>';
    document.querySelector('#switch-to-register').addEventListener('click', () => setAuthMode('register'));
  } else {
    authCardTitle.textContent = 'Create your account';
    authCardSubtitle.textContent = 'Choose Teacher or Student POV — both have full Student CRUD access.';
    authSwitchNote.innerHTML =
      'Already registered? <button type="button" id="switch-to-login">Sign in instead</button>';
    document.querySelector('#switch-to-login').addEventListener('click', () => setAuthMode('login'));
    updatePovPreview(selectedRole);
  }
}

tabLogin.addEventListener('click', () => setAuthMode('login'));
tabRegister.addEventListener('click', () => setAuthMode('register'));
document.querySelector('#switch-to-register').addEventListener('click', () => setAuthMode('register'));

document.querySelectorAll('.role-option').forEach((btn) => {
  btn.addEventListener('click', () => updatePovPreview(btn.dataset.role));
});

document.querySelectorAll('.toggle-password').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.toggleTarget);
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.textContent = showing ? 'Show' : 'Hide';
  });
});

function applyUserPov(user) {
  currentUser = user;
  const isTeacher = user.role === 'teacher';
  document.body.classList.toggle('role-teacher', isTeacher);
  document.body.classList.toggle('role-student', !isTeacher);

  document.querySelector('#account-avatar').textContent = initials(user.fullName);
  document.querySelector('#account-name').textContent = user.fullName;
  document.querySelector('#account-email').textContent = user.email;

  const rolePill = document.querySelector('#account-role-pill');
  rolePill.className = `pov-pill ${user.role}`;
  rolePill.textContent = isTeacher ? 'Teacher POV' : 'Student POV';

  document.querySelector('#sidebar-subtitle').textContent = isTeacher
    ? 'FACULTY MANAGEMENT PORTAL'
    : 'STUDENT PEER PORTAL';
  document.querySelector('#workspace-breadcrumb').innerHTML = isTeacher
    ? 'MDQ Faculty Console <span>/</span> Student directory'
    : 'MDQ Student Portal <span>/</span> Student directory';
  document.querySelector('#workspace-role-mark').textContent = isTeacher
    ? `Teacher · ${user.department || 'Faculty'}`
    : `Student${user.studentId ? ` · ${user.studentId}` : ''}`;

  document.querySelector('#pov-banner-badge').textContent = isTeacher ? 'Teacher POV' : 'Student POV';
  document.querySelector('#pov-banner-text').innerHTML = isTeacher
    ? `<strong>Faculty Console (${user.fullName}):</strong> Manage enrolled students with full Create, Read, Update, and Delete permissions.`
    : `<strong>Student Portal (${user.fullName}):</strong> Collaborative student directory with full Create, Read, Update, and Delete permissions.`;

  document.querySelector('#page-kicker').textContent = isTeacher
    ? 'FACULTY WORKSPACE · TEACHER POV'
    : 'STUDENT WORKSPACE · STUDENT POV';
  document.querySelector('#page-title').innerHTML = isTeacher
    ? 'Student roster<span class="title-dot">.</span>'
    : 'Student directory<span class="title-dot">.</span>';
  document.querySelector('#page-subtitle').textContent = isTeacher
    ? 'Add, update, filter, and maintain student records across your classes.'
    : 'Add, update, filter, and manage student records from the student perspective.';
  document.querySelector('#directory-subtitle').textContent = isTeacher
    ? 'All enrolled students, sortable and filterable by Student ID.'
    : 'Browse and manage student records together in real time.';

  authScreen.hidden = true;
  appShell.hidden = false;
}

function signOut(notice = '') {
  authToken = '';
  currentUser = null;
  localStorage.removeItem(TOKEN_KEY);
  document.body.classList.remove('role-teacher', 'role-student');
  students = [];
  totalStudents = 0;
  resetForm();
  message.hidden = true;
  appShell.hidden = true;
  authScreen.hidden = false;
  setAuthMode('login');
  if (notice) showAuthMessage(notice, false);
}

document.querySelector('#logout-button').addEventListener('click', () => {
  signOut('You have signed out.');
});
document.querySelector('#mobile-logout-button').addEventListener('click', () => {
  signOut('You have signed out.');
});

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!loginForm.reportValidity()) return;
  clearAuthMessage();
  const submitBtn = document.querySelector('#login-submit');
  submitBtn.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(loginForm));
    const result = await request(`${AUTH_API}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    authToken = result.token;
    localStorage.setItem(TOKEN_KEY, authToken);
    loginForm.reset();
    applyUserPov(result.user);
    await loadStudents(1);
    notify(`Signed in as ${result.user.fullName} (${result.user.role === 'teacher' ? 'Teacher POV' : 'Student POV'}).`);
  } catch (error) {
    showAuthMessage(error.message, true);
  } finally {
    submitBtn.disabled = false;
  }
});

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!registerForm.reportValidity()) return;
  clearAuthMessage();
  registerSubmit.disabled = true;
  try {
    const data = Object.fromEntries(new FormData(registerForm));
    const result = await request(`${AUTH_API}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    authToken = result.token;
    localStorage.setItem(TOKEN_KEY, authToken);
    registerForm.reset();
    applyUserPov(result.user);
    await loadStudents(1);
    notify(`Welcome, ${result.user.fullName}! Your ${result.user.role} account is ready.`);
  } catch (error) {
    showAuthMessage(error.message, true);
  } finally {
    registerSubmit.disabled = false;
  }
});

// --- STUDENT CRUD UI ---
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
          : 'Add your first student using the form. Their details will appear here.'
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
    const avatar = cell('span', initials(student.name));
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
  if (!authToken) return;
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

// --- BOOTSTRAP SESSION ---
async function initApp() {
  if (!authToken) {
    authScreen.hidden = false;
    appShell.hidden = true;
    return;
  }
  try {
    const result = await request(`${AUTH_API}/me`);
    applyUserPov(result.user);
    await loadStudents(1);
  } catch {
    signOut();
  }
}

initApp();
