// MongoDB initialization script
// This script runs once, when the MongoDB container first initialises an
// empty data volume. Credentials come from the container environment
// (see docker-compose.yml / .env.example) - never hard-code them here.

const dbName = process.env.MONGO_INITDB_DATABASE || 'bjj_brain';
const appUser = process.env.MONGO_APP_USERNAME;
const appPassword = process.env.MONGO_APP_PASSWORD;

if (!appUser || !appPassword) {
  throw new Error(
    'MONGO_APP_USERNAME and MONGO_APP_PASSWORD must be set in the environment'
  );
}

db = db.getSiblingDB(dbName);

// Least-privilege application user: readWrite on the app database only.
// The root user from MONGO_INITDB_ROOT_* stays reserved for administration.
db.createUser({
  user: appUser,
  pwd: appPassword,
  roles: [
    {
      role: 'readWrite',
      db: dbName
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
print('Database: ' + dbName);
print('Application user: ' + appUser);
print('Collections and indexes created.');