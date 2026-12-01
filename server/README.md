# Saved searches and new-listing alerts

## API

All saved-search endpoints require a JWT bearer token and the `seeker` role.
Ownership is derived from the authenticated user; clients must not send a
seeker ID.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/saved-searches` | Create a saved search |
| `GET` | `/api/saved-searches` | List the signed-in seeker's searches |
| `GET` | `/api/saved-searches/:id` | Retrieve one owned search |
| `PUT` | `/api/saved-searches/:id` | Update its name, filters, alert setting, or frequency |
| `DELETE` | `/api/saved-searches/:id` | Delete the search and its alert history/notifications |
| `PATCH` | `/api/saved-searches/:id/toggle-alert` | Toggle alerts on or off |

Example create/update body:

```json
{
  "name": "Colombo single rooms",
  "filters": {
    "search": "",
    "city": "Colombo",
    "district": "Colombo",
    "minPrice": 15000,
    "maxPrice": 50000,
    "propertyType": "Boarding House",
    "roomType": "Single Room",
    "facilities": ["Wi-Fi", "Water"],
    "genderPreference": "Female",
    "minAvailableRooms": 1,
    "verifiedLandlordOnly": true,
    "recentDays": 30,
    "sort": "relevance"
  },
  "alertEnabled": true,
  "notificationFrequency": "instant"
}
```

`notificationFrequency` is either `instant` or `daily`. A search must have at
least one non-empty criterion. Facilities use the same all-selected-facilities
semantics as public property search.

# Advanced property discovery

## Public search and maps

`GET /api/public/properties` supports `search`, `city`, `district`, price,
property/room type, repeated or comma-separated `facilities`, `genderPreference`
(`Male` or `Female`, including properties marked `Any`), `minAvailableRooms`,
`verifiedLandlordOnly`, and `recentDays` (`7`, `30`, or `90`). Sorting accepts
`relevance`, `newest`, `price_asc`, `price_desc`, `most_viewed`, or
`most_popular`. Pagination is bounded to 30 results per page. Every result
continues to require an approved, available, non-expired listing.

`GET /api/public/properties/nearby` accepts the same filters plus `lat`, `lng`,
and `radiusKm` (1–100 km). It returns distance in kilometers, ordered nearest
first. `GET /api/public/properties/locations` returns city and district choices
derived from currently available listings. `GET /api/public/properties/:id/similar`
returns similar available properties and actual match reasons.

Property documents retain their existing `{ lat, lng }` values and add a
GeoJSON `location.point` in `[longitude, latitude]` order with a `2dsphere`
index. On startup, valid existing coordinate pairs are backfilled; records
without real coordinates are not assigned a map position.

## Seeker recommendations

`GET` and `PUT /api/discovery-preferences` require a seeker JWT and operate only
on the authenticated seeker. `GET /api/recommendations` is also seeker-only.
Recommendations combine saved preferences with saved properties, saved-search
filters, inquiries, and property views associated with the seeker's hashed
visitor key. Responses include match explanations, not raw activity records or
visitor identifiers. A cold-start account receives recent approved listings.
The public `GET /api/public/properties/discovery` endpoint supplies homepage
recent/popular listings and actual locations; it includes personalized
recommendations only when the optional bearer token belongs to a seeker.

Run focused discovery and saved-search checks from `server` with:

```sh
node --test tests/propertyDiscovery.test.js tests/savedSearchMatcher.test.js
```

Geo queries and personalized API authorization require a configured MongoDB
instance and valid seeker JWTs.

## Daily digest scheduler

The backend runs one `node-cron` task at 09:00 in the `Asia/Colombo` timezone.
The task is started once after the database connection succeeds. Daily alerts
are grouped per saved search and emitted through the existing notification and
Socket.IO services. This in-process scheduler is intended for a single backend
instance; running multiple instances requires a distributed scheduler or a
database-backed lock to prevent duplicate work.

## Persistence

Mongoose creates indexes for seeker-owned searches, alert candidates, the
daily pending-alert queue, and the unique `(savedSearch, property)` alert
history. Ensure automatic index creation is enabled in the deployment or create
these indexes during deployment.

Run the matching unit tests with `node --test tests/savedSearchMatcher.test.js`
from the `server` directory. End-to-end API and scheduler checks require a
configured MongoDB instance.

# Property viewing appointments

## API

Appointment APIs require a JWT bearer token. Seeker endpoints are restricted
to the signed-in seeker, landlord endpoints to the owner of the appointment,
and appointment detail reads are limited to either participant.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/appointments/property/:propertyId` | Request a viewing |
| `GET` | `/api/appointments/my` | List the signed-in seeker's appointments |
| `GET` | `/api/appointments/received` | List the signed-in landlord's appointments |
| `GET` | `/api/appointments/:id` | Read participant-only appointment details |
| `PATCH` | `/api/appointments/:id/respond` | Landlord accepts, declines, or proposes another time |
| `PATCH` | `/api/appointments/:id/alternative` | Seeker accepts or rejects a proposed time |
| `PATCH` | `/api/appointments/:id/cancel` | Seeker cancels an active appointment |
| `PATCH` | `/api/appointments/:id/complete` | Landlord marks a past viewing complete |

