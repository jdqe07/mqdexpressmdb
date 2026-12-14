const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const mongoose = require('mongoose');
const app = require('../app');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const User = require('../models/User');

test('Teacher & Student Auth + Full Student & Teacher CRUD, pagination, filtering, and error handling', async (t) => {
  const database = `mdq_crud_test_${Date.now()}_${process.pid}`;
  await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', {
    dbName: database,
    serverSelectionTimeoutMS: 5000
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await once(server, 'listening');
  await Promise.all([Student.init(), Teacher.init(), User.init()]);

  const base = `http://127.0.0.1:${server.address().port}`;
  async function req(urlPath, method = 'GET', body, token = '') {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${base}${urlPath}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    return { status: response.status, body: await response.json() };
  }

  // GUI and API status checks
  const home = await fetch(base);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /id="login-form"/);
  assert.match(html, /id="register-form"/);
  assert.match(html, /id="student-form"/);
  for (const asset of ['/app.js', '/auth.css', '/theme.css', '/layout.css']) {
    assert.equal((await fetch(base + asset)).status, 200);
  }
  const statusRes = await req('/api');
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.message, 'Student Management API is running');

  // Unauthenticated Student API access must return 401
  assert.equal((await req('/api/students')).status, 401);

  // Register Teacher account
  const teacherReg = await req('/api/auth/register', 'POST', {
    fullName: 'Prof. Maria Santos',
    email: 'teacher@school.edu',
    password: 'password123',
    role: 'teacher',
    department: 'College of Computing'
  });
  assert.equal(teacherReg.status, 201);
  assert.equal(teacherReg.body.user.role, 'teacher');
  const teacherToken = teacherReg.body.token;
  assert.ok(teacherToken);

  // Duplicate email registration must fail with 409
  assert.equal(
    (
      await req('/api/auth/register', 'POST', {
        fullName: 'Duplicate Teacher',
        email: 'teacher@school.edu',
        password: 'password123',
        role: 'teacher'
      })
    ).status,
    409
  );

  // Login Teacher & check /api/auth/me
  assert.equal(
    (await req('/api/auth/login', 'POST', { email: 'teacher@school.edu', password: 'wrong' })).status,
    401
  );
  const teacherLogin = await req('/api/auth/login', 'POST', {
    email: 'teacher@school.edu',
    password: 'password123'
  });
  assert.equal(teacherLogin.status, 200);
  const meTeacher = await req('/api/auth/me', 'GET', undefined, teacherLogin.body.token);
  assert.equal(meTeacher.status, 200);
  assert.equal(meTeacher.body.user.role, 'teacher');

  // Register Student account
  const studentReg = await req('/api/auth/register', 'POST', {
    fullName: 'Ana Reyes',
    email: 'ana@school.edu',
    password: 'password123',
    role: 'student',
    studentId: '2026-00999'
  });
  assert.equal(studentReg.status, 201);
  assert.equal(studentReg.body.user.role, 'student');
  const studentToken = studentReg.body.token;

  // 404 invalid route check
  const notFoundRoute = await req('/api/unknown');
  assert.equal(notFoundRoute.status, 404);
  assert.equal(notFoundRoute.body.message, 'API endpoint not found');

  // TEACHER CRUD (Teacher POV allowed; Student POV gets 403 Forbidden)
  assert.equal((await req('/api/teachers', 'GET', undefined, studentToken)).status, 403);
  const createdTeacher = await req(
    '/api/teachers',
    'POST',
    {
      name: 'Prof. Jose Reyes',
      department: 'College of Computer Studies',
      subject: 'Elective 3 - Web & Mobile',
      email: 'jose.reyes@mdq.edu',
      contact: '09178452210'
    },
    teacherToken
  );
  assert.equal(createdTeacher.status, 201);
  const teacherRecordId = createdTeacher.body.data._id;
  assert.equal((await req('/api/teachers', 'GET', undefined, teacherToken)).body.count, 1);
  assert.equal(
    (await req(`/api/teachers/${teacherRecordId}`, 'GET', undefined, teacherToken)).body.data.name,
    'Prof. Jose Reyes'
  );
  const updatedTeacher = await req(
    `/api/teachers/${teacherRecordId}`,
    'PUT',
    {
      name: 'Prof. Jose Reyes',
      department: 'College of Computer Studies',
      subject: 'Elective 3 - Backend Development',
      email: 'jose.reyes@mdq.edu',
      contact: '09178452210'
    },
    teacherToken
  );
  assert.equal(updatedTeacher.status, 200);
  assert.equal(updatedTeacher.body.data.subject, 'Elective 3 - Backend Development');
  assert.equal((await req(`/api/teachers/${teacherRecordId}`, 'DELETE', undefined, teacherToken)).status, 200);
  assert.equal((await req(`/api/teachers/${teacherRecordId}`, 'GET', undefined, teacherToken)).status, 404);

  // TEACHER POV: Full CRUD + Validation + Pagination + Filtering
  const input = {
    studentId: 'TEST-001',
    name: 'Juan Dela Cruz',
    course: 'BSIT',
    yearLevel: '3',
    email: 'JUAN@example.com',
    contact: '09171234567'
  };
  const created = await req('/api/students', 'POST', input, teacherToken);
  assert.equal(created.status, 201);
  const id = created.body.data._id;
  assert.equal(created.body.data.email, 'juan@example.com');

  assert.equal((await req(`/api/students/${id}`, 'GET', undefined, teacherToken)).status, 200);
  assert.equal((await req('/api/students', 'POST', input, teacherToken)).status, 409);
  assert.equal((await req('/api/students', 'POST', { ...input, name: '' }, teacherToken)).status, 400);
  assert.equal((await req('/api/students/bad-id', 'GET', undefined, teacherToken)).status, 400);
  assert.equal(
    (await req(`/api/students/${new mongoose.Types.ObjectId()}`, 'GET', undefined, teacherToken)).status,
    404
  );

  const updatedByTeacher = await req(
    `/api/students/${id}`,
    'PUT',
    { ...input, name: 'Juan Santos', yearLevel: 4 },
    teacherToken
  );
  assert.equal(updatedByTeacher.status, 200);
  assert.equal(updatedByTeacher.body.data.name, 'Juan Santos');

  // Seed 11 more students to verify pagination (10 per page) and studentId filtering
  for (let i = 2; i <= 12; i++) {
    const res = await req(
      '/api/students',
      'POST',
      {
        studentId: `TEST-${String(i).padStart(3, '0')}`,
        name: `Student ${i}`,
        course: i % 2 === 0 ? 'BSCS' : 'BSIT',
        yearLevel: (i % 4) + 1,
        email: `student${i}@example.com`
      },
      teacherToken
    );
    assert.equal(res.status, 201);
  }

  const page1 = await req('/api/students?page=1&limit=10', 'GET', undefined, teacherToken);
  assert.equal(page1.body.count, 10);
  assert.equal(page1.body.total, 12);
  assert.equal(page1.body.totalPages, 2);

  const filtered = await req('/api/students?studentId=TEST-007', 'GET', undefined, teacherToken);
  assert.equal(filtered.body.count, 1);
  assert.equal(filtered.body.data[0].studentId, 'TEST-007');

  // STUDENT POV: Full CRUD on students too!
  const createdByStudent = await req(
    '/api/students',
    'POST',
    {
      studentId: 'STU-CRUD-01',
      name: 'Peer Student',
      course: 'BSIS',
      yearLevel: 2,
      email: 'peer@example.com'
    },
    studentToken
  );
  assert.equal(createdByStudent.status, 201);
  const peerId = createdByStudent.body.data._id;

  const readByStudent = await req(`/api/students/${peerId}`, 'GET', undefined, studentToken);
  assert.equal(readByStudent.status, 200);
  assert.equal(readByStudent.body.data.studentId, 'STU-CRUD-01');

  const updatedByStudent = await req(
    `/api/students/${peerId}`,
    'PUT',
    {
      studentId: 'STU-CRUD-01',
      name: 'Peer Student Updated',
      course: 'BSCS',
      yearLevel: 3,
      email: 'peer@example.com'
    },
    studentToken
  );
  assert.equal(updatedByStudent.status, 200);
  assert.equal(updatedByStudent.body.data.name, 'Peer Student Updated');

  const deletedByStudent = await req(`/api/students/${peerId}`, 'DELETE', undefined, studentToken);
  assert.equal(deletedByStudent.status, 200);
  assert.equal((await req(`/api/students/${peerId}`, 'GET', undefined, studentToken)).status, 404);

  // Teacher deletes original student
  assert.equal((await req(`/api/students/${id}`, 'DELETE', undefined, teacherToken)).status, 200);
});
