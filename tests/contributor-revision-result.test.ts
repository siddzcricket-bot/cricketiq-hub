import test from 'node:test'
import assert from 'node:assert/strict'
import { revisionErrorMessage, SAVE_FAILED } from '../features/contributor/revision-result.ts'

test('article validation errors produce actionable, professional feedback', () => {
  assert.match(revisionErrorMessage({ code: 'P0001', message: 'Admin required' }), /Only administrators/)
  assert.match(revisionErrorMessage({ code: 'P0001', message: 'Complete the title, slug and article body before publishing' }), /Before publishing/)
  assert.match(revisionErrorMessage({ code: 'P0001', message: 'Submission changed; reload before saving' }), /Copy any unsaved edits/)
  assert.match(revisionErrorMessage({ code: '23505', message: 'duplicate key' }), /unique slug/)
  assert.match(revisionErrorMessage({ code: 'PGRST202', message: 'function not found' }), /database update/)
})
test('unexpected backend messages are not exposed to the browser', () => {
  assert.equal(revisionErrorMessage({ code: '22000', message: 'private database detail' }), SAVE_FAILED)
  assert.equal(revisionErrorMessage({ code: 'P0001', message: 'constructor' }), SAVE_FAILED)
})
