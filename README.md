# Calendly-Style Booking Application

A production-ready, multi-user scheduling application with superior UX, built with security, scalability, and reliability from day 1.

## Features

### Core Capabilities
- 🔗 **Unguessable Booking Links**: Secure, token-based sharing with rotation support
- 📅 **Calendar Integration**: Google Calendar (Microsoft 365 coming in Phase 2)
- ⚡ **Best-in-Class Slot Picker**: Fast, accessible, timezone-aware UI
- 🔒 **Manual/Offline Blocks**: Support recurring and one-off meeting blocks
- 👥 **Multi-User Support**: Independent users with isolated booking pages
- 🌍 **Timezone Intelligence**: DST-safe, guest-local display
- ⚙️ **Advanced Availability Rules**: Working hours, buffers, minimum notice
- 🛡️ **Double-Book Prevention**: Conflict re-checking at confirmation time
- 📧 **Email Notifications**: Confirmations, reminders, calendar invites
- 📊 **Production Observability**: Metrics, traces, structured logs

### Security & Reliability
- OAuth token encryption at rest (KMS-backed)
- Token hashing for share links (like password storage)
- Rate limiting and bot protection
- Audit logs for sensitive actions
- Idempotency for booking operations
- Zero-downtime database migrations

## Architecture

```
┌─────────────┐      ┌──────────────┐      ┌─────────────────┐
│   Next.js   │─────▶│  NestJS API  │─────▶│   PostgreSQL    │
│  Frontend   │      │   Backend    │      │    Database     │
└─────────────┘      └──────────────┘      └─────────────────┘
                            │
                            ├─────────▶ Redis (Cache/Queue)
                            │
                            ├─────────▶ Google Calendar API
                            │
                            └─────────▶ Email Service (SES/SendGrid)
```

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: NestJS, TypeScript, Prisma ORM
- **Database**: PostgreSQL 15+
- **Cache/Queue**: Redis 7+
- **Auth**: JWT + OAuth 2.0 (Google, Microsoft)
- **Observability**: OpenTelemetry, Prometheus-compatible metrics
- **Infrastructure**: Docker, Docker Compose (Kubernetes-ready)

## Quick Start

### Prerequisites

- Node.js 18+ and npm 9+
- Docker and Docker Compose
- PostgreSQL 15+ (or use Docker)
- Redis 7+ (or use Docker)

### Installation

1. **Clone the repository**
```bash
git clone <repo-url>
cd Shared-calendar
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**
```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env

# Edit the .env files with your configuration
```

4. **Start infrastructure (Postgres, Redis)**
```bash
npm run docker:up
```

5. **Run database migrations**
```bash
npm run db:migrate
```

6. **Start development servers**
```bash
npm run dev
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:4000
- API Docs: http://localhost:4000/api/docs

## Project Structure

```
.
├── backend/                 # NestJS API server
│   ├── src/
│   │   ├── auth/           # Authentication & authorization
│   │   ├── users/          # User management
│   │   ├── calendars/      # Calendar integrations
│   │   ├── availability/   # Availability computation engine
│   │   ├── bookings/       # Booking management
│   │   ├── booking-pages/  # Booking page configuration
│   │   ├── manual-blocks/  # Manual/offline meeting blocks
│   │   ├── notifications/  # Email & calendar invites
│   │   └── common/         # Shared utilities
│   ├── prisma/             # Database schema & migrations
│   └── test/               # E2E and integration tests
│
├── frontend/               # Next.js application
│   ├── src/
│   │   ├── app/           # App router pages
│   │   ├── components/    # React components
│   │   ├── lib/           # Utilities & API clients
│   │   └── styles/        # Global styles
│   └── public/            # Static assets
│
├── packages/              # Shared packages
│   ├── types/            # Shared TypeScript types
│   └── utils/            # Shared utilities
│
├── docker-compose.yml    # Local development infrastructure
└── .github/              # CI/CD workflows
```

## Development

### Running Tests
```bash
npm run test
```

