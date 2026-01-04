# Product Requirements Document
## Calendly-Style Booking Application

**Version:** 1.0
**Last Updated:** 2026-01-04
**Status:** MVP Implementation Complete

---

## Executive Summary

A production-ready, multi-user scheduling application that enables users to share unguessable booking links, connect their calendars to compute real availability, and provide guests with a best-in-class slot-picking experience. Built with security, scalability, and reliability from day one.

---

## Product Vision

### Goal

Create a scheduling application that:
- Connects to user calendars (Google, Microsoft 365) to compute real availability
- Generates secure, unguessable booking links with token-based protection
- Provides superior UX through fast, accessible, timezone-aware slot selection
- Supports manual/offline meeting blocks (recurring and one-time)
- Maintains production-grade security, observability, and reliability

### Non-Goals (Initial Release)

- Full video conferencing platform (can integrate Meet/Zoom later)
- Payment processing (optional later)
- Full CRM capabilities

---

## User Personas

### 1. Host (User)
The professional who wants to share their availability and receive bookings.

**Needs:**
- Easy calendar integration
- Flexible availability rules
- Secure, shareable booking links
- Email notifications for new bookings
- Manual control over blocked time

### 2. Invitee (Guest)
Someone booking time with a host.

**Needs:**
- Fast, clear availability view
- Timezone-aware slot selection
- One-click booking
- Email confirmation with calendar invite
- Ability to cancel/reschedule

### 3. Team Admin (Future Phase)
Manages team availability and routing.

**Needs:**
- Team member management
- Round-robin or load-based routing
- Group availability view

---

## Core User Flows

### A. Host Onboarding

1. Sign up / login (email/password or OAuth)
2. Create profile (name, timezone, meeting preferences)
3. Connect calendar provider (Google Calendar, later: Microsoft 365)
4. Configure availability rules (working hours, buffers, meeting durations)
5. Create booking page (meeting type template)
6. Receive shareable unique link

**Success Criteria:**
- Complete onboarding in < 5 minutes
- Clear step-by-step instructions
- Link ready to share immediately

### B. Guest Booking

1. Open unique booking link
2. View available time slots (timezone-aware)
3. Select preferred slot
4. Enter details (name, email, optional notes)
5. Confirm booking
6. Receive email confirmation + calendar invite

**Success Criteria:**
- Book a meeting in < 2 minutes
- Slot selection responsive (< 300ms load time)
- Zero double-bookings
- Immediate confirmation

### C. Manual/Offline Meetings

1. Host adds manual blocks:
   - One-time: "Dentist appointment" 2-3pm
   - Recurring: "School pickup" Mon-Fri 3:00-3:30pm
2. Blocks affect availability like calendar events
3. Optional ICS import for offline schedules

**Success Criteria:**
- Support RRULE-based recurrence
- Blocks immediately affect availability
- Private titles never leak to guests

---

## Functional Requirements

### 1. Authentication & User Management

**Requirements:**
- Email/password signup with secure hashing (bcrypt)
- OAuth login (Google, Microsoft)
- Email verification for critical actions
- JWT-based session management
- User profile: name, headline, timezone, locale, notification preferences

**Security:**
- Password minimum 8 characters
- Token expiration and refresh
- Session revocation capability
- Audit logging for auth events

### 2. Calendar Integrations

**Supported Providers:**
- ✅ Google Calendar (MVP)
- 🔜 Microsoft Graph Calendar (Phase 2)
- 🔜 iCal feed (read-only)

**Capabilities:**
- OAuth 2.0 token management
- Encrypted token storage (AES-256-GCM)
- Multiple calendars per provider
- Select which calendars contribute to "busy" time
- Two-way sync:
  - **Read:** Fetch busy intervals
  - **Write:** Create events on host calendar with attendees

**Conflict Prevention:**
- Re-check conflicts at booking confirmation
- Prevent double-booking via transaction + busy interval table

### 3. Availability Computation Engine

