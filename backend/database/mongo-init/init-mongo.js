// MongoDB initialization script
// This script runs when the MongoDB container first starts

// Switch to the bjj_brain database
db = db.getSiblingDB('bjj_brain');

// Create the main user for the application
db.createUser({
  user: 'bjj_user',
  pwd: 'bjj_password',
  roles: [
    {
      role: 'readWrite',
      db: 'bjj_brain'
    }
  ]
});

// Create collections with indexes
print('Creating collections and indexes...');

// Users collection
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ username: 1 }, { unique: true, sparse: true });
db.users.createIndex({ role: 1 });

// Techniques collection  
db.techniques.createIndex({ name: "text", description: "text" });
db.techniques.createIndex({ difficulty: 1 });
db.techniques.createIndex({ position: 1 });
db.techniques.createIndex({ trainingType: 1 });
db.techniques.createIndex({ status: 1 });
db.techniques.createIndex({ submittedById: 1 });
db.techniques.createIndex({ favoriteCount: -1 });
db.techniques.createIndex({ viewCount: -1 });
db.techniques.createIndex({ createdAt: -1 });

// Tags collection
db.tags.createIndex({ name: 1 }, { unique: true });
db.tags.createIndex({ category: 1 });

// Favorites collection
db.favorites.createIndex({ userId: 1, techniqueId: 1 }, { unique: true });
db.favorites.createIndex({ userId: 1 });
db.favorites.createIndex({ techniqueId: 1 });
db.favorites.createIndex({ createdAt: -1 });

// Transitions collection
db.transitions.createIndex({ fromTechniqueId: 1, toTechniqueId: 1 }, { unique: true });
db.transitions.createIndex({ fromTechniqueId: 1 });
db.transitions.createIndex({ toTechniqueId: 1 });
db.transitions.createIndex({ probability: -1 });

print('MongoDB initialization completed successfully!');
print('Database: bjj_brain');
print('User: bjj_user');
print('Collections and indexes created.');