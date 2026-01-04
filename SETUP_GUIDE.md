# Setup Guide

This guide will walk you through setting up the Calendly-style booking application for local development.

## Prerequisites

Ensure you have the following installed:

- **Node.js 18+** and **npm 9+**
- **Docker** and **Docker Compose**
- **Git**

## Step 1: Clone the Repository

```bash
git clone <repository-url>
cd Shared-calendar
```

## Step 2: Install Dependencies

```bash
npm install
```

This will install dependencies for both frontend and backend workspaces.

## Step 3: Set Up Environment Variables

### Backend

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and configure:

1. **Database URL** (or use Docker Compose default)
2. **JWT Secret** - Generate a strong random string
3. **Encryption Key** - Generate a 32-byte hex string:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
4. **Google OAuth Credentials**:
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project
   - Enable Google Calendar API
   - Create OAuth 2.0 credentials
   - Add authorized redirect URI: `http://localhost:4000/auth/google/callback`
   - Copy Client ID and Client Secret to `.env`

5. **SMTP Configuration** (for emails):
   - Use MailHog for local testing (included in docker-compose.yml)
   - Or configure a real SMTP service (SendGrid, AWS SES, etc.)

### Frontend

```bash
cd frontend
cp .env.example .env
```

The default values should work for local development.

## Step 4: Start Infrastructure Services

Start PostgreSQL and Redis using Docker Compose:

```bash
npm run docker:up
```

This will start:
- PostgreSQL on port 5432
- Redis on port 6379
- (Optional) MailHog on ports 1025 (SMTP) and 8025 (Web UI)

## Step 5: Run Database Migrations

```bash
cd backend
npx prisma migrate dev
```

This will:
- Create the database schema
- Generate Prisma Client

## Step 6: (Optional) Seed the Database

```bash
cd backend
npm run seed
```

## Step 7: Start Development Servers

From the root directory:

```bash
npm run dev
```

This will start both:
- **Backend API**: http://localhost:4000
- **Frontend**: http://localhost:3000

You can also start them individually:

```bash
# Backend only
npm run dev:backend

# Frontend only
npm run dev:frontend
```

## Step 8: Verify Setup

1. Open http://localhost:3000 - you should see the landing page
2. Open http://localhost:4000/api/docs - you should see Swagger API documentation
3. Open http://localhost:4000/health - you should see health check response

## Step 9: Create Your First User

### Option A: Using the API (Swagger UI)

1. Go to http://localhost:4000/api/docs
2. Find `POST /api/v1/auth/signup`
3. Click "Try it out"
4. Enter your details:
   ```json
   {
     "email": "user@example.com",
     "password": "SecurePassword123!",
     "name": "John Doe",
     "timezone": "America/New_York"
   }
   ```
5. Execute and copy the `accessToken`

### Option B: Using curl

```bash
curl -X POST http://localhost:4000/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePassword123!",
    "name": "John Doe",
    "timezone": "America/New_York"
  }'
```

## Step 10: Connect Google Calendar

1. Get your auth token from signup/login
2. Get the Google OAuth URL:
   ```bash
   curl http://localhost:4000/api/v1/calendar/google/auth-url \
     -H "Authorization: Bearer YOUR_TOKEN"
   ```
3. Open the returned URL in your browser
4. Authorize the application
5. Copy the authorization code from the redirect URL
6. Connect the calendar:
   ```bash
   curl -X POST http://localhost:4000/api/v1/calendar/connect/google \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"authCode": "YOUR_AUTH_CODE"}'
   ```

## Step 11: Set Up Availability Rules

```bash
curl -X POST http://localhost:4000/api/v1/availability-rules \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "weekday": "MONDAY",
    "startTime": "09:00",
    "endTime": "17:00"
  }'
```

Repeat for other weekdays.

## Step 12: Create a Booking Page

```bash
curl -X POST http://localhost:4000/api/v1/booking-pages \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "30 Minute Meeting",
    "description": "Let'\''s chat!",
    "settings": {
      "duration": 30,
      "bufferBefore": 0,
      "bufferAfter": 0,
      "minimumNotice": 240,
      "bookingWindow": 30
    }
  }'
```

You'll receive a response with:
- `shareUrl` - the booking link (contains the secret token)
- **Save this URL!** The secret token is only shown once.

## Troubleshooting

### Database connection fails

- Ensure Docker containers are running: `docker ps`
- Check logs: `docker-compose logs postgres`
- Verify DATABASE_URL in `.env`

### Redis connection fails

- Check Redis container: `docker-compose logs redis`
- Verify REDIS_URL in `.env`

### Google Calendar integration fails

- Verify OAuth credentials are correct
- Check redirect URI matches exactly
- Ensure Google Calendar API is enabled in Google Cloud Console

### Email notifications not working

- For local dev, check MailHog at http://localhost:8025
- Verify SMTP configuration in `.env`

## Development Tools

### Prisma Studio

Visual database editor:

```bash
cd backend
npx prisma studio
```

Opens at http://localhost:5555

### API Documentation

Swagger UI: http://localhost:4000/api/docs

### Metrics

Prometheus metrics: http://localhost:4000/metrics

### Logs

Backend logs appear in the terminal where you ran `npm run dev:backend`

## Next Steps

1. Explore the API documentation
2. Try creating a booking via the public endpoint
3. Check email confirmations in MailHog
4. Build custom frontend pages
5. Configure webhooks for calendar sync

## Production Deployment

See [README.md](./README.md) for production deployment checklist and Docker build instructions.
