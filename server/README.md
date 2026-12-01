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
    "facilities": ["Wi-Fi", "Water"]
  },
  "alertEnabled": true,
  "notificationFrequency": "instant"
}
```

`notificationFrequency` is either `instant` or `daily`. A search must have at
least one non-empty criterion. Facilities use the same all-selected-facilities
semantics as public property search.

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
