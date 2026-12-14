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

// --- NAVIGATION & SWITCHER ELEMENTS ---
const navStudents = document.querySelector('#nav-students');
const navTeachers = document.querySelector('#nav-teachers');
const entitySwitcher = document.querySelector('#entity-switcher');
const switchStudentsBtn = document.querySelector('#switch-students');
const switchTeachersBtn = document.querySelector('#switch-teachers');
const studentsWorkspace = document.querySelector('#students-workspace');
const teachersWorkspace = document.querySelector('#teachers-workspace');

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

// --- TEACHER CRUD ELEMENTS ---
const teacherForm = document.querySelector('#teacher-form');
const teacherList = document.querySelector('#teacher-list');
const teacherSaveButton = document.querySelector('#teacher-save-button');
const teacherCancelButton = document.querySelector('#teacher-cancel-edit');
const teacherSearch = document.querySelector('#teacher-search');
const teacherFilterDept = document.querySelector('#teacher-filter-dept');
const teacherPrevPageButton = document.querySelector('#teacher-prev-page');
const teacherNextPageButton = document.querySelector('#teacher-next-page');
const teacherPageInfo = document.querySelector('#teacher-page-info');

// --- SHARED DIALOGS ---
const viewDialog = document.querySelector('#view-dialog');
const viewAvatar = document.querySelector('#view-avatar');
const viewTitle = document.querySelector('#view-title');
const viewSubtitle = document.querySelector('#view-subtitle');
const viewBadge = document.querySelector('#view-badge');
const viewBody = document.querySelector('#view-body');
const viewCloseButton = document.querySelector('#view-close');
const viewEditButton = document.querySelector('#view-edit');
const dialog = document.querySelector('#delete-dialog');

const AUTH_API = '/api/auth';
const STUDENT_API = '/api/students';
const TEACHER_API = '/api/teachers';
const TOKEN_KEY = 'mdq_auth_token';
const PAGE_LIMIT = 10;

let authToken = localStorage.getItem(TOKEN_KEY) || '';
let currentUser = null;
let selectedRole = 'teacher';
let activeTab = 'students';

// Student state
let students = [];
let totalStudents = 0;
let currentPage = 1;
let totalPages = 1;
let editingId = null;
let busy = false;
let loadSequence = 0;
let filterTimer = null;

// Teacher state
let teachers = [];
let totalTeachers = 0;
let teacherPage = 1;
let teacherTotalPages = 1;
let editingTeacherId = null;
let teacherBusy = false;
let teacherLoadSequence = 0;
let teacherFilterTimer = null;

// Shared modal state
let pendingDelete = null; // { type: 'student' | 'teacher', id: string }
let viewingRecord = null; // { type: 'student' | 'teacher', id: string }

