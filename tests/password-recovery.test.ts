import test from 'node:test'
import assert from 'node:assert/strict'
import {
  RECOVERY_SECONDS,
  recoveryBinding,
  recoveryCode,
  recoveryEmail,
  recoveryOrigin,
  siteAuthCallback,
  validRecoveryBinding,
  validateNewPassword,
} from '../features/auth/recovery.ts'

test('recovery accepts only the configured HTTPS origin or local development HTTP', () => {
  assert.equal(recoveryOrigin('https://cricketiq.example/'), 'https://cricketiq.example')
  assert.equal(recoveryOrigin('http://localhost:3000'), 'http://localhost:3000')
  for (const bad of [
    'http://cricketiq.example',
    'https://user@example.com',
    'https://example.com/other',
    'https://example.com/?next=secret',
    'javascript:alert(1)',
  ]) {
    assert.throws(() => recoveryOrigin(bad))
  }
})

test('email is validated and whitespace trimmed', () => {
  assert.equal(recoveryEmail(' test@example.com '), 'test@example.com')
  for (const bad of ['', 'no-at-symbol', 'one two@example.com', 'x@', 'x@y', null])
    assert.equal(recoveryEmail(bad), null)
})

test('new password must be long enough, no more than 72 bytes, and match confirmation', () => {
  assert.match(validateNewPassword('short', 'short')!, /8 characters/)
  assert.match(validateNewPassword('newpass123', 'wrongpass123')!, /do not match/)
  assert.match(validateNewPassword('é'.repeat(37), 'é'.repeat(37))!, /72 bytes/)
  assert.equal(validateNewPassword('correct horse 123', 'correct horse 123'), null)
  // Password whitespace is intentional; do not trim it before updating.
  assert.match(validateNewPassword(' password1', 'password1')!, /do not match/)
})

test('only well-formed single code and optional PKCE flow ID are accepted; redirect is not returned', () => {
  assert.deepEqual(recoveryCode(new URLSearchParams('code=abc-123&next=https://evil.invalid')), {
    code: 'abc-123',
  })
  assert.deepEqual(recoveryCode(new URLSearchParams('code=abc&sb_flow_id=0123456789abcdef')), {
    code: 'abc',
    flowId: '0123456789abcdef',
  })
  for (const bad of [
    '',
    'code=',
    'code=a&code=b',
    'code=abc&error=access_denied',
    'code=a%20b',
    'code=abc&sb_flow_id=evil!',
    'code=abc&sb_flow_id=0123456789abcdef&sb_flow_id=0123456789abcdef',
  ]) {
    assert.equal(recoveryCode(new URLSearchParams(bad)), null)
  }
})

test('recovery marker expires and is bound to the verified user and specific session', () => {
  const identity = { sub: 'user-1', session_id: 'session-1' },
    now = 1700000000000
  const marker = recoveryBinding(identity, now)
  assert.equal(validRecoveryBinding(marker, identity, now), true)
  assert.equal(validRecoveryBinding(marker, { ...identity, sub: 'user-2' }, now), false)
  assert.equal(validRecoveryBinding(marker, { ...identity, session_id: 'later-login' }, now), false)
  assert.equal(validRecoveryBinding(marker, identity, now + RECOVERY_SECONDS * 1000), false)
  assert.equal(validRecoveryBinding('garbage', identity, now), false)
  assert.equal(validRecoveryBinding(undefined, identity, now), false)
  assert.equal(validRecoveryBinding(marker, { sub: '', session_id: '' }, now), false)
})

test('Site URL fallback forwards only validated auth parameters to the configured callback', () => {
  const site = 'http://localhost:3000'
  assert.equal(siteAuthCallback(new URLSearchParams('search=cricket'), site), null)
  assert.equal(
    siteAuthCallback(
      new URLSearchParams(
        'code=abc&sb_flow_id=0123456789abcdef&next=https://evil.invalid&source=other',
      ),
      site,
    )?.href,
    site + '/auth/recovery?source=site&code=abc&sb_flow_id=0123456789abcdef',
  )
  for (const invalid of ['code=', 'code=a&code=b', 'code=abc&error=access_denied']) {
    assert.equal(
      siteAuthCallback(new URLSearchParams(invalid), site)?.href,
      site + '/auth/recovery?source=site',
    )
  }
})
