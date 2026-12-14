# MDQ Portal — Student & Faculty Management System (Elective 3, Module 8)

## Description

A full-stack, modular backend and web application built with Node.js, Express.js, Mongoose, and MongoDB (local or MongoDB Atlas). It follows the Module 8 architecture (Separation of Concerns) with dedicated folders for configuration, controllers, middleware, models, and routes, and features **Teacher & Student Registration/Login**, distinct **Teacher POV** and **Student POV** dashboards (both with full Student CRUD), pagination, and Student ID filtering.

## Features

- **Teacher & Student Authentication:** Register and sign in as a Teacher or Student (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`) using salted `scrypt` password hashing and HMAC-SHA256 signed Bearer tokens.
- **Role-Based POV Dashboards:**
  - **Teacher POV (Faculty Management Console):** Amber-gold theme with full Student CRUD, pagination, and Student ID filtering.
  - **Student POV (Student Collaborative Directory):** Teal-emerald theme with full Student CRUD, pagination, and Student ID filtering.
- **Complete Student CRUD API:**
  - Add Student (`POST /api/students`)
  - View All Students with Pagination (10 per page) and Filtering by Student ID / Search (`GET /api/students`)
  - View Student by ID (`GET /api/students/:id`)
  - Update Student (`PUT /api/students/:id`)
  - Delete Student (`DELETE /api/students/:id`)
- **Centralized Error Handling:** Handles `CastError` (400), `ValidationError` (400), unauthorized access (401), duplicate keys `11000` (409), invalid JSON (400), invalid routes (404), and server errors (500).
- **Modern Web UI:** Centered mesh-gradient Login/Register card and a top-nav Nordic Slate & Cobalt floating card dashboard.

## Technologies Used

- Node.js (v20.19+)
- Express.js
- MongoDB / MongoDB Atlas
- Mongoose
- dotenv
- Render (Cloud Deployment)
- Postman (API Testing)

## Project Structure

```text
MDQ-expressMDB/
├── config/
│   └── database.js            # MongoDB connection setup (Student & User indexes)
├── controllers/
│   ├── authController.js      # Teacher/Student register, login, and profile logic
│   ├── studentController.js   # Student CRUD, pagination, and filtering logic
│   └── teacherController.js   # Teacher CRUD, pagination, and filtering logic
├── middleware/
│   ├── authMiddleware.js      # Token signing/verification, requireAuth & requireRole
│   ├── errorHandler.js        # Centralized Express error-handling middleware
│   ├── validateStudent.js     # Student request body validation middleware
│   └── validateTeacher.js     # Teacher request body validation middleware
├── models/
│   ├── Student.js             # Mongoose Student schema and model
│   ├── Teacher.js             # Mongoose Teacher schema and model
│   └── User.js                # Mongoose User schema (Teacher & Student accounts)
├── routes/
│   ├── authRoutes.js          # Express Router for /api/auth
│   ├── studentRoutes.js       # Protected Express Router for /api/students
│   └── teacherRoutes.js       # Teacher-only Express Router for /api/teachers
├── public/                    # Frontend HTML/CSS/JS interface
│   ├── index.html             # Mesh-gradient Auth screen + Top-nav Dashboard
│   ├── app.js                 # Auth flow, role POV rendering, Student CRUD & pagination
│   ├── auth.css               # Centered mesh-gradient Login/Register styles
│   ├── layout.css             # Top-nav floating card dashboard layout
│   ├── theme.css              # Slate & Cobalt base theme and tokens
│   └── icons.svg              # SVG icon sprite
├── test/
│   └── students.test.js       # Automated HTTP & MongoDB integration tests
├── extras/                    # Archived/legacy files not needed in root
├── .env                       # Local environment variables (gitignored)
├── .gitignore
├── app.js                     # Main Express application entry point
├── package.json
└── README.md
```

## Installation (Local)

1. Ensure Node.js (v20.19 or newer) and MongoDB Community Server are installed and running.
2. Open the project folder in your terminal and install dependencies:

```bash
npm install
```

3. Create a `.env` file in the project root:

```env
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/MDQ
```

4. Start the server:

```bash
npm start
```

Open **http://localhost:3000** in your browser.

## Deployment (GitHub + MongoDB Atlas + Render)

1. Create a free cluster in **MongoDB Atlas**, create a database user, and add `0.0.0.0/0` in **Network Access**.
2. Push this repository to **GitHub** (`.env` and `node_modules/` are automatically ignored via `.gitignore`).
3. Create a **New Web Service** on **Render** connected to your GitHub repo:
   - **Language / Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment Variables:**
     - `MONGO_URI`: your MongoDB Atlas connection string
     - `AUTH_SECRET` *(optional)*: a random secret string for signing auth tokens

## API Endpoints

### Authentication (`/api/auth`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Register a `teacher` or `student` account |
| POST | `/api/auth/login` | Public | Sign in and receive a Bearer token |
| GET | `/api/auth/me` | Bearer | Get the currently signed-in user profile |

### Students (`/api/students`)

All `/api/students` routes require `Authorization: Bearer <token>` (accessible to both **Teacher** and **Student** accounts).

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api` | Verify API status (Public) |
| GET | `/api/students` | Retrieve students (`?page=1&limit=10`, `?studentId=...`, `?search=...`, `?course=...`, `?yearLevel=...`) |
| GET | `/api/students/:id` | Retrieve one student by MongoDB `_id` |
| POST | `/api/students` | Create a new student |
| PUT | `/api/students/:id` | Update an existing student |
| DELETE | `/api/students/:id` | Delete a student |

### Example Register Request (`POST /api/auth/register`)

```json
{
  "fullName": "Prof. Maria Santos",
  "email": "teacher@school.edu",
  "password": "password123",
  "role": "teacher",
  "department": "College of Computing"
}
```

### Example Student Request (`POST /api/students` or `PUT /api/students/:id`)

```json
{
  "studentId": "2026-00123",
  "name": "Juan Dela Cruz",
  "course": "BSIT",
  "yearLevel": 3,
  "email": "juan@example.com",
  "contact": "09171234567"
}
```

## Database Documentation

- **Database:** `MDQ`

### Collection: `users`

| Field | Data Type | Validation / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Auto-generated unique ID |
| `fullName` | String | Required, trimmed, max 120 chars |
| `email` | String | Required, unique, lowercase, valid email format |
| `passwordHash` | String | Salted `scrypt` hash (excluded from default queries) |
| `role` | String | Required, `"teacher"` or `"student"` |
| `department` | String | Optional (used for teachers) |
| `studentId` | String | Optional (used for students) |
| `createdAt` / `updatedAt` | Date | Auto-generated timestamps |

### Collection: `students`

| Field | Data Type | Validation / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Auto-generated unique ID |
| `studentId` | String | Required, unique, trimmed, max 40 chars |
| `name` | String | Required, trimmed, max 120 chars |
| `course` | String | Required, trimmed, max 120 chars |
| `yearLevel` | Number | Required, integer between 1 and 6 |
| `email` | String | Required, lowercase, valid email format |
| `contact` | String | Optional, trimmed, max 30 chars |
| `createdAt` / `updatedAt` | Date | Auto-generated timestamps |

## Testing Documentation

Run the automated test suite (with local MongoDB running):

```bash
npm test
```

| Test ID | Feature | Expected Result |
| --- | --- | --- |
| TC-01 | Unauthenticated Student API Request | Returns `401` (`Authentication required`) |
| TC-02 | Register & Login Teacher Account | Returns `201` / `200` with Bearer token and `role: "teacher"` |
| TC-03 | Register & Login Student Account | Returns `201` / `200` with Bearer token and `role: "student"` |
| TC-04 | Teacher POV Student CRUD | Create (`201`), Read (`200`), Update (`200`), Delete (`200`) succeed |
| TC-05 | Student POV Student CRUD | Create (`201`), Read (`200`), Update (`200`), Delete (`200`) succeed |
| TC-06 | Pagination & Filter by Student ID | Returns 10 per page with `totalPages` and exact `studentId` matches |
| TC-07 | Invalid ID / Validation / Duplicate | Returns `400` (`Invalid resource ID` / validation) or `409` (duplicate) |
| TC-08 | Invalid Route | Returns `404` (`API endpoint not found`) |
