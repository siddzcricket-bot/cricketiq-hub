// Optional integration test: npm install --no-save --package-lock=false @electric-sql/pglite
// Every migration and write below runs in a disposable, in-memory database.
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon,authenticated;`)
for (const file of readdirSync('supabase/migrations')
  .filter((x) => x.endsWith('.sql'))
  .sort()) {
  try {
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'))
    console.log('Applied', file)
  } catch (e) {
    console.error('Migration failed', file, e.message, e.position, e.detail)
    process.exit(1)
  }
}
const admin = '00000000-0000-0000-0000-000000000011',
  user = '00000000-0000-0000-0000-000000000012'
await db.query("insert into auth.users values($1,'admin@example.test'),($2,'user@example.test')", [
  admin,
  user,
])
await db.query("update profiles set role='admin' where id=$1", [admin])
const one = async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0] ?? {})[0]
const who = async (uid, role = 'authenticated') => {
  await db.exec('reset role; set role ' + role)
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid ?? ''])
}
const bank = { view: 'bank', status: 'all' },
  guess = {
    title: 'Regression Player',
    country: 'India',
    era: 'Modern',
    role: 'Batter',
    difficulty: 'Easy',
    content: 'First distinct verified clue',
    is_published: true,
  }
const history = {
  title: 'Regression historical event',
  event_date: '2000-02-29',
  category: 'Milestone',
  content: 'Description',
  is_published: true,
}
const save = (k, p, id = null) => one('select admin_cms_save($1,$2,$3)', [k, id, p])
const list = (k, p = bank, ids = null) =>
  one("select admin_cms_list($1,$2,'id','asc',0,500,$3)", [k, p, ids])
const manage = (k, p, a, scope, ids, n, changes = {}) =>
  one('select admin_cms_manage($1,$2,$3,$4,$5,$6,$7)', [k, p, a, scope, ids, n, changes])
await who(null, 'anon')
assert.equal(Number(await one('select count(id) from guess_player_hints')), 495)
assert.equal(Number(await one('select count(*) from history_for_day(4,2)')), 1)
await assert.rejects(one('select created_by from guess_player_hints limit 1'), /permission denied/)
await assert.rejects(
  one('select created_by from cricket_history_events limit 1'),
  /permission denied/,
)
await assert.rejects(save('guess', guess), /permission denied/)
await who(user)
await assert.rejects(save('guess', guess), /Admin required/)
assert.equal(Number(await one('select count(*) from cms_import_batches')), 0)
await who(admin)
const start = await one("select admin_cms_summary('guess')")
assert.equal(start.players, 100)
assert.equal(start.active, 495)
const id = Number(await save('guess', guess))
const other = Number(await save('guess', { ...guess, content: 'Second clue', difficulty: 'Hard' }))
assert.notEqual(id, other)
await assert.rejects(
  save('guess', {
    ...guess,
    title: ' REGRESSION   PLAYER ',
    content: ' first  distinct verified clue ',
    difficulty: 'Hard',
  }),
  /Duplicate record/,
)
const h = Number(await save('history', history))
await assert.rejects(
  save('history', { ...history, title: ' REGRESSION HISTORICAL EVENT ' }),
  /Duplicate record/,
)
await save('guess', { ...guess, content: 'Edited distinct clue', difficulty: 'Medium' }, id)
assert.equal((await list('guess', bank, [id])).rows[0].difficulty, 'Medium')
const filter = { ...bank, q: 'Regression Player' }
assert.equal((await list('guess', filter)).total, 2)
await assert.rejects(manage('guess', filter, 'unpublish', 'matching', [], 1), /Selection changed/)
assert.equal(
  Number(await manage('guess', filter, 'edit', 'matching', [], 2, { difficulty: 'Hard' })),
  2,
)
assert.equal(Number(await manage('guess', filter, 'trash', 'selected', [id], 1)), 1)
await assert.rejects(
  save('guess', { ...guess, content: 'Edited distinct clue' }),
  /Duplicate record/,
)
assert.equal((await list('guess', { ...bank, view: 'trash' }, [id])).total, 1)
await who(null, 'anon')
assert.equal(Number(await one('select count(id) from guess_player_hints where id=$1', [id])), 0)
assert.equal(Number(await one('select count(id) from guess_player_hints where id=$1', [other])), 1)
assert.equal(Number(await one('select count(*) from history_for_day(2,29)')), 1)
await who(admin)
await manage('guess', { ...bank, view: 'trash' }, 'restore', 'selected', [id], 1)
assert.equal((await list('guess', bank, [id])).rows[0].is_published, false)
await assert.rejects(manage('guess', bank, 'purge', 'selected', [id], 1), /Invalid operation/)
await manage('guess', bank, 'trash', 'selected', [id], 1)
await manage('guess', { ...bank, view: 'trash' }, 'purge', 'selected', [id], 1)
assert.equal((await list('guess', { ...bank, view: 'trash' }, [id])).total, 0)
const sid = '00000000-0000-0000-0000-000000000021'
const batch = await one("select admin_cms_import_start('guess',$1,'sample.csv',4,false)", [sid])
const rows = [
  { line: 2, record: { ...guess, content: 'Second clue' } },
  { line: 3, record: { ...guess, content: 'Third clue' } },
  { line: 4, record: { ...guess, content: 'Fourth clue' } },
  { line: 5, record: { ...guess, content: '' }, issue: 'Missing hint' },
]
const receipts = await one('select admin_cms_import_chunk($1,$2)', [batch, rows])
assert.deepEqual(
  receipts.map((r) => r.outcome),
  ['duplicate', 'imported', 'imported', 'invalid'],
)
const retry = await one('select admin_cms_import_chunk($1,$2)', [batch, rows])
assert.deepEqual(retry, receipts)
assert.equal((await list('guess', { ...bank, batch: String(batch) })).total, 2)
assert.equal(
  Number(await manage('guess', { ...bank, batch: String(batch) }, 'publish', 'matching', [], 2)),
  2,
)
const duplicatePreview = await one("select admin_cms_duplicates('guess',$1)", [
  [{ line: 2, record: { ...guess, content: 'Third clue' } }],
])
assert.equal(duplicatePreview.length, 1)
assert.ok((await one("select admin_cms_summary('history')")).calendar['02-29'] >= 1)
await manage('history', bank, 'trash', 'selected', [h], 1)
await who(null, 'anon')
assert.equal(Number(await one('select count(*) from history_for_day(2,29)')), 0)
await who(admin)
assert.equal(Number(await one('select count(*) from cms_activity')) >= 7, true)
console.log(
  'PASS CMS identity + hints, editing, scoped actions, trash/restore/purge, receipt retry, date coverage and RLS',
)
// Populate the actual quiz bank for daily challenges using isolated test data.
await db.exec('reset role')
const qids = []
for (let i = 0; i < 12; i++) {
  const q = Number(
    await one(
      'insert into quiz_questions(question_text,is_published) values($1,true) returning id',
      ['Test question ' + i],
    ),
  )
  qids.push(q)
  const opts = await db.query(
    "insert into quiz_options(question_id,option_text,option_order) select $1,'Option '||n,n from generate_series(1,4)n returning id,option_order",
    [q],
  )
  await db.query('insert into quiz_answer_keys(question_id,correct_option_id) values($1,$2)', [
    q,
    opts.rows.find((o) => o.option_order === 1).id,
  ])
}
await who(admin)
const today = await one("select (now() at time zone 'Asia/Kolkata')::date::text")
await one('select admin_daily_schedule($1,null,null,$2)', [today, qids.slice(0, 10)])
await who(user)
await assert.rejects(one('select snapshot from daily_challenges'), /permission denied/)
const daily = await one('select daily_get()')
assert.equal(daily.questions.length, 10)
assert.equal(daily.questions[0].correct, undefined)
assert.deepEqual(
  daily.questions.map((x) => Number(x.id)),
  qids.slice(0, 10),
)
const opts = daily.questions.map((q) => q.options.find((o) => o.text === 'Option 1').id)
const result = await one('select daily_finish($1,$2)', [today, opts])
assert.equal(result.score, 10)
assert.equal(result.total, 10)
assert.equal(
  (
    await one('select daily_finish($1,$2)', [
      today,
      daily.questions.map((q) => q.options.find((o) => o.text === 'Option 2').id),
    ])
  ).score,
  10,
)
assert.equal(Number(await one('select daily_my_streak()')), 1)
assert.equal((await one('select daily_leaderboard(false)'))[0].score, 10)
await who(null, 'anon')
assert.deepEqual((await one('select daily_get()')).questions, daily.questions)
await who(admin)
await assert.rejects(
  one('select admin_daily_schedule($1,null,null,$2)', [today, qids.slice(1, 11)]),
  /already live/,
)
await who(user)
await one("select record_guess_round($1,'country','India','Easy',$2)", [
  '00000000-0000-0000-0000-000000000030',
  [{ hintIds: [1, 2, 3], correct: true, revealed: 2 }],
])
await assert.rejects(one('select admin_game_analytics($1,$1)', [today]), /Admin required/)
await who(admin)
const analytics = await one('select admin_game_analytics($1,$1)', [today])
assert.equal(analytics.dailyCompleted, 1)
assert.equal(analytics.guessRounds, 1)
console.log(
  'PASS scheduled snapshot, secret keys, server-scored daily submissions, idempotency, streak, leaderboard, locked schedule and admin analytics',
)
await db.close()
