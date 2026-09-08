const mongoose = require('mongoose');

// Import all models
const User = require('./User');
const Technique = require('./Technique');
const Tag = require('./Tag');
const Favorite = require('./Favorite');
const Transition = require('./Transition');

// MongoDB connection function
const connectDB = async () => {
  try {
    // No silent localhost fallback: connecting to the wrong database is far
    // harder to debug than failing fast on missing configuration.
    const mongoURI = process.env.MONGODB_URI;

    if (!mongoURI) {
      throw new Error(
        'MONGODB_URI is not set. Copy .env.example to .env and fill it in.'
      );
    }

    await mongoose.connect(mongoURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    
    console.log('🍃 MongoDB connected successfully');
    
    // Create text indexes for search functionality
    await Technique.createIndexes();
    console.log('📚 Database indexes created');
    
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

// Handle connection events
mongoose.connection.on('connected', () => {
  console.log('🟢 Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  console.error('🔴 Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('🟡 Mongoose disconnected');
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  console.log('🔒 MongoDB connection closed through app termination');
  process.exit(0);
});

module.exports = {
  connectDB,
  User,
  Technique,
  Tag,
  Favorite,
  Transition
};