function initials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0] || '')
      .join('')
      .toUpperCase() || 'U'
  );
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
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
  if (response.status === 401 && (url.startsWith(STUDENT_API) || url.startsWith(TEACHER_API))) {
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
      'Manage both Student and Teacher directories with full CRUD, View-by-ID modals, filtering, and pagination.';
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
    authCardSubtitle.textContent = 'Enter your Teacher or Student credentials to open the portal.';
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

// --- TAB SWITCHING (STUDENTS vs TEACHERS) ---
function switchTab(tab) {
  if (tab === 'teachers' && currentUser?.role !== 'teacher') {
    tab = 'students';
  }
  activeTab = tab;
  const isTeachers = tab === 'teachers';
  studentsWorkspace.hidden = isTeachers;
  teachersWorkspace.hidden = !isTeachers;

  navStudents.classList.toggle('nav-active', !isTeachers);
  navTeachers.classList.toggle('nav-active', isTeachers);
  switchStudentsBtn.classList.toggle('active', !isTeachers);
  switchTeachersBtn.classList.toggle('active', isTeachers);

  if (isTeachers) {
    document.querySelector('#page-title').innerHTML = 'Teacher directory<span class="title-dot">.</span>';
    document.querySelector('#page-subtitle').textContent =
      'Add, view, edit, and organize faculty records, departments, and subjects handled.';
    document.querySelector('#student-count').textContent = totalTeachers;
    document.querySelector('.stat-label').textContent = 'Registered Teachers';
    loadTeachers(teacherPage).catch((error) => notify(error.message, true));
  } else {
    const isTeacherRole = currentUser?.role === 'teacher';
    document.querySelector('#page-title').innerHTML = isTeacherRole
      ? 'Student roster<span class="title-dot">.</span>'
      : 'Student directory<span class="title-dot">.</span>';
    document.querySelector('#page-subtitle').textContent = isTeacherRole
      ? 'Add, view, update, filter, and maintain student records across your classes.'
      : 'Add, view, update, filter, and manage student records from the student perspective.';
    document.querySelector('#student-count').textContent = totalStudents;
    document.querySelector('.stat-label').textContent = 'Registered Students';
  }
}

navStudents.addEventListener('click', () => switchTab('students'));
navTeachers.addEventListener('click', () => switchTab('teachers'));
switchStudentsBtn.addEventListener('click', () => switchTab('students'));
switchTeachersBtn.addEventListener('click', () => switchTab('teachers'));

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

  navTeachers.hidden = !isTeacher;
  entitySwitcher.hidden = !isTeacher;

  document.querySelector('#sidebar-subtitle').textContent = isTeacher
    ? 'FACULTY MANAGEMENT PORTAL'
    : 'STUDENT PEER PORTAL';
  document.querySelector('#workspace-breadcrumb').innerHTML = isTeacher
    ? 'MDQ Faculty Console <span>/</span> Directory Management'
    : 'MDQ Student Portal <span>/</span> Student Directory';
  document.querySelector('#workspace-role-mark').textContent = isTeacher
    ? `Teacher · ${user.department || 'Faculty'}`
    : `Student${user.studentId ? ` · ${user.studentId}` : ''}`;

  document.querySelector('#pov-banner-badge').textContent = isTeacher ? 'Teacher POV' : 'Student POV';
  document.querySelector('#pov-banner-text').innerHTML = isTeacher
    ? `<strong>Faculty Console (${user.fullName}):</strong> Manage both Student and Teacher directories with full CRUD permissions.`
    : `<strong>Student Portal (${user.fullName}):</strong> Collaborative student directory with full Create, Read, Update, and Delete permissions.`;

  document.querySelector('#page-kicker').textContent = isTeacher
    ? 'FACULTY WORKSPACE · TEACHER POV'
    : 'STUDENT WORKSPACE · STUDENT POV';
  document.querySelector('#directory-subtitle').textContent = isTeacher
    ? 'All enrolled students, filterable by Student ID.'
    : 'Browse and manage student records together in real time.';

  authScreen.hidden = true;
  appShell.hidden = false;
  switchTab('students');
}

function signOut(notice = '') {
  authToken = '';
  currentUser = null;
  localStorage.removeItem(TOKEN_KEY);
  document.body.classList.remove('role-teacher', 'role-student');
  students = [];
  totalStudents = 0;
  teachers = [];
  totalTeachers = 0;
  resetForm();
  resetTeacherForm();
  message.hidden = true;
  appShell.hidden = true;
  authScreen.hidden = false;
  setAuthMode('login');
  if (notice) showAuthMessage(notice, false);
}

document.querySelector('#logout-button').addEventListener('click', () => signOut('You have signed out.'));
document.querySelector('#mobile-logout-button').addEventListener('click', () => signOut('You have signed out.'));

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
    if (result.user.role === 'teacher') {
      loadTeachers(1).catch(() => {});
    }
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
    if (result.user.role === 'teacher') {
      loadTeachers(1).catch(() => {});
    }
    notify(`Welcome, ${result.user.fullName}! Your ${result.user.role} account is ready.`);
  } catch (error) {
    showAuthMessage(error.message, true);
  } finally {
    registerSubmit.disabled = false;
  }
});

// --- DOM HELPERS ---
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

function openViewModal(type, record) {
  viewingRecord = { type, id: record._id };
  viewAvatar.textContent = initials(record.name);
  viewTitle.textContent = record.name;
  viewSubtitle.textContent = type === 'teacher' ? record.department : `${record.course} · Year ${record.yearLevel}`;
  viewBadge.textContent = type === 'teacher' ? record.subject : record.studentId;
  viewEditButton.textContent = type === 'teacher' ? 'Edit teacher' : 'Edit student';

  const items =
    type === 'teacher'
      ? [
          { label: 'Record ID', value: record._id, full: true },
          { label: 'Department', value: record.department },
          { label: 'Subject Handled', value: record.subject },
          { label: 'Email Address', value: record.email },
          { label: 'Contact Number', value: record.contact || 'No contact number' },
          { label: 'Registered On', value: formatDate(record.createdAt) },
          { label: 'Last Updated', value: formatDate(record.updatedAt) }
        ]
      : [
          { label: 'Record ID', value: record._id, full: true },
          { label: 'Student ID', value: record.studentId },
          { label: 'Course & Year', value: `${record.course} (Year ${record.yearLevel})` },
          { label: 'Email Address', value: record.email },
          { label: 'Contact Number', value: record.contact || 'No contact number' },
          { label: 'Registered On', value: formatDate(record.createdAt) },
          { label: 'Last Updated', value: formatDate(record.updatedAt) }
        ];

  viewBody.replaceChildren();
  for (const item of items) {
    const div = document.createElement('div');
    div.className = item.full ? 'view-item full' : 'view-item';
    div.append(cell('span', item.label), cell('strong', item.value));
    viewBody.append(div);
  }
  viewDialog.showModal();
}