### Type Checking
```bash
npm run typecheck
```

### Linting
```bash
npm run lint
```

### Database Operations

**Create a migration**
```bash
cd backend
npx prisma migrate dev --name description_of_change
```

**Reset database (⚠️ destroys data)**
```bash
cd backend
npx prisma migrate reset
```

**Seed database**
```bash
npm run db:seed
```

## Configuration

### Backend Environment Variables

See `backend/.env.example` for all available options:

- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string
- `JWT_SECRET`: Secret for JWT signing
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: OAuth credentials
- `SMTP_*`: Email service configuration
- `ENCRYPTION_KEY`: KMS key for encrypting OAuth tokens

### Frontend Environment Variables

See `frontend/.env.example`:

- `NEXT_PUBLIC_API_URL`: Backend API URL
- `NEXT_PUBLIC_APP_URL`: Frontend app URL (for OAuth redirects)

## API Documentation

Interactive API documentation is available at http://localhost:4000/api/docs when running the backend.

### Key Endpoints

**Public (Guest) APIs**
- `GET /public/booking-pages/{publicId}` - Get booking page details
- `POST /public/availability/query` - Query available slots
- `POST /public/bookings` - Create a booking
- `POST /public/bookings/{id}/cancel` - Cancel booking (token-protected)

**Authenticated (Host) APIs**
- `POST /auth/signup`, `/auth/login` - Authentication
- `GET/PUT /me` - User profile
- `POST /calendar/connect/google` - Connect Google Calendar
- `GET/PUT /availability-rules` - Configure availability
- `POST /booking-pages` - Create booking page
- `POST/PUT/DELETE /manual-blocks` - Manage manual blocks

## Deployment

### Production Checklist

- [ ] Set all environment variables securely
- [ ] Use managed PostgreSQL (RDS, Cloud SQL, etc.)
- [ ] Use managed Redis
- [ ] Enable OAuth with production credentials
- [ ] Configure SMTP/email service
- [ ] Set up KMS for encryption keys
- [ ] Enable rate limiting and WAF
- [ ] Configure backups and PITR
- [ ] Set up monitoring and alerting
- [ ] Review audit log configuration
- [ ] Test disaster recovery procedures

### Docker Production Build

```bash
docker build -t booking-app-backend -f backend/Dockerfile .
docker build -t booking-app-frontend -f frontend/Dockerfile .
```

### Kubernetes Deployment

See `k8s/` directory for Kubernetes manifests (coming soon).

## Monitoring & Observability

The application exports:

- **Metrics**: Prometheus-compatible metrics at `/metrics`
  - `booking_success_rate`
  - `booking_conflict_rate`
  - `calendar_provider_latency`
  - `slot_compute_latency` (p95, p99)

- **Logs**: Structured JSON logs with trace IDs
- **Traces**: OpenTelemetry-compatible distributed tracing

## Security

### Reporting Security Issues

Please report security vulnerabilities to security@example.com (do not open public issues).

### Security Features

- OAuth tokens encrypted at rest with KMS
- Share link secret tokens hashed (bcrypt)
- Rate limiting on all public endpoints
- CSRF protection
- SQL injection prevention (Prisma ORM)
- XSS protection (React auto-escaping + CSP)
- Audit logging for sensitive operations

## Roadmap

### MVP (Current)
- [x] Project setup
- [ ] Authentication & user management
- [ ] Google Calendar integration
- [ ] Availability engine
- [ ] Booking flow with conflict prevention
- [ ] Manual blocks with recurrence
- [ ] Email notifications
- [ ] Slot picker UI

### Phase 2
- [ ] Microsoft 365 integration
- [ ] Team/org support with routing
- [ ] Group availability (multi-host)
- [ ] SMS reminders
- [ ] Payment integration (Stripe)
- [ ] "Hold slot" feature
- [ ] Admin dashboard & analytics

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

[Your License Here]

## Support

For questions and support, please open an issue or contact the development team.