**Algorithm:**

```
Available Slots = Working Hours - (Calendar Busy + Manual Blocks) - Buffers
```

**Features:**
- Working hours per weekday (multiple intervals/day supported)
- Meeting duration templates (15/30/45/60/custom minutes)
- Buffer time before/after meetings
- Minimum notice period (e.g., 4 hours)
- Booking window (e.g., next 30 days)
- Timezone correctness:
  - Host timezone for rules
  - Guest-local display
  - DST-safe calculations (using Luxon library)

**Performance:**
- < 300ms p95 for slot computation
- Redis caching (5-minute TTL)
- Precomputed busy intervals

### 4. Booking Pages

**Configuration:**
- Title and description
- Optional friendly slug
- Meeting duration settings
- Buffer preferences
- Custom questions (optional)

**Share Link Security:**

**Implementation:**
```
URL Format: /book/{publicId}/{secretToken}
- publicId: UUIDv4 (public, unguessable)
- secretToken: 32-byte random hex (stored as bcrypt hash)
```

**Features:**
- Token hashing (same as password storage)
- Link regeneration (invalidates old token)
- Rate limiting on public endpoints
- Optional CAPTCHA after threshold

### 5. Bookings

**Creation Flow:**
1. Guest selects slot
2. Backend re-checks availability (double-book prevention)
3. Create booking + busy interval in transaction
4. Create calendar event asynchronously
5. Send email confirmations
6. Return cancel/reschedule URLs

**Status:**
- PENDING: Created but calendar event pending
- CONFIRMED: Calendar event created
- CANCELLED: Guest or host cancelled
- RESCHEDULED: Moved to different time
- NO_SHOW: Guest didn't attend

**Security:**
- Idempotency keys prevent duplicate bookings
- Cancel/reschedule tokens (hashed, single-use)

### 6. Manual Blocks

**Types:**
- **One-off:** Single date/time range
- **Recurring:** RRULE-based (e.g., "Every Monday 9-10am")

**Visibility:**
- PRIVATE: Hidden from guests, blocks time
- BUSY: Shows as "busy" to guests

**Categories:**
- Personal, Travel, Focus Time, etc.

### 7. Notifications

**Email Templates:**
- Booking confirmation (guest + host)
- Cancellation notification
- Reminder (1 day before, 1 hour before)
- Reschedule confirmation

**Calendar Invites:**
- ICS attachment with event details
- Attendee list
- Organizer information

**Channels:**
- ✅ Email (SMTP)
- 🔜 SMS (Twilio, Phase 2)
- 🔜 Webhooks (Phase 2)

---

## Non-Functional Requirements

### Security

**Requirements:**
1. OAuth tokens encrypted at rest (AES-256-GCM)
2. Encryption keys managed via KMS (production)
3. Share link secret tokens hashed (bcrypt)
4. Strict RBAC (users manage only their objects)
5. Audit logging for sensitive actions
6. Rate limiting on all public endpoints
7. CSRF protection
8. SQL injection prevention (Prisma ORM)
9. XSS protection (React auto-escaping + CSP)

**Audit Log Actions:**
- USER_SIGNUP, USER_LOGIN
- CALENDAR_CONNECTED, CALENDAR_DISCONNECTED
- BOOKING_PAGE_CREATED, LINK_REGENERATED
- BOOKING_CREATED, CANCELLED, RESCHEDULED

### Performance

**Targets:**
- Slot search: < 300ms p95
- Booking creation: < 500ms p95
- UI time-to-interactive: < 2s on mobile
- Calendar provider API calls: < 2s timeout

**Optimization:**
- Redis caching for availability queries
- Database indexing on frequently queried fields
- Connection pooling
- Lazy loading for UI components

### Scalability

**Architecture:**
- Stateless API servers (horizontal scaling)
- Managed PostgreSQL with read replicas
- Redis cluster for caching
- Background job queue (BullMQ)
- Load balancer with health checks

