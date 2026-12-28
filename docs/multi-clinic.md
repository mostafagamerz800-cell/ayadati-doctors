# Multi-clinic: what actually blocks a second clinic today

Read from the deployed bundle (`assets/app-7d6550878e.js`) and the published rules
(`docs/rules/after-2026-12-28.rules`). No code changed for this note.

## The three things the request named

1. **The clinic id built from the uid.** Real, but not a blocker. Onboarding builds
   `clinic-<uid.slice(0,10).toLowerCase()>`; if that document already exists it falls back to
   `clinic-<autoId>`. So the first clinic is predictable and a second one gets a random id, which
   `validId` accepts. Nothing in the rules ties a clinic id to its owner.

2. **The creation rule.** Not a blocker either. `allow create` on `clinics/{c}` asks only for a
   verified caller, `ownerUid == request.auth.uid`, status in active/pending, a valid clinic shape
   and a valid phone. It says nothing about how many clinics one owner may have. A doctor can
   already own two clinics through the API today.

3. **The members row.** Per clinic, not per doctor: `clinics/{c}/members/{uid}` carries
   `{role}`. Two clinics means two member rows, which is what the rule expects. Not a blocker.

## The actual blocker: one pointer

`users/{uid}` holds `{clinicId, role, updatedAt}` and `validPointer` allows exactly one
`clinicId`. Every clinic screen resolves through it, in this order: a role-based lookup, then
`users/{uid}.clinicId`, then a localStorage key, then a built-in default. So the app can only ever
be "in" one clinic, and a doctor who owns two would see one of them.

Two consequences:

- The onboarding path returns the clinic it finds rather than offering a second one, so there is
  no way to create the second clinic from the UI even though the rules allow it.
- The clinic accounting screen reads the same pointer, so a per-clinic ledger is fine, but a
  doctor with two clinics has no place that adds them up.

## A second, separate gap worth naming

The pointer rule only accepts `role == 'doctor'` when the clinic's `ownerUid` is the caller. So a
doctor who is *hired* at someone else's clinic (a member row, not an owner) cannot set the pointer
to that clinic at all. Multi-clinic for an owner is one problem; multi-clinic for a doctor who
works in two places is a different one, and it needs the rule to accept a clinic where the caller
holds a doctor membership, not only ownership.

## Smallest change that does not break the single-clinic case

1. Keep `users/{uid}.clinicId` as the *active* clinic. The shape stays `{clinicId, role, updatedAt}`
   and the rules keep validating it. Nothing in the rules has to change for an owner.
2. In the app, list the clinics the caller owns (the `clinics` list rule already allows a query
   filtered by `ownerUid == uid`) and, when there is more than one, show a switcher that rewrites
   `users/{uid}.clinicId` and the localStorage key. Single-clinic accounts never see the switcher.
3. Onboarding: when a clinic already exists, offer "add another clinic" instead of returning the
   existing one. The id fallback is already there.
4. Accounting: one screen per active clinic (unchanged), plus a total row that sums the clinics the
   caller owns. That is the «محاسبة العيادات» screen.
5. Only if hired-doctor multi-clinic is wanted: widen the pointer rule to accept a clinic where
   `clinics/{c}/members/{uid}.role == 'doctor'`. That is a separate decision, and it changes who can
   point at a clinic, so it should be its own step.
