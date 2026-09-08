# BJJ Brain - Brazilian Jiu-Jitsu Technique Database

A comprehensive web application for Brazilian Jiu-Jitsu practitioners to explore, learn, and organize techniques from various martial arts including BJJ, Judo, and Wrestling.

## Features

- **Comprehensive Technique Database**: 90+ techniques covering submissions, takedowns, sweeps, escapes, and guard techniques
- **Advanced Filtering**: Filter by difficulty level, position, and training type (Gi/No-Gi/Wrestling/Judo)
- **Detailed Technique Views**: Step-by-step instructions with key points and common mistakes
- **Favorites System**: Save techniques to "MY Game" for personalized training
- **User Authentication**: Secure login and registration system
- **Video Integration**: Link YouTube and other videos to techniques
- **Responsive Design**: Works on desktop and mobile devices

## Tech Stack

### Backend

- **Node.js** with Express.js framework
- **MongoDB** database
- **Mongoose** ODM for data modelling
- **JWT** authentication
- **bcryptjs** for password hashing
- **Express middleware**: CORS, Helmet, Morgan, Rate Limiting

### Frontend

- **Next.js** React framework
- **Axios** for API calls
- **Local Storage** for favorites persistence

## Prerequisites

Before running the application, ensure you have:

- **Node.js** (v16 or higher)
- **npm** or **yarn** package manager
- **MongoDB** (or Docker, which provides it)
- **Git** for version control

## Installation & Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd bjj-brain
```

### 2. Backend Setup

```bash
cd backend
npm install
```

### 3. Frontend Setup

```bash
cd ../frontend
npm install
```

### 4. Environment Configuration

All credentials live in a single gitignored `.env` at the repository root.
Docker Compose reads it automatically, and the backend loads it via dotenv when
run outside Docker.

```bash
cp .env.example .env
```

Then replace every `CHANGE_ME` with a real value. Generate strong secrets with:

```bash
openssl rand -hex 32
```

Nothing starts until these are set — Compose fails fast with a message naming
the missing variable rather than falling back to a default. Never commit `.env`.

> **Note:** `MONGO_APP_PASSWORD` is interpolated into the MongoDB connection
> string, so keep it free of characters that need URL-encoding
> (`@ : / ? # [ ] %`).

### 5. Database Setup & Migration

The recommended path is Docker, which starts MongoDB and Redis for you:

```bash
./docker-scripts.sh dev      # start the stack
./docker-scripts.sh seed     # seed with sample data
```

To import an existing PostgreSQL dump into MongoDB instead:

```bash
./docker-scripts.sh migrate                  # uses backend/bjjbraindump_*.sql
node backend/database/migrate.js /path/to/dump.sql   # or point it anywhere
```

Database dumps are gitignored: they contain real user emails and password
hashes and must never be committed.

> **Upgrading an existing volume:** MongoDB only runs `mongo-init/init-mongo.js`
> when the data volume is empty. If you created your volume before the app user
> existed, either recreate it (`docker compose down -v`, destroying local data)
> or create the user in place:
>
> ```bash
> docker compose exec mongodb mongosh -u "$MONGO_ROOT_USERNAME" \
>   -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin --eval \
>   'db.getSiblingDB("bjj_brain").createUser({user:"bjj_app",pwd:"<MONGO_APP_PASSWORD>",roles:[{role:"readWrite",db:"bjj_brain"}]})'
> ```

## Running the Application

### Development Mode

**Terminal 1 - Backend Server:**

```bash
cd backend
npm run dev
# Server will start on http://localhost:8080
```

**Terminal 2 - Frontend Server:**

```bash
cd frontend
npm run dev
# Application will start on http://localhost:3001
```

### Production Mode

**Backend:**

```bash
cd backend
npm start
```

**Frontend:**

```bash
cd frontend
npm run build
npm start
```

## Database Commands

| Command | Description |
|---------|-------------|
| `npm run db:seed` | Seed MongoDB with sample data |
| `npm run db:migrate` | Import a PostgreSQL dump into MongoDB |

## API Endpoints

### Authentication

- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login

### Techniques

- `GET /api/techniques` - Get all techniques (supports ?limit parameter)
- `GET /api/techniques/:id` - Get specific technique
- `POST /api/techniques` - Create new technique (admin only)
- `PUT /api/techniques/:id` - Update technique (admin only)
- `DELETE /api/techniques/:id` - Delete technique (admin only)

### Users

- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile

## Default Login Credentials

The seed script creates an admin account with a well-known development
password (`admin@bjjbrain.com` / `admin123`). It is intended for local use
only — change it before exposing an environment to anyone else.

## Application Features

### Technique Filtering

- **Search**: Search by technique name or description
- **Difficulty**: Filter by skill level (Fundamental, Beginner, Intermediate, Advanced, Expert)
- **Position**: Filter by starting position (Standing, Closed Guard, Open Guard, etc.)
- **Training Type**: Filter by Gi, No-Gi, Judo, or Wrestling techniques

### Technique Categories

- **Submissions**: Chokes, armbars, leg locks
- **Takedowns**: Wrestling and judo throws
- **Sweeps**: Guard sweeps and transitions
- **Escapes**: Defensive techniques
- **Guard**: Guard-specific techniques

### Favorites System

- Click the heart icon on any technique card to add to favorites
- View all favorite techniques in "MY Game" section
- Favorites persist across browser sessions

## Troubleshooting

### Database Issues

```bash
# Reset database (WARNING: this destroys all local data and the Mongo volume)
docker compose down -v
./docker-scripts.sh dev

# Re-seed with fresh data
./docker-scripts.sh seed
```

### Port Conflicts

```bash
# Kill processes on specific ports
lsof -ti:8080 | xargs kill -9  # Backend
lsof -ti:3001 | xargs kill -9  # Frontend
```

### Clear Application Data

```bash
# Clear browser localStorage (in browser console)
localStorage.clear()
```

## Development Scripts

### Backend Scripts

- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon
- `npm test` - Run Jest tests
- `npm run build` - Echo build message (Node.js doesn't need building)

### Database Scripts

- `npm run db:seed` - Seed MongoDB with sample data
- `npm run db:migrate` - Import a PostgreSQL dump into MongoDB

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-feature`)
3. Commit your changes (`git commit -m 'Add new feature'`)
4. Push to the branch (`git push origin feature/new-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License.

## Support

For issues and questions:

1. Check the troubleshooting section above
2. Review the console logs for error messages
3. Ensure all environment variables are properly configured
4. Verify database connection and migrations are complete

---

**Happy training!**