Viewing requests use `preferredDateTime` as an ISO date-time with an explicit
timezone and `viewingType` of `in-person` or `virtual`. Appointment times are
selected and displayed in `Asia/Colombo`; the API stores them as UTC dates.
Times use 15-minute increments. `APPOINTMENT_DURATION_MINUTES` defaults to 60
and `APPOINTMENT_BUFFER_MINUTES` defaults to 30. Both values must be
15-minute increments (the buffer can be zero).

## Scheduling and persistence

`Appointment` stores the participant/property relationship, lifecycle history,
and confirmed/proposed times. `AppointmentSlot` uses a unique
`(landlord, slotStart)` index to atomically prevent overlapping reservations,
including concurrent accepts and proposals. Mongoose initializes these indexes
before the HTTP server starts. No migration is required; MongoDB creates the
collections and indexes automatically.

Run the focused slot/timezone tests with
`node --test tests/appointmentConflict.test.js` from the `server` directory.
API lifecycle and participant-isolation checks require a configured MongoDB
instance and valid JWTs.

# Landlord verification and audit log

## Encryption key setup

Identity numbers and uploaded verification documents are encrypted with
AES-256-GCM before being stored in MongoDB. Configure
`VERIFICATION_ENCRYPTION_KEY` in the server environment with a base64-encoded,
32-byte key. Generate one from the `server` directory with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Keep the key in deployment secrets or the local ignored `.env`; do not commit
it. Preserve a secure backup: losing the key makes stored identity data
unreadable. Key rotation requires decrypting and re-encrypting existing
records; replacing the key alone will not migrate data. The server refuses
verification encryption/decryption when this key is missing or malformed.

Uploads accept one or two PDF, JPEG, or PNG files, each up to 5 MB. File type is
checked against its signature. The original filename is not stored. Documents
are served only through an authenticated owner/admin route with private
no-store caching; the public property-image endpoint is not used.

## Verification API

All routes require a JWT bearer token. Landlord application APIs are restricted
to the signed-in landlord, admin review/list APIs to admins, and document reads
to the application owner or an admin.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/landlord-verification/me` | Retrieve own status and application |
| `POST` | `/api/landlord-verification/me` | Submit or resubmit multipart fields and `documents` files |
| `GET` | `/api/landlord-verification/admin` | Paginated admin list with optional `status` |
| `GET` | `/api/landlord-verification/admin/:id` | Admin application details |
| `PATCH` | `/api/landlord-verification/admin/:id/review` | Set status and optional review `note` |
| `GET` | `/api/landlord-verification/:id/documents/:documentId` | Read an owned/admin-authorized document |

Submission fields are `fullName`, `identificationType` (`national_id` or
`passport`), `identificationNumber`, and one or two `documents` uploads. The
identification number is encrypted and never returned; API responses include
only its last four characters. Approval updates the server-controlled
`User.landlordVerificationStatus`, which is the only value used for public
verified-landlord badges.

MongoDB creates the verification, document, and audit indexes automatically;
the server initializes the unique landlord-application and audit indexes
before accepting traffic. No collection migration is required.

## Audit log API

`GET /api/admin/audit-logs` is admin-only and read-only. It supports `page`,
`limit` (maximum 50), `action`, `entityType`, `actor` (name or user ID),
`startDate`, and `endDate`. Audit metadata is allow-listed; identity numbers,
document bytes, passwords, tokens, private messages, and request bodies are
never recorded. Authentication, property, verification, report, user-status,
and appointment actions are logged. Logout is local-only in this application,
so no server-side logout event is available.

Run focused backend checks from `server` with:

```sh
node --test tests/verificationSecurity.test.js
```

Database-backed API authorization and review-flow checks require a configured
MongoDB instance and valid JWTs.

# Property analytics and listing lifecycle

## Analytics and view tracking API

Analytics routes require a JWT bearer token. Landlord endpoints are scoped to
the authenticated landlord's own listings; platform-wide totals and listing
breakdowns are admin-only.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/public/properties/:propertyId/view` | Record a public listing view; accepts optional bearer auth and `{ "visitorId": "...", "source": "search" }` |
| `GET` | `/api/analytics/landlord/overview?period=30d` | Landlord totals and daily activity |
| `GET` | `/api/analytics/landlord/properties?period=30d&page=1&limit=20` | Paginated per-listing engagement and lifecycle data |
| `GET` | `/api/analytics/landlord/properties/:propertyId?period=30d` | Owned listing metrics and activity |
| `GET` | `/api/analytics/landlord/trends?period=30d&propertyId=:id` | Landlord activity series, optionally for one owned listing |
| `GET` | `/api/analytics/admin/overview?period=30d` | Platform totals and user/listing/view/inquiry trends |
| `GET` | `/api/analytics/admin/listings?period=30d` | Current listing distribution and most-viewed listings in the selected period |

