# Rules change for the patient reschedule

Date: 2026-12-29 (early). Deployed ruleset read out of the Firebase console Rules editor
(CodeMirror 6 instance, `.cm-content` -> `cmView.view.state.doc`).

- Before: 90,251 chars, sha256
  `89b3428f4b93146e217da3535a89769db8b5488480c426276d321d14ae1b8c96` (the revision published
  earlier the same evening).
- After: 91,321 chars, sha256
  `3461c8385c1a30936998eb947f83ab65fe9f08f94450634cf8595361718542ba`.

## What the deployed rule said (clinics/{c}/bookings/{id}, allow update)

Two pins applied to every actor, so no one - not even an admin - could move a booking's slot:

```
&& request.resource.data.slotAt == resource.data.slotAt
&& request.resource.data.slotId == resource.data.slotId
```

The status branches below them list patient cancel, reception, doctor, examinedAt and admin. A
move fits none of them, and the pins would have refused it anyway. That is exactly what the
live 403 measured earlier.

## What replaced the pins

```
// The slot is pinned for everyone except the booking's own patient, who may move
// their own confirmed booking to another open slot: same status, same turn, a future
// time, and the new slot lock must already belong to this booking in the same write.
&& (
  (request.resource.data.slotAt == resource.data.slotAt
    && request.resource.data.slotId == resource.data.slotId)
  || (resource.data.createdBy == request.auth.uid
    && resource.data.status == 'confirmed'
    && request.resource.data.status == 'confirmed'
    && request.resource.data.turn == resource.data.turn
    && resource.data.slotAt > request.time.toMillis()
    && request.resource.data.slotAt > request.time.toMillis()
    && request.resource.data.slotId != resource.data.slotId
    && request.resource.data.date is string
    && request.resource.data.slotId.matches(request.resource.data.date + 'T.*')
    && getAfter(slotPathFor(c, request.resource.data)).data.bookingId == id
    && getAfter(slotPathFor(c, request.resource.data)).data.slotAt == request.resource.data.slotAt)
)
```

Who gains what: only the booking's own patient (createdBy == their uid), only on a booking that
is `confirmed` before and after, only to a future slot, only with the turn unchanged, and only
when the new slot lock already names this booking in the same write. Everything else in the
update rule is untouched: createdBy, createdAt, the price and commission pins, the history
requirement, the status branches, and the admin/staff paths.

Known nuance, deliberate: because the status branches and this slot branch are independent, a
patient's own cancel could now also carry a slot change in one write. The client never does
that; it is not a widening for anyone else.

## Client shape this implies (for the UI work)

One `documents:commit` with:
1. delete `clinics/{c}/slots/{doctorId}__{oldSlotId}`
2. create `clinics/{c}/slots/{doctorId}__{newSlotId}` with `{bookingId, slotAt, createdAt, doctorId, slotId}`
3. update the booking with `slotId`, `slotAt`, `date`, `updatedAt`, `lastActor`
4. create `clinics/{c}/bookings/{id}/history/{updatedAt}` with `{at, actor, actorRole, from, to, turn}`
   - the update rule refuses any update without this history entry.
