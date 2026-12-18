#!/usr/bin/env bash
# Checks the Docker image (#75): it serves the site with the headers of
# deploy/headers.ts, holds no node_modules and no sharp/libvips files, and
# passes the security end-to-end test. Builds the image unless IMAGE is set.
#
#   scripts/docker-check.sh            build painfold:check and test it
#   IMAGE=painfold:check scripts/docker-check.sh   test an existing image
set -euo pipefail
IMAGE="${IMAGE:-}"
PORT="${PORT:-8089}"
if [ -z "$IMAGE" ]; then
  IMAGE=painfold:check
  docker build -t "$IMAGE" .
fi

echo "Files the image must not hold:"
LEFTOVERS=$(docker run --rm --entrypoint sh "$IMAGE" -c 'find / -path /proc -prune -o \( -name node_modules -o -name "*libvips*" -o -name sharp \) -print 2>/dev/null | head -n 5')
if [ -n "$LEFTOVERS" ]; then echo "$LEFTOVERS"; echo "The image holds files it must not."; exit 1; fi
echo "  none"

ID=$(docker run -d --rm -p "$PORT:8080" "$IMAGE")
trap 'docker stop "$ID" > /dev/null' EXIT
for i in $(seq 1 30); do curl -fs "http://localhost:$PORT/" > /dev/null 2>&1 && break; sleep 1; done

echo "Headers of / against deploy/headers.ts:"
node --input-type=module -e "
import { headersFor } from './deploy/headers.ts'
const response = await fetch('http://localhost:$PORT/')
const expected = headersFor('/')
let failed = 0
for (const [name, value] of Object.entries(expected)) {
  const got = response.headers.get(name)
  if (got !== value) { console.log('  ' + name + ': expected ' + JSON.stringify(value) + ', got ' + JSON.stringify(got)); failed++ }
}
console.log(failed === 0 ? '  all ' + Object.keys(expected).length + ' headers match' : '  ' + failed + ' differ')
process.exit(failed === 0 ? 0 : 1)
"

echo "Security end-to-end test against the container:"
PAINFOLD_URL="http://localhost:$PORT" npx playwright test tests/e2e/security.spec.ts --reporter=line
