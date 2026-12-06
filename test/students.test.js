const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const mongoose = require('mongoose');
const app = require('../app');
const Student = require('../models/Student');

test('Module 8 modular Student API CRUD, pagination, filtering, and error handling', async (t) => {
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
  await Student.init();

  const base = `http://127.0.0.1:${server.address().port}`;
  async function api(path = '', method = 'GET', body) {
    const response = await fetch(`${base}/api/students${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    return { status: response.status, body: await response.json() };
  }

  // GUI and API status checks
  const home = await fetch(base);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /id="student-form"/);
  for (const asset of ['/app.js', '/theme.css', '/layout.css']) {
    assert.equal((await fetch(base + asset)).status, 200);
  }
  const statusRes = await fetch(`${base}/api`);
  assert.equal(statusRes.status, 200);
  assert.equal((await statusRes.json()).message, 'Student Management API is running');

  // 404 invalid route check
  const notFoundRoute = await fetch(`${base}/api/teachers`);
  assert.equal(notFoundRoute.status, 404);
  assert.equal((await notFoundRoute.json()).message, 'API endpoint not found');

  // Empty list check
  const emptyList = await api();
  assert.equal(emptyList.status, 200);
  assert.deepEqual(emptyList.body.data, []);
  assert.equal(emptyList.body.total, 0);

  // CREATE
  const input = {
    studentId: 'TEST-001',
    name: 'Juan Dela Cruz',
    course: 'BSIT',
    yearLevel: '3',
    email: 'JUAN@example.com',
    contact: '09171234567'
  };
  const created = await api('', 'POST', input);
  assert.equal(created.status, 201);
  assert.equal(created.body.message, 'Student created successfully');
  const id = created.body.data._id;
  assert.equal(created.body.data.email, 'juan@example.com');
  assert.equal(created.body.data.yearLevel, 3);

  // READ ONE & READ ALL
  const readOne = await api(`/${id}`);
  assert.equal(readOne.status, 200);
  assert.equal(readOne.body.data.studentId, input.studentId);
  assert.equal((await api()).body.count, 1);

  // DUPLICATE & VALIDATION & CAST ERROR
  assert.equal((await api('', 'POST', input)).status, 409);
  assert.equal((await api('', 'POST', { ...input, name: '' })).status, 400);
  assert.equal((await api('', 'POST', { ...input, email: 'invalid' })).status, 400);
  assert.equal((await api('', 'POST', { ...input, yearLevel: 2.5 })).status, 400);
  assert.equal((await api('', 'POST', { ...input, yearLevel: 7 })).status, 400);
  assert.equal((await api('', 'POST', { ...input, name: { $ne: '' } })).status, 400);

  const badId = await api('/bad-id');
  assert.equal(badId.status, 400);
  assert.equal(badId.body.message, 'Invalid resource ID');

  const missing = await api(`/${new mongoose.Types.ObjectId()}`);
  assert.equal(missing.status, 404);
  assert.equal(missing.body.message, 'Student not found');

  // UPDATE
  const updated = await api(`/${id}`, 'PUT', {
    ...input,
    name: 'Juan Santos',
    yearLevel: 4
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.message, 'Student updated successfully');
  assert.equal(updated.body.data.name, 'Juan Santos');
  assert.equal(updated.body.data.yearLevel, 4);

  // PAGINATION (default 10 per page) & FILTERING BY studentId
  for (let i = 2; i <= 12; i++) {
    const res = await api('', 'POST', {
      studentId: `TEST-${String(i).padStart(3, '0')}`,
      name: `Student ${i}`,
      course: i % 2 === 0 ? 'BSCS' : 'BSIT',
      yearLevel: (i % 4) + 1,
      email: `student${i}@example.com`
    });
    assert.equal(res.status, 201);
  }

  const page1 = await api('?page=1&limit=10');
  assert.equal(page1.status, 200);
  assert.equal(page1.body.count, 10);
  assert.equal(page1.body.total, 12);
  assert.equal(page1.body.totalPages, 2);

  const page2 = await api('?page=2&limit=10');
  assert.equal(page2.status, 200);
  assert.equal(page2.body.count, 2);
  assert.equal(page2.body.page, 2);

  const filteredById = await api('?studentId=TEST-007');
  assert.equal(filteredById.status, 200);
  assert.equal(filteredById.body.count, 1);
  assert.equal(filteredById.body.data[0].studentId, 'TEST-007');

  // DELETE
  const deleted = await api(`/${id}`, 'DELETE');
  assert.equal(deleted.status, 200);
  assert.equal(deleted.body.message, 'Student deleted successfully');
  assert.equal((await api(`/${id}`)).status, 404);

  // MALFORMED JSON
  const malformed = await fetch(`${base}/api/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{'
  });
  assert.equal(malformed.status, 400);
});