**Data Volume Estimates:**
- 10,000 users: ~100k bookings/month
- 100,000 users: ~1M bookings/month

### Reliability

**Targets:**
- 99.9% uptime SLA
- Zero data loss (PITR backups)
- Automated failover for database
- Circuit breakers for external APIs

**Strategies:**
- Automated backups (hourly incremental, daily full)
- PITR (Point-In-Time Recovery)
- Zero-downtime deployments
- Database migration discipline
- Graceful degradation (if calendar API fails, booking still succeeds)

### Observability

**Metrics (Prometheus):**
- `booking_success_rate`
- `booking_conflict_rate`
- `calendar_provider_latency` (by provider, operation)
- `slot_compute_latency` (p50, p95, p99)

**Logging:**
- Structured JSON logs
- Trace IDs for request correlation
- Log levels: ERROR, WARN, INFO, DEBUG

**Tracing:**
- OpenTelemetry instrumentation
- Distributed tracing across services

**Alerting:**
- High error rate (> 5%)
- Slow responses (p95 > 1s)
- Database connection issues
- Calendar API failures

---

## Technical Architecture

### High-Level Components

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
                            └─────────▶ Email Service (SMTP)
```

### Technology Stack

**Frontend:**
- Next.js 14 (App Router)
- React 18
- TypeScript
- Tailwind CSS
- React Query (data fetching)
- Luxon (timezone handling)

**Backend:**
- NestJS (Node.js framework)
- TypeScript
- Prisma ORM
- PostgreSQL 15+
- Redis 7+
- Passport.js (authentication)
- Nodemailer (emails)

**Infrastructure:**
- Docker & Docker Compose
- GitHub Actions (CI/CD)
- Kubernetes-ready architecture

**Third-Party Services:**
- Google Calendar API
- SMTP provider (SendGrid/SES)
- (Optional) Sentry for error tracking
- (Optional) DataDog for APM

### Database Schema

**Core Tables:**

1. **users**
   - id, email, password_hash, name, timezone, locale
   - emailVerified, isActive
   - notificationPreferences (JSON)

2. **calendar_accounts**
   - id, userId, provider, oauth_tokens_encrypted, status
   - webhookChannelId, lastSyncAt

3. **calendars**
   - id, calendarAccountId, providerCalendarId, name
   - isPrimary, isBusySource

4. **booking_pages**
   - id, userId, title, description, slug
   - publicId, secretTokenHash (hashed!)
   - settings (JSON: duration, buffers, etc.)
   - isActive

5. **availability_rules**
   - id, userId, weekday, startTime, endTime, timezone

6. **manual_blocks**
   - id, userId, title, startDateTime, endDateTime
   - recurrenceRule (RRULE), visibility, category

7. **busy_intervals**
   - id, userId, source (CALENDAR/MANUAL/BOOKING)
   - startDateTime, endDateTime, date
   - sourceRef (original source ID)

8. **bookings**
   - id, bookingPageId, hostUserId
   - guestName, guestEmail, guestPhone, guestNotes
   - startDateTime, endDateTime, guestTimezone
   - status, externalEventIds, cancelTokenHash, rescheduleTokenHash
   - idempotencyKey, metadata (JSON)

9. **audit_logs**
   - id, userId, action, ipAddress, userAgent
   - metadata (JSON), createdAt

### API Surface

**Public (Guest) Endpoints:**
```
GET  /public/booking-pages/:publicId
POST /public/availability/query
POST /public/bookings
POST /public/bookings/:id/cancel
```

**Authenticated (Host) Endpoints:**
```
POST   /auth/signup
POST   /auth/login
GET    /auth/google (OAuth redirect)

GET    /me
PUT    /me

GET    /calendar/google/auth-url
POST   /calendar/connect/google
DELETE /calendar/disconnect/:accountId

GET    /availability-rules
POST   /availability-rules
DELETE /availability-rules/:id

