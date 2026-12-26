# Password recovery setup and QA

## Supabase setup (once per environment)

The app uses the existing Supabase Auth project, built-in reset-password email, and cookie-backed PKCE client. No SQL migration or additional npm dependency is required.

1. Configure `NEXT_PUBLIC_SITE_URL` in the deployment's environment settings as the actual origin (for example, `https://your-cricketiq-domain.com`). For local development the existing default is `http://localhost:3000`. If developing on another host/port, set it explicitly in `.env.local`.
2. In the Supabase dashboard, open **Authentication → URL Configuration → Redirect URLs** and add the exact URLs:
   - `http://localhost:3000/auth/recovery` for the default local environment.
   - `https://YOUR-ACTUAL-DOMAIN/auth/recovery` for production, replacing the placeholder.
3. Set **Site URL** to the real application origin. The reset flow uses the **Reset password** email template's normal `{{ .ConfirmationURL }}` link. If you previously customized this template, retain that generated confirmation link.
4. Make sure recovery email sending is enabled and SMTP is configured for the intended recipients. Supabase's default email service is limited to project team email addresses and has rate limitations; configure custom SMTP for ordinary users.
5. Restart the development server or redeploy after changing environment variables.

### If the reset email opens the homepage with a code

Supabase may fall back to the Site URL if the requested redirect is not allowed. The app now forwards root-level authentication codes to its own callback before rendering the homepage. Only a verified recovery exchange opens the password reset form; a normal confirmation exchange returns to the homepage. The callback removes the code from the final URL. Still configure the exact allowed callback above, then request a fresh email if a previous link was already opened or expired.

Do not use an unrestricted redirect wildcard in production. The default PKCE flow needs the browser/cookie context from which the reset was requested, so open the link in that same browser (not a different device/incognito window). The app never stores passwords or raw email recovery codes in its database. The callback exchanges the one-time code for a Supabase session; the short-lived HttpOnly marker additionally binds the reset UI to the verified session for 15 minutes. The app asks Supabase to revoke other refresh sessions after changing a password; already-issued access tokens are subject to Supabase's expiry behavior.

## Manual QA checklist

- Go to `/login` and click **Forgot password?**.
- Submit a valid registered email. Verify the neutral success message and recovery email containing the allowed callback.
- Submit an unregistered email. The visible message must be the same.
- Open the link using the original browser. It should take you to `/reset-password` and no longer show a code in the URL.
- Verify the Site URL fallback (`/?code=...`) also reaches the reset form when the same browser has a valid recovery code and verifier. The ordinary homepage and account confirmation should remain usable.
- Attempt a password under eight characters, mismatched confirmation, and the existing password. No password should be updated.
- Set a valid new password. Verify the login success message, old password rejected and new password accepted.
- Reopen the consumed link or visit `/reset-password` without a verified recovery session. Verify the link-required message and request-new-link option.
- Attempt the link in another browser without the verifier, and with an expired/invalid code. Confirm the safe error screen.
- Verify login, sign-up, sign-out and existing page access remain intact.
- Confirm the red/green messages, keyboard focus and password visibility toggle in both light and dark modes and on mobile.

Automated validation: `node --experimental-strip-types --test tests/*.test.ts`, `npm run lint -- --quiet`, `npx tsc --noEmit`, and `npm run build`. For a local HTTP integration test against a mock Supabase service, stop the running dev server, then run `node tests/password-recovery.integration.mjs` (port 38218 must be free).

References: [Supabase password-based auth](https://supabase.com/docs/guides/auth/passwords), [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow).
