# Rules change for walk-in patients — PUBLISHED 27 Dec 2026, 12:09 AM

Two edits inside `match /clinics/{c}/bookings/{id}`. Nothing else in the file changes.

## 1. Let a booking carry where it came from

In `validBooking`, add `'source'` to the allowed key list and one check beside the other
optional fields:

```
      return d.keys().hasOnly(['id', 'name', 'type', 'date', 'note', 'status', 'turn',
                               'createdBy', 'createdAt', 'updatedAt', 'lastActor', 'slotId', 'slotAt', 'clinicId',
                               'doctorId', 'doctorName',
                               'pricePiastres', 'commissionPiastres', 'commissionIndex', 'commissionConfig',
                               'arrivedAt', 'examinedAt', 'noShowAt', 'noShowReason', 'disputeAt',
                               'paidAt', 'paidBy', 'paidPiastres', 'patientConfirmedAt',
                               'source'])                                    // <- added
        ...
        && (!('source' in d) || d.source in ['platform', 'clinic'])       // <- added
```

## 2. A walk-in booking, writable only by that clinic's own staff

Added as a second `allow create` beside the existing one. The existing patient rule gains one line
so a patient can only ever write `platform`:

```
      // (existing patient booking rule) — one line added, everything else unchanged
      allow create: if verified()
        && ...
        && request.resource.data.source == 'platform'                     // <- added
        ...
```

```
      // A walk-in: the doctor or reception adds a patient who is in front of them.
      // No slot lock, no patient account, and the visit starts as arrived because it is
      // happening now. staff(c) is the guard: a patient cannot reach this rule at all.
      allow create: if verified()
        && staff(c)
        && request.resource.data.source == 'clinic'
        && validBooking(request.resource.data, c, id)
        && request.resource.data.lastActor == request.auth.uid
        && request.resource.data.createdBy == request.auth.uid
        && request.resource.data.status == 'arrived'
        // It is in the room now, not booked for later.
        && request.resource.data.slotAt <= request.time.toMillis() + 60000
        // Same turn counter as a booked patient, so numbers never collide.
        && request.resource.data.turn is int && request.resource.data.turn >= 1
        && request.resource.data.turn == getAfter(/databases/$(database)/documents/clinics/$(c)/meta/turnCounter).data.next - 1
        // A walk-in has no slot document, so it must not claim one.
        && !exists(slotPathFor(c, request.resource.data));
```

`slotId` stays required by `validBooking` (the shape check), and for a walk-in the app writes the
current minute in the same `YYYY-MM-DDTHH:MM` form. No slot document is created or locked.

## What this does not change

- Patients still cannot write anything with `source == 'clinic'`: that rule demands `staff(c)`.
- Patients still cannot create a booking without a slot: the patient rule is untouched apart from
  the `source == 'platform'` line.
- Old bookings without `source` read as platform bookings, because everything before this feature
  came through the directory.

## Proof after publishing

1. As the clinic owner: create a `clinic` booking with no slot → accepted, appears in the queue.
2. As a signed-in patient: try the same write → refused.
3. As a signed-in patient: book normally → accepted, and it carries `source: 'platform'`.


## Published (27 Dec 2026, 12:09 AM)

The console history shows the publish at Today · 12:09 AM, with the previous version at Yesterday ·
11:00 PM one click away for rollback.

The tolerant variant is the one that shipped: a patient booking with no `source` at all is still
accepted; only an explicit `source == 'platform'` is required when the field is present, and
`source == 'clinic'` can never come from a patient because that rule demands `staff(c)`.

Rollback, if needed: delete the `'source'` line and the `(!('source' in d) || ...)` check from
`validBooking`, delete the guard line at the end of the patient create rule, and delete the whole
walk-in create rule. Everything else is untouched.


## Second publish, 27 Dec 2026, 2:09 PM — doctor no-show

One line added inside the doctor branch of `allow update` on `match /clinics/{c}/bookings/{id}`:

```
            || (resource.data.status == 'arrived' && request.resource.data.status == 'no-show')
```

Still behind `role(c, 'doctor')` and the unchanged turn; no other transition opened.

Published 27 Dec 2026, 2:09 PM (console history: newest entry «Today • 2:09 PM», previous
version «Today • 12:09 AM» one click away). Rollback: delete that one line.