`period` accepts `7d`, `30d`, `90d`, or `all` (defaults to `30d`). Counts are
derived from recorded property views and existing inquiry, saved-property and
appointment records; analytics do not trust browser-supplied counts. A view is
unique when the same authenticated account or anonymous browser session has not
viewed that listing during the preceding 30 minutes. Anonymous visitor IDs are
hashed before persistence, raw IDs and IP addresses are not stored, and
landlords' own views are excluded.

## Lifecycle controls

| Method | Path | Purpose |
| --- | --- | --- |
| `PATCH` | `/api/properties/:id/availability` | Set `{ "availability": "available" | "unavailable" | "rented" }` for an owned approved listing |
| `PATCH` | `/api/properties/:id/renew` | Renew an expired owned listing |

Newly approved listings are published for
`PROPERTY_LISTING_DURATION_DAYS` days (default `90`). A warning notification is
sent `PROPERTY_EXPIRY_WARNING_DAYS` days before expiry (default `7`). Both
values must be positive whole numbers; listing duration is capped at 3650 days
and warning lead time at 365 days. Public search, details, saving, inquiries,
viewing requests and saved-search alerts exclude listings as soon as their
expiry date passes, even before the scheduled status update.

On startup, existing approved listings without lifecycle dates are backfilled
using `reviewedAt` or, for older records without a review timestamp, `createdAt`
as the publication date. Expiry processing and notifications run daily at
08:15 in `Asia/Colombo`; the initial backfill/expiry pass completes before the
HTTP server accepts requests. Lifecycle transitions are recorded in the
existing audit log and listing status history. As with the saved-search
scheduler, scheduled work is in-process; multi-instance deployments should use
a distributed scheduler/lock. Notification keys prevent duplicate delivery
across instances.

Mongoose initializes the property lifecycle and view-deduplication indexes
before the server listens. Deployments must permit index creation or create
the corresponding model indexes during deployment.

## Manual checks

1. As a landlord, approve a property and verify `publishedAt`/`expiresAt`, then
   check the expiry date and warning notification.
2. Visit a public listing repeatedly within 30 minutes and confirm total views
   increase while unique views do not; check again after 30 minutes.
3. Visit a landlord's own listing while signed in as its owner and confirm it
   is not counted.
4. Confirm analytics totals are isolated between two landlords and that a
   seeker/landlord receives `403` for admin analytics.
5. Exercise the 7/30/90-day and all-time filters; compare inquiry, save and
   appointment counts with their existing records.
6. Pause an approved listing, mark it rented, reactivate it, and verify it is
   hidden from public search while unavailable or rented.
7. Expire a listing, confirm it is hidden immediately, then renew it and verify
   it returns to public search with a new expiry date.
8. Review lifecycle history and audit events, and verify expiring/expired and
   availability notifications arrive once.

Run the focused unit checks from the `server` directory:

```sh
node --test tests/propertyAnalytics.test.js
```

End-to-end API, scheduler and data-isolation checks require a configured
MongoDB instance and valid JWTs.

# Forgot password

The public authentication endpoints `POST /api/auth/forgot-password` and
`POST /api/auth/reset-password` provide email-based password recovery. Reset
requests return a generic response to avoid confirming whether an email belongs
to an account. Reset links contain a single-use token that expires after one
hour; only its SHA-256 digest is stored. Resetting a password invalidates
existing JWT sessions, including active Socket.IO connections. A shared
in-process rate limit allows five requests across both endpoints per IP per
15 minutes; multi-instance deployments need a shared rate-limit store.
Email-delivery errors are logged server-side while the public response stays
generic to avoid account enumeration.

Configure Gmail SMTP on the server using environment variables (use a Gmail
App Password with 2-Step Verification; never use or commit the regular account
password):

```text
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-sender@gmail.com
SMTP_PASS=your-gmail-app-password
SMTP_FROM=BoardingHub <your-sender@gmail.com>
CLIENT_URL=http://localhost:5173
```

`CLIENT_URL` is also used to build the reset link. Configure the sender and app
password in the local ignored `.env` or deployment secret store. The reset
token is placed in the URL fragment so browsers do not send it to the web
server in the HTTP request.

Run the focused token checks from the `server` directory with:

```sh
node --test tests/passwordResetToken.test.js
```

End-to-end reset and email-delivery checks require MongoDB and valid SMTP
credentials.
