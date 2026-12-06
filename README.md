# Student Management API (MDQ) — Elective 3, Module 8

## Description

A structured, modular backend and web application developed using Node.js, Express.js, Mongoose, and MongoDB. It follows the Module 8 architecture (Separation of Concerns) with dedicated folders for configuration, controllers, middleware, models, and routes, plus a web GUI, pagination, and student ID filtering.

## Features

- Teacher & Student Registration and Login (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`)
- Dedicated **Teacher POV** (Faculty Management Console) and **Student POV** (Student Collaborative Directory) — both with full Student CRUD
- Add Student (`POST /api/students`)
- View All Students with Pagination (10 per page) and Filtering by Student ID / Search (`GET /api/students`)
- View Student by ID (`GET /api/students/:id`)
- Update Student (`PUT /api/students/:id`)
- Delete Student (`DELETE /api/students/:id`)
- Centralized Error Handling Middleware (`CastError`, `ValidationError`, duplicate keys, invalid JSON, 500 errors)
- 404 Not-Found Route Handling
- Split-canvas editorial Login/Register UI and responsive dashboard

## Technologies Used

- Node.js (v20.19+)
- Express.js
- MongoDB
- Mongoose
- dotenv
- Postman (API testing)

## Project Structure

```text
MDQ-expressMDB/
├── config/
│   └── database.js            # MongoDB connection setup
├── controllers/
│   └── studentController.js   # CRUD logic, pagination, and filtering
├── middleware/
│   └── errorHandler.js        # Centralized error-handling middleware
├── models/
│   └── Student.js             # Mongoose Student schema and model
├── routes/
│   └── studentRoutes.js       # Express Router for /api/students
├── public/                    # Frontend HTML/CSS/JS interface
│   ├── index.html
│   ├── app.js
│   ├── icons.svg
│   ├── layout.css
│   └── theme.css
├── test/
│   └── students.test.js       # Automated HTTP & MongoDB integration tests
├── extras/                    # Archived/legacy files not needed in root
├── .env                       # Environment variables (gitignored)
├── .gitignore
├── app.js                     # Main Express application entry point
├── package.json
└── README.md
```

## Installation

1. Ensure Node.js (v20.19 or newer) and MongoDB Community Server are installed and the MongoDB service is running.
2. Open the project directory in your terminal.
3. Install dependencies:

```bash
npm install
```

## Environment Configuration

Create or update the `.env` file in the project root:

```env
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/MDQ
```

> Note: `.env` and `node_modules/` are listed in `.gitignore` so sensitive credentials and dependencies are not committed to Git.

## Run the Application

```bash
npm start
```

For automatic restarts during development:

```bash
npm run dev
```

When started successfully, the terminal displays:

```text
MongoDB Connected Successfully
Server running on http://localhost:3000
```

Open **http://localhost:3000** in your browser for the GUI, or test the API endpoints in Postman.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api` | Verify API status |
| GET | `/api/students` | Retrieve students (supports `?page=1&limit=10`, `?studentId=...`, `?search=...`, `?course=...`, `?yearLevel=...`) |
| GET | `/api/students/:id` | Retrieve one student by MongoDB `_id` |
| POST | `/api/students` | Create a new student |
| PUT | `/api/students/:id` | Update an existing student |
| DELETE | `/api/students/:id` | Delete a student |

### Example Request Body (`POST` / `PUT`)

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

### Example Query Parameters (`GET /api/students`)

- `GET /api/students?page=1&limit=10` — First 10 students
- `GET /api/students?studentId=2026-00123` — Filter by Student ID
- `GET /api/students?search=Juan&page=1&limit=10` — Search across name, student ID, course, email, and contact

## Database Documentation

- **Database:** `MDQ`
- **Collection:** `students`

| Field | Data Type | Validation / Notes |
| --- | --- | --- |
| `_id` | ObjectId | Unique document identifier (auto-generated) |
| `studentId` | String | Required, unique, trimmed, max 40 chars |
| `name` | String | Required, trimmed, max 120 chars |
| `course` | String | Required, trimmed, max 120 chars |
| `yearLevel` | Number | Required, integer between 1 and 6 |
| `email` | String | Required, lowercase, valid email format |
| `contact` | String | Optional, trimmed, max 30 chars |
| `createdAt` | Date | Auto-generated timestamp |
| `updatedAt` | Date | Auto-generated timestamp |

## Testing Documentation

Run the automated test suite (requires MongoDB running locally):

```bash
npm test
```

| Test ID | Feature | Expected Result |
| --- | --- | --- |
| TC-01 | Create Student | Returns `201` with created student record |
| TC-02 | View Students (Pagination) | Returns `200` with up to 10 students per page and pagination metadata |
| TC-03 | Filter by Student ID | Returns `200` with matching student records |
| TC-04 | View Student by ID | Returns `200` with the specific student record |
| TC-05 | Update Student | Returns `200` with updated student record |
| TC-06 | Delete Student | Returns `200` confirming deletion |
| TC-07 | Invalid Student ID | Returns `400` (`Invalid resource ID`) |
| TC-08 | Missing / Invalid Required Field | Returns `400` validation error |
| TC-09 | Duplicate Student ID | Returns `409` (`Duplicate value is not allowed`) |
| TC-10 | Invalid Route | Returns `404` (`API endpoint not found`) |
