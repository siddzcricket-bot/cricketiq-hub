// Runtime integration test using the real Next.js server and Supabase SSR SDK,
// with an in-memory mock Auth provider. No email, real accounts or live data.
import http from 'node:http'
import { createHash, createHmac } from 'node:crypto'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'recovery@example.test',
  email_confirmed_at: '2025-01-01T00:00:00.000Z',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: {},
  created_at: '2025-01-01T00:00:00.000Z',
}
const encode = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')
let password = 'OldPassword1!',
  challenge = '',
  used = false,
  updated = 0,
  logout = 0,
  redirectTo = '',
  signupChallenge = '',
  signupUsed = false
const session = () => {
  const now = Math.floor(Date.now() / 1000),
    header = encode({ alg: 'HS256', typ: 'JWT' })
  const payload = encode({
    iss: 'mock',
    sub: user.id,
    aud: 'authenticated',
    role: 'authenticated',
    iat: now,
    exp: now + 3600,
    session_id: '22222222-2222-4222-8222-222222222222',
    aal: 'aal1',
  })
  const access_token =
    header +
    '.' +
    payload +
    '.' +
    createHmac('sha256', 'mock secret')
      .update(header + '.' + payload)
      .digest('base64url')
  return {
    access_token,
    refresh_token: 'mock-refresh',
    token_type: 'bearer',
    expires_in: 3600,
    user,
  }
}
const mock = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  let body = ''
  for await (const chunk of req) body += chunk
  const p = body ? JSON.parse(body) : {}
  const json = (status, value) => {
    res.writeHead(status, {
      'content-type': 'application/json',
      'x-supabase-api-version': '2024-01-01',
    })
    res.end(JSON.stringify(value))
  }
  if (url.pathname === '/auth/v1/recover') {
    redirectTo = url.searchParams.get('redirect_to')
    // Simulate no email for unknown accounts but the same API result.
    if (p.email === user.email) {
      challenge = p.code_challenge
      used = false
    }
    return json(200, {})
  }
  if (url.pathname === '/auth/v1/signup') {
    signupChallenge = p.code_challenge
    signupUsed = false
    return json(200, { user })
  }
  if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'pkce') {
    if (p.auth_code === 'valid-signup-code') {
      if (
        signupUsed ||
        !signupChallenge ||
        !p.code_verifier ||
        createHash('sha256').update(p.code_verifier).digest('base64url') !== signupChallenge
      )
        return json(400, { code: 'flow_state_not_found', msg: 'Invalid code or proof' })
      signupUsed = true
      return json(200, session())
    }
    if (
      used ||
      p.auth_code !== 'valid-recovery-code' ||
      !challenge ||
      !p.code_verifier ||
      createHash('sha256').update(p.code_verifier).digest('base64url') !== challenge
    )
      return json(400, { code: 'flow_state_not_found', msg: 'Invalid code or proof' })
    used = true
    return json(200, session())
  }
  if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
    if (p.email === user.email && p.password === password) return json(200, session())
    return json(400, { code: 'invalid_credentials', msg: 'Invalid credentials' })
  }
  if (url.pathname === '/auth/v1/user' && req.method === 'PUT') {
    if (p.password === password) return json(422, { code: 'same_password', msg: 'Same password' })
    password = p.password
    updated++
    return json(200, user)
  }
  if (url.pathname === '/auth/v1/user') return json(200, user)
  if (url.pathname === '/auth/v1/logout') {
    logout++
    res.writeHead(204)
    res.end()
    return
  }
  if (url.pathname === '/rest/v1/rpc/is_admin') return json(200, false)
  return json(200, [])
})
const appPort = 38218,
  origin = 'http://127.0.0.1:' + appPort
await new Promise((resolve) => mock.listen(0, '127.0.0.1', resolve))
const next = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', String(appPort)],
  {
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:' + mock.address().port,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
      NEXT_PUBLIC_SITE_URL: origin,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  },
)
let log = ''
next.stdout.on('data', (d) => (log += d))
next.stderr.on('data', (d) => (log += d))

