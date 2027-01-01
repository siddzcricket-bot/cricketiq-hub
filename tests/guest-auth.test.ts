import { test } from 'node:test'
import assert from 'node:assert/strict'
import { guestAuthMessage } from '../lib/guest-auth.ts'

test('guest authentication explains disabled anonymous sign-ins', () => {
  assert.match(guestAuthMessage({code:'anonymous_provider_disabled'}), /disabled/)
  assert.match(guestAuthMessage({message:'Anonymous sign-ins are disabled'}), /disabled/)
})
test('guest authentication distinguishes verification, limits and connectivity', () => {
  assert.match(guestAuthMessage({code:'captcha_failed'}), /verification/)
  assert.match(guestAuthMessage({status:429}), /Too many/)
  assert.match(guestAuthMessage({message:'Failed to fetch'}), /internet connection/)
})
test('guest authentication does not expose unexpected internals', () => {
  assert.doesNotMatch(guestAuthMessage({message:'sensitive detail'}), /sensitive detail/)
})
