export type SaveMode = 'draft' | 'submit' | 'publish'

export type RevisionResult =
  | { ok: true; id: number; version: number; status: string; slug?: string }
  | { ok: false; message: string }

export const SAVE_FAILED = 'We couldn’t save the article. Keep this editor open and try again.'

// Only return known validation errors. Unexpected database details stay in logs.
const validationMessages: Record<string, string> = {
  'Contributor access required': 'Your contributor access is no longer active.',
  'Admin required': 'Only administrators can publish directly.',
  'Invalid article content': 'The article content is invalid or too large.',
  'Article fields exceed limits': 'Check the article length and field limits (including a maximum of 30 tags).',
  'Invalid format': 'Choose a valid cricket format.',
  'Use an HTTPS cover image': 'Use a valid HTTPS cover image URL.',
  'Unknown tag': 'One of the selected tags is no longer available. Review your tags.',
  'Unknown category': 'The selected category is no longer available.',
  'Complete your public author profile, title, slug and article body before submitting':
    'Before submitting, complete your public author profile, title, URL slug and article body (at least 20 characters).',
  'Complete the title, slug and article body before publishing':
    'Before publishing, enter a title, a valid URL slug and an article body of at least 20 characters.',
  'Submission not found': 'This article draft is unavailable.',
  'Submission changed; reload before saving':
    'This article was changed in another session. Copy any unsaved edits before refreshing the page.',
  'Article is locked during review': 'This article is under review and cannot be edited.',
  'Article slug is already in use': 'This URL slug is already in use. Choose a unique slug.',
  'Published article slug cannot change': 'The URL slug of an existing published article cannot be changed.',
  'Published article no longer belongs to this author': 'This article is no longer assigned to your account.',
}

export function revisionErrorMessage(error: { code?: string; message: string }) {
  if (error.code === 'P0001' && Object.hasOwn(validationMessages, error.message)) {
    return validationMessages[error.message]
  }
  if (error.code === '23505') return validationMessages['Article slug is already in use']
  if (error.code === '42501') return 'You do not have permission to perform this action.'
  if (error.code === 'PGRST202') return 'The article service needs a database update. Please contact an administrator.'
  return SAVE_FAILED
}
