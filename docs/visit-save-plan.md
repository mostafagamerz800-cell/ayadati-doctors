# «تم الكشف» must open the visit — plan

## What is proven on live (27 Dec 2026, throwaway clinic, two bookings)

- Row «وصل»: confirmed → arrived, history entry, survives reload.
- Row «بدأ الكشف»: arrived → in-consult, exam room picks the patient up.
- Room «إنهاء الكشف»: in-consult → done, room freed, counters move.
- Row «استدعاء التالي»: calls the next turn into the room, in-consult, queueState.currentInConsult moves.
- «تم الكشف» (row): only a billing/visit event. The booking ends with status `done`, two history entries,
  and nothing else — no `examinedAt`, no diagnosis, no prescription, no file document.

## The machinery already exists, it is just not wired to the button

`pfSave()` (in `index.html`) already does the whole clinical save:

1. `clinics/{c}/files/{fileId}` — creates the patient file if it does not exist.
2. `clinics/{c}/files/{fileId}/visits/{vid}` — `{id, at, diagnosis, notes, rx, bookingId, followUpDays?, createdAt, updatedAt, createdBy}`.
3. `users/{fileId}/prescriptions/{bookingId || vid}` — `{id, at, rx, diagnosis, clinicId, clinicName, doctorName, visitId, patientUid, createdAt}`.
4. Follow-up reminders (`reminders/{pfFuId}`, `pfWriteFuRow`).

It is driven by `pfOpenState`, and the entry point is:

```
async function pfOpen(c, fileId, seed)   // seed: {bookingId, name, phone}
```

The form fields are `#pf-dx`, `#pf-notes`, `#pf-rx`, `#pf-fu`, the save button is `#pf-save`,
and `pfSave()` refuses an empty visit with «اكتب التشخيص أو الملاحظات أو الوصفة قبل الحفظ.»

## Where the button goes today

In the doctor view (component `XL`):

```
onFinish:   e => void ue(() => aD(e))                    // room «إنهاء الكشف»
onExamined: e => void ue(() => QE(e, {type: 'examined'})) // row «تم الكشف» — billing event only
```

`QE(..., {type: 'examined'})` is what moves the money side (enables the patient's rating and the cash line).
It is not the clinical save and was never meant to be.

## The change

Row «تم الكشف» should do both, in this order:

1. Open the patient file for that booking: `pfOpen(clinicId, booking.createdBy, {bookingId: booking.id, name: booking.name})`.
   `pfSave()` creates the file if it is missing, so a first-time patient is handled on the way in.
2. When the visit is saved, record the examined event (`QE(id, {type: 'examined'})`) so the room, the counters
   and the cash line stay as they are today.

Rules side: `clinics/{c}/files/{id}` and `/visits/{vid}` are written by the doctor through `pfWrite`, which the
existing «الملف» flow already uses on live, so no rules change is expected. Confirm before relying on it.

## Proof to run (next run, one throwaway clinic, deleted in the same run)

1. Create the clinic, add a walk-in booking (the batch now works after the counter fix).
2. Press «تم الكشف» on that row: the visit form opens, prefilled with the patient.
3. Type a diagnosis, a note and a prescription, press save.
4. Reload, reopen the file: the visit is listed with its diagnosis, note and prescription.
5. Read back `users/{uid}/prescriptions/{bookingId}` for the same patient: the prescription is there.
6. Delete the clinic and its subcollections.
