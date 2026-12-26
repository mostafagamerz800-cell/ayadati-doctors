# «إضافة مريض» — walk-in patient in the doctor's queue

Wording: the button reads **«إضافة مريض»** everywhere; «عيان» is colloquial and does not appear in the
product. Formal فصحى is the register rule.

## What it must do

The doctor, standing in the queue screen, adds a patient who is in front of him: name and phone at
minimum. No booking flow, no directory, no slot picking. The patient joins today's queue immediately
with the next turn number.

Every booking then carries where it came from:

- `source: 'clinic'` — added by the clinic itself.
- `source: 'platform'` — booked by the patient through the directory.

Existing bookings have no `source` field and must be read as `platform`, because everything that
existed before this feature came through the directory.

## Where it goes

The queue screen (clinic dashboard, today's rows with وصل / تم الكشف / لم يحضر). The button sits with
the queue actions, opens a small sheet with: full name (required), phone (required, Egyptian mobile
validation as the booking form already does), optional note. On save the sheet closes and the row
appears at the end of today's queue.

## Data written

`clinics/{clinicId}/bookings/{id}`:

```
name, phone, note,
clinicId, doctorId, doctorName,        // current doctor of the clinic
date: 'YYYY-MM-DD',                    // today, clinic timezone
slotAt: <now ms>,                      // it is happening now, not a slot
turn: <next number for today>,
status: 'arrived',                     // he is in the room, not a future booking
source: 'clinic',
createdBy: <staff uid>, createdAt: <now ms>,
pricePiastres: <clinic price>          // kept for the record, not billed
```

## Billing rule (next item, depends on this field)

Only `source === 'platform'` bookings that are confirmed as attended count toward the clinic's dues.
A clinic-added patient is never billed and never appears in the platform's numbers. The doctor-invoices
screen must show the two counts side by side — platform-booked attended, clinic-added seen — so the
two numbers cannot be silently mixed.

## Still to check before writing code

- The exact booking shape the queue row reads (`iP()` maps id, doctorId, doctorName, date, slotAt,
  pricePiastres, status, examinedAt, name, turn) — confirm no other field is required for the row to
  render and for the queue ordering.
- How the next `turn` is computed today (the queue shows «دور N»), so the walk-in does not collide.
- Firestore rules: does a clinic member already have write access to `clinics/{id}/bookings`, or does
  the rules block client writes there? The rules were widened only for media, so this must be checked
  before the feature can work at all.
