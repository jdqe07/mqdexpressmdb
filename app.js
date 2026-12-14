require('dotenv').config({ quiet: true });
const express = require('express');
const path = require('node:path');
const mongoose = require('mongoose');
const connectDB = require('./config/database');
const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// BODY PARSER MIDDLEWARE
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: false, limit: '16kb' }));

// STATIC FRONTEND FILES (GUI)
app.use(express.static(path.join(__dirname, 'public')));

// API STATUS ROUTE
app.get('/api', (req, res) => {
  res.json({
    message: 'Student Management API is running'
  });
});

// AUTH ROUTES (Teacher & Student Registration / Login)
app.use('/api/auth', authRoutes);

// STUDENT ROUTES (Protected: Teacher & Student POV CRUD)
app.use('/api/students', studentRoutes);

// TEACHER ROUTES (Protected: Teacher POV CRUD)
app.use('/api/teachers', teacherRoutes);

// NOT-FOUND MIDDLEWARE (INVALID ROUTES)
app.use((req, res) => {
  res.status(404).json({
    message: 'API endpoint not found'
  });
});

// CENTRALIZED ERROR HANDLER
app.use(errorHandler);

// START SERVER AFTER DATABASE CONNECTION
const startServer = async () => {
  try {
    await connectDB();
    const PORT = process.env.PORT || 3000;
    const HOST = process.env.HOST || '0.0.0.0';
    const server = app.listen(PORT, HOST, () => {
      console.log(`Server running on http://localhost:${server.address().port}`);
    });

    server.on('error', async (error) => {
      console.error('Unable to start server:', error.message);
      await mongoose.disconnect();
      process.exit(1);
    });

    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => {
        server.close(async () => {
          await mongoose.disconnect();
          process.exit(0);
        });
      });
    }
  } catch (error) {
    console.error('Unable to start application:', error.message);
    process.exit(1);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = app;
