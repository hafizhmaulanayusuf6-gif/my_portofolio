import assert from 'node:assert/strict';
import { safeExternalUrl } from '../app/utils/safeUrl.js';
import { checkRateLimit, clearRateLimit, recordFailedAttempt } from '../server/utils/rateLimit.js';

// URL sanitizer checks
assert.equal(safeExternalUrl('https://github.com/hafizhmaulanayusuf6-gif'), 'https://github.com/hafizhmaulanayusuf6-gif');
assert.equal(safeExternalUrl('http://example.com/demo'), 'http://example.com/demo');
assert.equal(safeExternalUrl('/images/projects/tracker-io.png'), '/images/projects/tracker-io.png');
assert.equal(safeExternalUrl('//evil.example/payload'), null);
assert.equal(safeExternalUrl('javascript:alert(1)'), null);
assert.equal(safeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
assert.equal(safeExternalUrl(''), null);

// Rate limiter checks
const key = 'test:127.0.0.1';
clearRateLimit(key);
const base = 1_700_000_000_000;
assert.equal(checkRateLimit(key, { maxAttempts: 3, windowMs: 60_000, now: base }).allowed, true);
recordFailedAttempt(key, { windowMs: 60_000, now: base + 1000 });
recordFailedAttempt(key, { windowMs: 60_000, now: base + 2000 });
recordFailedAttempt(key, { windowMs: 60_000, now: base + 3000 });
const blocked = checkRateLimit(key, { maxAttempts: 3, windowMs: 60_000, now: base + 4000 });
assert.equal(blocked.allowed, false);
assert.ok(blocked.retryAfterSeconds > 0);
assert.equal(checkRateLimit(key, { maxAttempts: 3, windowMs: 60_000, now: base + 65_000 }).allowed, true);
clearRateLimit(key);

console.log('Security self-check passed (safeExternalUrl + rateLimit).');