POST   /booking-pages
GET    /booking-pages
PUT    /booking-pages/:id
POST   /booking-pages/:id/regenerate-link
DELETE /booking-pages/:id

GET    /bookings

POST   /manual-blocks
GET    /manual-blocks
PUT    /manual-blocks/:id
DELETE /manual-blocks/:id
```

---

## Implementation Status

### ✅ Completed (MVP)

- [x] Project structure (monorepo)
- [x] Backend API (NestJS)
- [x] Database schema & Prisma ORM
- [x] Authentication (JWT + Google OAuth)
- [x] Google Calendar integration
- [x] Availability computation engine
- [x] Booking pages with secure links
- [x] Manual blocks with RRULE support
- [x] Public booking API with double-book prevention
- [x] Email notifications with calendar invites
- [x] Frontend (Next.js) with slot picker UI
- [x] Observability (metrics, structured logs)
- [x] Rate limiting
- [x] Docker configuration
- [x] CI/CD pipeline (GitHub Actions)
- [x] Comprehensive documentation

### 🔜 Phase 2 Enhancements

- [ ] Microsoft 365 Calendar integration
- [ ] Team/Organization support
- [ ] Round-robin routing
- [ ] Group availability (multi-host meetings)
- [ ] SMS reminders (Twilio)
- [ ] Payment integration (Stripe)
- [ ] "Hold slot" feature (2-5 minute reservation)
- [ ] Admin dashboard & analytics
- [ ] Webhook support for custom integrations
- [ ] Mobile apps (React Native)

---

## Success Metrics

### User Acquisition
- Monthly active users
- Signup conversion rate
- Calendar connection rate

### Engagement
- Bookings per active user
- Repeat booking rate
- Average booking page views

### Performance
- Slot search latency (p95 < 300ms)
- Booking success rate (> 99%)
- Conflict rate (< 0.1%)

### Reliability
- Uptime (> 99.9%)
- Error rate (< 1%)
- Support ticket volume

---

## Risk Assessment

### Technical Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Calendar API rate limits | High | Medium | Implement caching, request batching |
| Token refresh failures | High | Low | Automatic retry, user notification |
| Double-booking race condition | Critical | Low | Transaction isolation, re-check logic |
| Timezone calculation errors | High | Medium | Extensive testing, Luxon library |

### Business Risks

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Low user adoption | High | Medium | Focus on UX, clear onboarding |
| Competition from Calendly | High | High | Differentiate on security, self-hosted option |
| Privacy concerns | Medium | Low | Clear privacy policy, minimal data collection |

---

## Deployment Checklist

### Pre-Production

- [ ] Security audit
- [ ] Load testing (1000+ concurrent users)
- [ ] Penetration testing
- [ ] GDPR compliance review
- [ ] Backup/restore testing

### Production Setup

- [ ] Managed PostgreSQL with PITR
- [ ] Redis cluster with persistence
- [ ] KMS for encryption keys
- [ ] Secret manager for credentials
- [ ] CDN for frontend assets
- [ ] WAF and DDoS protection
- [ ] SSL certificates
- [ ] Monitoring & alerting
- [ ] Log aggregation (ELK/DataDog)
- [ ] Error tracking (Sentry)

### Go-Live

- [ ] DNS configuration
- [ ] Email deliverability testing
- [ ] OAuth callback URLs updated
- [ ] Rate limits configured
- [ ] Runbook documentation
- [ ] On-call rotation established

---

## Conclusion

This PRD defines a production-ready booking application that prioritizes security, reliability, and user experience. The MVP implementation is complete with all core features, and the architecture is designed to scale to millions of bookings.

**Next Steps:**
1. Deploy to staging environment
2. Conduct user acceptance testing
3. Address feedback and bugs
4. Production launch
5. Begin Phase 2 development

---

**Document Owner:** Engineering Team
**Stakeholders:** Product, Engineering, Design, DevOps
**Review Cycle:** Quarterly