viewCloseButton.addEventListener('click', () => viewDialog.close());
viewEditButton.addEventListener('click', () => {
  if (!viewingRecord) return;
  const { type, id } = viewingRecord;
  viewDialog.close();
  if (type === 'teacher') {
    startEditTeacher(id);
  } else {
    startEditStudent(id);
  }
});

// --- STUDENT CRUD UI ---
function saveLabel(editing = false) {
  saveButton.replaceChildren(
    icon(editing ? 'save' : 'add'),
    document.createTextNode(editing ? 'Save changes' : 'Add student')
  );
}

function renderStudents() {
  const hasFilter = Boolean(search.value.trim() || filterStudentId.value.trim());
  list.replaceChildren();
  if (activeTab === 'students') {
    document.querySelector('#student-count').textContent = totalStudents;
  }
  document.querySelector('#result-count').textContent = `Showing ${students.length} of ${totalStudents} students`;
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
    for (const action of ['View', 'Edit', 'Delete']) {
      const button = cell('button', action);
      button.type = 'button';
      button.className =
        action === 'View' ? 'view-button' : action === 'Edit' ? 'secondary' : 'delete-button';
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
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_LIMIT) });
  if (search.value.trim()) params.set('search', search.value.trim());
  if (filterStudentId.value.trim()) params.set('studentId', filterStudentId.value.trim());

  const result = await request(`${STUDENT_API}?${params.toString()}`);
  if (sequence !== loadSequence) return;

  students = result.data;
  totalStudents = result.total;
  currentPage = result.page;
  totalPages = result.totalPages;
  renderStudents();
}

function resetForm() {
  editingId = null;
  form.reset();
  document.querySelector('#form-title').textContent = 'Add a student';
  document.querySelector('#form-description').textContent = 'Start with the details below.';
  saveLabel(false);
  cancelButton.hidden = true;
}

function setBusy(value) {
  busy = value;
  form.querySelectorAll('input, button').forEach((el) => {
    el.disabled = value;
  });
  document.querySelector('#refresh').disabled = value;
  renderStudents();
}

