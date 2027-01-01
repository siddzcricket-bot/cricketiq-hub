// Keep error messages actionable without exposing raw authentication internals.
export function guestAuthMessage(error: { code?: string; status?: number; message?: string }): string {
  switch (error.code) {
    case 'anonymous_provider_disabled':
      return 'Guest access is currently disabled on CricketIQ. Please try again once guest access is restored.'
    case 'captcha_failed':
      return 'Guest verification could not be completed. Please contact CricketIQ support.'
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Too many guest session requests. Please wait a few minutes and try again.'
    case 'unexpected_failure':
      return 'CricketIQ could not create your guest profile. Please try again later.'
    default:
      if (/anonymous sign.ins (?:are|is) disabled|anonymous provider (?:is )?disabled/i.test(error.message ?? '')) {
        return 'Guest access is currently disabled on CricketIQ. Please try again once guest access is restored.'
      }
      if (error.status === 429) return 'Too many guest session requests. Please wait a few minutes and try again.'
      if (!error.code && /fetch|network|offline|connection/i.test(error.message ?? '')) {
        return 'Unable to connect to CricketIQ. Check your internet connection and try again.'
      }
      return 'Unable to start a guest session. Please try again or contact CricketIQ support.'
  }
}
