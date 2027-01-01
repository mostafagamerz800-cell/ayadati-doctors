#!/bin/sh
# Deploy the same build to both Pages sites so they cannot drift:
#   ayadatihalan.com         -> mostafagamerz800-cell/ayadati-preview  (patients, directory)
#   doctors.ayadatihalan.com -> mostafagamerz800-cell/ayadati-doctors  (doctor portal entry)
# The only per-site difference is CNAME, which this script sets for each repo and restores.
set -e
MSG="${1:-deploy}"
TOKEN=$(git remote get-url origin | sed 's|https://x-access-token:\([^@]*\)@.*|\1|')
DOCTORS="https://x-access-token:$TOKEN@github.com/mostafagamerz800-cell/ayadati-doctors.git"

printf 'ayadatihalan.com' > CNAME
git add -A
git commit -m "$MSG" || true
git push origin main

printf 'doctors.ayadatihalan.com' > CNAME
git add CNAME
git commit -m "doctors: CNAME for this host" >/dev/null
git push "$DOCTORS" main
git reset --hard HEAD~1 >/dev/null
printf 'ayadatihalan.com' > CNAME
git add CNAME 2>/dev/null || true

echo "both sites updated: ayadatihalan.com and doctors.ayadatihalan.com"