async function startEditStudent(id) {
  setBusy(true);
  try {
    const result = await request(`${STUDENT_API}/${id}`);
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
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || !form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form));
  const isEditing = Boolean(editingId);
  setBusy(true);
  try {
    await request(editingId ? `${STUDENT_API}/${editingId}` : STUDENT_API, {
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
  const { id, action } = button.dataset;

  if (action === 'delete') {
    pendingDelete = { type: 'student', id };
    const student = students.find((item) => item._id === id);
    document.querySelector('#delete-title').textContent = 'Delete student?';
    document.querySelector('#delete-description').textContent =
      `${student.name} (${student.studentId}) will be removed from your directory.`;
    document.querySelector('#confirm-delete').textContent = 'Delete student';
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return;
  }

  if (action === 'view') {
    setBusy(true);
    try {
      const result = await request(`${STUDENT_API}/${id}`);
      openViewModal('student', result.data);
    } catch (error) {
      notify(error.message, true);
    } finally {
      setBusy(false);
    }
    return;
  }

  if (action === 'edit') {
    await startEditStudent(id);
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
    notify('Student directory refreshed.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setBusy(false);
  }
});

// --- TEACHER CRUD UI (TEACHER POV) ---
function teacherSaveLabel(editing = false) {
  teacherSaveButton.replaceChildren(
    icon(editing ? 'save' : 'add'),
    document.createTextNode(editing ? 'Save changes' : 'Add teacher')
  );
}

function renderTeachers() {
  const hasFilter = Boolean(teacherSearch.value.trim() || teacherFilterDept.value.trim());
  teacherList.replaceChildren();
  if (activeTab === 'teachers') {
    document.querySelector('#student-count').textContent = totalTeachers;
  }
  document.querySelector('#teacher-result-count').textContent =
    `Showing ${teachers.length} of ${totalTeachers} teachers`;
  teacherPageInfo.textContent = `Page ${teacherPage} of ${teacherTotalPages}`;
  teacherPrevPageButton.disabled = teacherBusy || teacherPage <= 1;
  teacherNextPageButton.disabled = teacherBusy || teacherPage >= teacherTotalPages;

  if (!teachers.length) {
    const row = document.createElement('tr');
    const empty = document.createElement('td');
    const illustration = icon(hasFilter ? 'search' : 'folder');
    illustration.classList.add('empty-icon');
    empty.append(
      illustration,
      cell('strong', hasFilter ? 'No matching teachers' : 'No teachers added yet'),
      cell(
        'p',
        hasFilter
          ? 'Try a different name, department, or subject.'
          : 'Add your first teacher using the form on the left.'
      )
    );
    empty.colSpan = 4;
    empty.className = 'empty';
    row.append(empty);
    teacherList.append(row);
    return;
  }

  for (const teacher of teachers) {
    const row = document.createElement('tr');
    const identity = document.createElement('td');
    const profile = document.createElement('div');
    profile.className = 'student-profile';
    const avatar = cell('span', initials(teacher.name));
    avatar.className = `student-avatar tone-${teacher.name.length % 4}`;
    avatar.setAttribute('aria-hidden', 'true');
    const details = document.createElement('div');
    details.append(cell('strong', teacher.name), cell('small', `Added ${formatDate(teacher.createdAt)}`));
    profile.append(avatar, details);
    identity.append(profile);

    const dept = document.createElement('td');
    dept.append(cell('strong', teacher.department), cell('small', teacher.subject));

    const contact = document.createElement('td');
    contact.append(cell('strong', teacher.email), cell('small', teacher.contact || 'No contact number'));

    const actions = document.createElement('td');
    const buttons = document.createElement('div');
    buttons.className = 'row-actions';
    for (const action of ['View', 'Edit', 'Delete']) {
      const button = cell('button', action);
      button.type = 'button';
      button.className =
        action === 'View' ? 'view-button' : action === 'Edit' ? 'secondary' : 'delete-button';
      button.dataset.id = teacher._id;
      button.dataset.action = action.toLowerCase();
      button.setAttribute('aria-label', `${action} ${teacher.name}`);
      button.disabled = teacherBusy;
      buttons.append(button);
    }
    actions.append(buttons);
    row.append(identity, dept, contact, actions);
    teacherList.append(row);
  }
}

async function loadTeachers(page = teacherPage) {
  if (!authToken || currentUser?.role !== 'teacher') return;
  const sequence = ++teacherLoadSequence;
  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_LIMIT) });
  if (teacherSearch.value.trim()) params.set('search', teacherSearch.value.trim());
  if (teacherFilterDept.value.trim()) params.set('department', teacherFilterDept.value.trim());

  const result = await request(`${TEACHER_API}?${params.toString()}`);
  if (sequence !== teacherLoadSequence) return;

  teachers = result.data;
  totalTeachers = result.total;
  teacherPage = result.page;
  teacherTotalPages = result.totalPages;
  renderTeachers();
}

function resetTeacherForm() {
  editingTeacherId = null;
  teacherForm.reset();
  document.querySelector('#teacher-form-title').textContent = 'Add a teacher';
  document.querySelector('#teacher-form-description').textContent =
    "Register a faculty member's department and subject.";
  teacherSaveLabel(false);
  teacherCancelButton.hidden = true;
}

function setTeacherBusy(value) {
  teacherBusy = value;
  teacherForm.querySelectorAll('input, button').forEach((el) => {
    el.disabled = value;
  });
  document.querySelector('#teacher-refresh').disabled = value;
  renderTeachers();
}

async function startEditTeacher(id) {
  setTeacherBusy(true);
  try {
    const result = await request(`${TEACHER_API}/${id}`);
    const teacher = result.data;
    editingTeacherId = id;
    for (const field of ['name', 'department', 'subject', 'email', 'contact']) {
      teacherForm.elements[field].value = teacher[field];
    }
    document.querySelector('#teacher-form-title').textContent = 'Edit teacher';
    document.querySelector('#teacher-form-description').textContent =
      'Update the teacher details and save your changes.';
    teacherSaveLabel(true);
    teacherCancelButton.hidden = false;
  } catch (error) {
    notify(error.message, true);
  } finally {
    setTeacherBusy(false);
  }
  if (editingTeacherId) teacherForm.elements.name.focus();
}

teacherForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (teacherBusy || !teacherForm.reportValidity()) return;
  const data = Object.fromEntries(new FormData(teacherForm));
  const isEditing = Boolean(editingTeacherId);
  setTeacherBusy(true);
  try {
    await request(editingTeacherId ? `${TEACHER_API}/${editingTeacherId}` : TEACHER_API, {
      method: editingTeacherId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    resetTeacherForm();
    await loadTeachers(isEditing ? teacherPage : 1);
    notify(isEditing ? 'Teacher details updated.' : 'Teacher added to the directory.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setTeacherBusy(false);
  }
});

teacherList.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button || teacherBusy) return;
  const { id, action } = button.dataset;

  if (action === 'delete') {
    pendingDelete = { type: 'teacher', id };
    const teacher = teachers.find((item) => item._id === id);
    document.querySelector('#delete-title').textContent = 'Delete teacher?';
    document.querySelector('#delete-description').textContent =
      `${teacher.name} (${teacher.department}) will be removed from the teacher directory.`;
    document.querySelector('#confirm-delete').textContent = 'Delete teacher';
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return;
  }

  if (action === 'view') {
    setTeacherBusy(true);
    try {
      const result = await request(`${TEACHER_API}/${id}`);
      openViewModal('teacher', result.data);
    } catch (error) {
      notify(error.message, true);
    } finally {
      setTeacherBusy(false);
    }
    return;
  }

  if (action === 'edit') {
    await startEditTeacher(id);
  }
});

function scheduleTeacherFilterReload() {
  clearTimeout(teacherFilterTimer);
  teacherFilterTimer = setTimeout(() => {
    loadTeachers(1).catch((error) => notify(error.message, true));
  }, 200);
}

teacherCancelButton.addEventListener('click', resetTeacherForm);
teacherSearch.addEventListener('input', scheduleTeacherFilterReload);
teacherFilterDept.addEventListener('input', scheduleTeacherFilterReload);

teacherPrevPageButton.addEventListener('click', async () => {
  if (teacherBusy || teacherPage <= 1) return;
  setTeacherBusy(true);
  try {
    await loadTeachers(teacherPage - 1);
  } catch (error) {
    notify(error.message, true);
  } finally {
    setTeacherBusy(false);
  }
});

teacherNextPageButton.addEventListener('click', async () => {
  if (teacherBusy || teacherPage >= teacherTotalPages) return;
  setTeacherBusy(true);
  try {
    await loadTeachers(teacherPage + 1);
  } catch (error) {
    notify(error.message, true);
  } finally {
    setTeacherBusy(false);
  }
});

document.querySelector('#teacher-refresh').addEventListener('click', async () => {
  if (teacherBusy) return;
  setTeacherBusy(true);
  try {
    await loadTeachers(teacherPage);
    notify('Teacher directory refreshed.');
  } catch (error) {
    notify(error.message, true);
  } finally {
    setTeacherBusy(false);
  }
});

// --- SHARED DELETE CONFIRMATION ---
dialog.addEventListener('close', async () => {
  const target = pendingDelete;
  pendingDelete = null;
  if (dialog.returnValue !== 'delete' || !target) return;

  if (target.type === 'teacher') {
    setTeacherBusy(true);
    try {
      await request(`${TEACHER_API}/${target.id}`, { method: 'DELETE' });
      if (editingTeacherId === target.id) resetTeacherForm();
      const targetPage = teachers.length === 1 && teacherPage > 1 ? teacherPage - 1 : teacherPage;
      await loadTeachers(targetPage);
      notify('Teacher removed from the directory.');
    } catch (error) {
      notify(error.message, true);
    } finally {
      setTeacherBusy(false);
    }
    return;
  }

  setBusy(true);
  try {
    await request(`${STUDENT_API}/${target.id}`, { method: 'DELETE' });
    if (editingId === target.id) resetForm();
    const targetPage = students.length === 1 && currentPage > 1 ? currentPage - 1 : currentPage;
    await loadStudents(targetPage);
    notify('Student removed from your directory.');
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
    if (result.user.role === 'teacher') {
      loadTeachers(1).catch(() => {});
    }
  } catch {
    signOut();
  }
}

initApp();