// A small cookie jar and progressive-enhancement form client. The POST uses
// the actual hidden React action fields from the server-rendered HTML.
const entity = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
function browser() {
  const cookies = new Map()
  async function request(path, options = {}) {
    const url = new URL(path, origin)
    assert.equal(url.origin, origin)
    const headers = new Headers(options.headers)
    const applicable = [...cookies.values()].filter(
      (c) =>
        url.pathname === c.path ||
        url.pathname.startsWith(c.path.endsWith('/') ? c.path : c.path + '/'),
    )
    if (applicable.length)
      headers.set('Cookie', applicable.map((c) => c.name + '=' + c.value).join('; '))
    if (options.method === 'POST') headers.set('Origin', origin)
    const response = await fetch(url, { ...options, headers, redirect: 'manual' })
    for (const set of response.headers.getSetCookie()) {
      const parts = set.split(';'),
        split = parts[0].indexOf('='),
        name = parts[0].slice(0, split),
        value = parts[0].slice(split + 1)
      const path =
        parts
          .find((x) => /^\s*path=/i.test(x))
          ?.trim()
          .slice(5) || '/'
      const key = name + '|' + path
      if (parts.some((x) => /^\s*max-age=0$/i.test(x)) || !value) cookies.delete(key)
      else cookies.set(key, { name, value, path })
    }
    return {
      status: response.status,
      location: response.headers.get('location'),
      text: await response.text(),
    }
  }
  async function form(path, values) {
    const result = await request(path)
    assert.equal(result.status, 200)
    const sections = [...result.text.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)].map((x) => x[0])
    const section = sections.find((s) =>
      Object.keys(values).every((k) => s.includes('name="' + k + '"')),
    )
    assert.ok(section, 'Expected form at ' + path)
    const data = new FormData()
    for (const tag of section.matchAll(/<input\b[^>]*>/g)) {
      const attrs = Object.fromEntries(
        [...tag[0].matchAll(/([\w$:-]+)="([^"]*)"/g)].map((x) => [x[1], entity(x[2])]),
      )
      if (attrs.name?.startsWith('$ACTION_')) data.append(attrs.name, attrs.value ?? '')
    }
    assert.ok(
      [...data.keys()].some((k) => k.startsWith('$ACTION_REF_') || k.startsWith('$ACTION_ID_')),
    )
    for (const [k, v] of Object.entries(values)) data.append(k, v)
    return request(path, { method: 'POST', body: data })
  }
  return { request, form }
}

