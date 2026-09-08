const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

// Import MongoDB connection and models
const { connectDB } = require('./models');

// Import routes
const authRoutes = require('./api/routes/auth');
const techniqueRoutes = require('./api/routes/techniques');
const scenarioRoutes = require('./api/routes/scenarios');
const userRoutes = require('./api/routes/users');

// Import middleware
const errorHandler = require('./api/middleware/errorHandler');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: true,  // Allow all origins for now (debugging)
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: { error: 'Too many requests, please try again later' }
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging
app.use(morgan('combined'));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/techniques', techniqueRoutes);
app.use('/api/scenarios', scenarioRoutes);
app.use('/api/users', userRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'BJJ Brain API' 
  });
});

// Error handling
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== 'test') {
  // Connect to MongoDB before starting the server
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`🥋 BJJ Brain API running on port ${PORT}`);
      console.log(`📚 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  }).catch((error) => {
    console.error('Failed to connect to MongoDB:', error);
    process.exit(1);
  });
}

module.exports = app;