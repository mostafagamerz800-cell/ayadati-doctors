# Rules change needed: a walk-in patient's own identity

Status: **not published.** Prepared 29 Dec 2026, 12:03. Nothing in the app depends on it yet; the
current build records the phone on the patient's file row and keys that file per booking.

## Why

A booking the clinic adds carries no patient identity. The rules pin two things that stop one:

1. `validBooking()` lists the booking's exact fields with `hasOnly([...])`, and that list has no
   `patientUid` and no `phone`. Writing either is refused.
2. The walk-in create rule requires `request.resource.data.createdBy == request.auth.uid`, so the
   patient's id cannot be carried in `createdBy` either. (Tried on the live site: adding a patient
   failed with "Missing or insufficient permissions" until it was reverted.)

Consequence today: each walk-in gets a file of its own (`clinic-<bookingId>`) holding the name and
mobile, but a returning patient starts a new file, so visits do not accumulate and a reminder cannot
address the person across bookings.

## The change

In `validBooking()`, add the two fields to the allowed list and validate them:

```
   d.keys().hasOnly(['id', 'name', 'type', 'date', 'note', 'status', 'turn',
                     'createdBy', 'createdAt', 'updatedAt', 'lastActor', 'slotId', 'slotAt', 'clinicId',
                     'doctorId', 'doctorName',
+                    'patientUid', 'phone',
                     'pricePiastres', ...
```

and after the `doctorName` check:

```
     && (!('patientUid' in d) || (d.patientUid is string && d.patientUid.size() > 0 && d.patientUid.size() <= 128))
     && (!('phone' in d) || (d.phone is string && d.phone.size() >= 8 && d.phone.size() <= 20))
```

In the walk-in create rule, keep `createdBy == request.auth.uid` and require the patient id:

```
       && request.resource.data.source == 'clinic'
       && request.resource.data.patientUid is string
       && request.resource.data.patientUid.size() > 0
       && request.resource.data.patientUid.size() <= 128
```

## Then in the app

- `wID` writes `patientUid` (a per-patient id, e.g. `clinic-<clinic>-<digits of the phone>`) and `phone`.
- The patient file is keyed by `patientUid`, so visits accumulate per person.
- `pfExamOpen` and the «الملف» button prefer `patientUid` (they already do), then `createdBy`.

## How to publish it

The console's Rules tab is a CodeMirror editor with virtualised rendering; its text cannot be set or
read programmatically from here, and the rules REST endpoint needs a credential this agent does not
hold. So this one needs either the user pasting it in the console, or a credential for
`firebaserules.googleapis.com`. After publishing, verify by reloading the editor and hashing the text,
then run the proof: add a walk-in with a phone, add a second one with the same phone, and confirm both
bookings carry the same `patientUid` and one file.
