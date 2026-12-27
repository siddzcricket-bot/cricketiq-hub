import test from 'node:test'
import assert from 'node:assert/strict'
import { profileValue, readProfile } from '../features/auth/profile.ts'
import { safeRoomReturn } from '../features/auth/room-return.ts'

test('registration keeps private details separate from account permissions', () => {
  const form = new FormData()
  form.set('first_name', '  सिद्धार्थ ')
  form.set('last_name', 'Shelke')
  form.set('country', 'India')
  form.set('role', 'admin')
  assert.deepEqual(readProfile(form).data, {
    first_name: 'सिद्धार्थ',
    last_name: 'Shelke',
    country: 'India',
    phone_number: '',
  })
  form.set('phone_number', '+91 98765 43210')
  assert.equal(readProfile(form).data?.phone_number, '+919876543210')
  form.set('phone_number', 'invalid')
  assert.ok(readProfile(form).error)
  form.delete('phone_number')
  for (const key of ['country', 'first_name', 'last_name']) {
    const saved = form.get(key)!
    form.set(key, '   ')
    assert.ok(readProfile(form).error)
    form.set(key, saved)
  }
})

test('profile handles missing metadata and permits only a local return path', () => {
  assert.equal(profileValue(undefined), '')
  assert.equal(profileValue({}), '')
  assert.equal(safeRoomReturn('/profile'), '/profile')
  assert.equal(safeRoomReturn('//other.example/profile'), '/')
})