try {
  for (let i = 0; i < 90 && !log.includes('Ready in'); i++) {
    if (next.exitCode !== null) throw Error('Next.js exited: ' + log)
    await new Promise((r) => setTimeout(r, 250))
  }
  assert.ok(log.includes('Ready in'), log)
  const b = browser(),
    other = browser()
  assert.match((await b.request('/login')).text, /Forgot password\?/)
  assert.match((await b.request('/reset-password')).text, /Reset link required/)
  const unknown = await other.form('/forgot-password', { email: 'unknown@example.test' })
  assert.match(unknown.text, /If an account is registered/)
  const requested = await b.form('/forgot-password', { email: user.email })
  assert.match(requested.text, /If an account is registered/)
  assert.equal(redirectTo, origin + '/auth/recovery')
  assert.ok(challenge, 'SDK must send a PKCE challenge')
  const wrongBrowser = await other.request('/auth/recovery?code=valid-recovery-code')
  assert.equal(wrongBrowser.location, origin + '/reset-password?error=invalid')
  // Reproduce the reported bug: Supabase returned the code to the homepage.
  const fallback = await b.request('/?code=valid-recovery-code&next=https://example.invalid')
  assert.equal(fallback.status, 303)
  assert.equal(
    new URL(fallback.location, origin).href,
    origin + '/auth/recovery?source=site&code=valid-recovery-code',
  )
  const callback = await b.request(fallback.location)
  assert.equal(callback.location, origin + '/reset-password')
  assert.match((await b.request('/reset-password')).text, /Recovery link verified/)
  const mismatch = await b.form('/reset-password', {
    password: 'NewPassword2!',
    confirmation: 'DifferentPassword2!',
  })
  assert.match(mismatch.text, /passwords do not match/i)
  assert.equal(updated, 0)
  const same = await b.form('/reset-password', {
    password: 'OldPassword1!',
    confirmation: 'OldPassword1!',
  })
  assert.ok(
    same.text.includes('different from your current password'),
    'Expected same-password error',
  )
  assert.equal(updated, 0)
  const changed = await b.form('/reset-password', {
    password: 'NewPassword2!',
    confirmation: 'NewPassword2!',
  })
  assert.equal(updated, 1)
  assert.equal(password, 'NewPassword2!')
  assert.ok(logout > 0)
  assert.ok(
    changed.location?.includes('/login?reset=success') ||
      changed.text.includes('/login?reset=success'),
    'Expected post-reset login redirect',
  )
  assert.match((await b.request('/login?reset=success')).text, /Password updated successfully/)
  assert.match((await b.request('/reset-password')).text, /Reset link required/)
  const replay = await b.request('/?code=valid-recovery-code')
  assert.equal(
    (await b.request(replay.location)).location,
    origin + '/reset-password?error=invalid',
  )
  const malformed = await b.request('/?code=a&code=b')
  assert.equal(
    (await b.request(malformed.location)).location,
    origin + '/reset-password?error=invalid',
  )
  assert.equal(
    (await b.request('/auth/recovery?code=valid-recovery-code')).location,
    origin + '/reset-password?error=invalid',
  )
  const oldLogin = await b.form('/login', { email: user.email, password: 'OldPassword1!' })
  assert.ok(oldLogin.text.includes('Email or password is incorrect.'), 'Old password must fail')
  const newLogin = await b.form('/login', { email: user.email, password: 'NewPassword2!' })
  assert.ok(
    newLogin.location === origin + '/' ||
      newLogin.location === '/' ||
      newLogin.text.includes('NEXT_REDIRECT'),
    'New password must sign in',
  )
  assert.match((await b.request('/reset-password')).text, /Reset link required/)

  // The explicitly allowlisted recovery callback still works as before.
  const direct = browser()
  await direct.form('/forgot-password', { email: user.email })
  assert.equal(
    (await direct.request('/auth/recovery?code=valid-recovery-code')).location,
    origin + '/reset-password',
  )
  assert.match((await direct.request('/reset-password')).text, /Recovery link verified/)

  // Ordinary signup confirmation codes can also arrive at the Site URL.
  // They must keep normal sign-in behavior and not unlock password recovery.
  const signup = browser()
  assert.match(
    (await signup.form('/signup', { email: user.email, password: 'NewPassword2!' })).text,
    /Account created/,
  )
  assert.ok(signupChallenge)
  const confirmation = await signup.request('/?code=valid-signup-code')
  assert.equal((await signup.request(confirmation.location)).location, origin + '/')
  assert.match((await signup.request('/reset-password')).text, /Reset link required/)
  const normalHome = await signup.request('/')
  assert.equal(normalHome.status, 200)
  assert.match(normalHome.text, /Sign out/)
  assert.ok(!/blocking-prerender-current-time|Blocking Route/.test(log))
  console.log(
    'PASS: root fallback, direct recovery callback, ordinary signup confirmation, normal homepage, actual SDK PKCE exchange, wrong-browser/malformed/replay rejection, password validation, update and sign-out',
  )
} catch (e) {
  console.error(log)
  throw e
} finally {
  next.kill('SIGTERM')
  mock.closeAllConnections()
  mock.close()
}
