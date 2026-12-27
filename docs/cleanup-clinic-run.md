# Test clinic run — deletion list, written before the run starts

Every item below is created by the run and must be gone by its end. If the window closes early, delete
in this order and report exactly what was left.

Account used to create: mostafagamerz800+qa-reuse (uid HOcHhhzar4YWoclQHOfaMNQBUdv1).
Clinic id is derived from that uid: `clinic-hochhhzar4`.

1. The clinic document `clinics/clinic-hochhhzar4` — deleting it cascades its bookings, slots, doctors,
   members, patients, content, meta and media subcollections.
2. `clinicCounters/clinic-hochhhzar4` — top level, NOT cascaded.
3. `clinicDirectory/clinic-hochhhzar4` — written by approval, NOT cascaded.
4. `doctorDirectory/clinic-hochhhzar4__<doctorUid>` — written by approval, NOT cascaded.
5. `alerts/<bookingId>` and `reminders/<bookingId>` for every booking created in the run — top level,
   NOT cascaded. A platform booking writes both; a walk-in writes neither.
6. `opsBookings/<clinicId>__<bookingId>` for every platform booking — top level, NOT cascaded.
7. Uploaded images: `clinics/clinic-hochhhzar4/media/*` (cascaded with the clinic) and anything written
   to Storage for the clinic photo or the doctor avatar.
8. `users/HOcHhhzar4YWoclQHOfaMNQBUdv1` back to baseline: role "patient", clinicId "".

Baseline to read back afterwards:
- clinics: clinic-4rot386rvs, clinic-f84r64g0eq
- clinicDirectory: clinic-f84r64g0eq only
- doctorDirectory: clinic-f84r64g0eq__f84r64g0eqVSz3bNirgAYEnt7fr1 only
- clinicCounters: clinic-2y8ukyywdn, clinic-usa0xdgsg0
- opsBookings: three rows for clinic-2y8ukyywdn / clinic-usa0xdgsg0
- alerts: 6 rows, reminders: 2 rows, none of them mine

Order of work: create clinic as +qa-reuse, add reception staff and the walk-in, approve from the admin
config, back to +qa-reuse for the patient booking and marking both visits attended, shoot, then clean
up and read back. The admin config is opened for the approval only and released before the cleanup.
