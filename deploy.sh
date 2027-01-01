#!/bin/sh
# Deploy the same build to both Pages sites, so they can never drift.
#   ayadatihalan.com        -> mostafagamerz800-cell/ayadati-preview  (patients, directory)
#   doctors.ayadatihalan.com -> mostafagamerz800-cell/ayadati-doctors (doctor portal entry)
# Usage: ./deploy.sh "commit message"
set -e
MSG="${1:-deploy}"
git add -A
git commit -m "$MSG" || true
git push origin main
TOKEN=$(git remote get-url origin | sed 's|https://x-access-token:\([^@]*\)@.*|\1|')
git push "https://x-access-token:$TOKEN@github.com/mostafagamerz800-cell/ayadati-doctors.git" main
echo "both sites updated: ayadatihalan.com and doctors.ayadatihalan.com"
