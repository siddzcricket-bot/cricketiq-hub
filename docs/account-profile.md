# Account details and email changes

Install the new phone validation dependency with `npm install`. The selected
country determines the calling code and the server validates the entire number
against that country's numbering plan. Phone numbers remain optional and are
stored in international format in the authenticated user's private metadata.
This is format validation; the application does not send phone OTPs.

Existing users can complete or correct their personal details on My profile.
No database migration is required for this account update.

## Supabase configuration before deployment

- Authentication > Sign In / Providers > Email: enable Confirm email and Secure email change.
- Authentication > URL Configuration: allowlist the deployed origin followed
  by `/auth/email-change` (and the localhost URL for local development).
- Ensure NEXT_PUBLIC_SITE_URL matches the site where the request is made.
- Keep the default Confirm email change template with the Supabase confirmation link.
- Ensure the configured email service can deliver authentication emails to users.

The app checks that automatic email confirmation is disabled before starting
the change. The user must supply their current password and confirm the new
address through Supabase. With Secure email change enabled, both the original
and new email must be confirmed. Open the links in the same browser that
requested the change. The user's ID, roles, and linked content are retained.
