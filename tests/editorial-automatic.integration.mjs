// Optional database integration test: npm install --no-save --package-lock=false @electric-sql/pglite
// node tests/editorial-automatic.integration.mjs — in-memory only, no production credentials.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to anon,authenticated;`)
for (const f of [
  '0001_core_schema.sql',
  '0002_core_schema.sql',
  '0004_grants.sql',
  '0011_cricket_rooms.sql',
  '0012_auction_rules.sql',
  '0013_auction_rounds.sql',
  '0014_auction_timer.sql',
  '0018_auction_platform.sql',
  '0019_editorial_platform.sql',
  '0020_automatic_ipl_game.sql',
  '0023_automatic_auction_skip.sql',
]) {
  try {
    await db.exec(readFileSync('supabase/migrations/' + f, 'utf8'))
    console.log('Applied', f)
  } catch (e) {
    console.error('Migration failed', f, e.message, e.position, e.detail)
    process.exit(1)
  }
}
const [admin, author, normal, friend, visitor] = Array.from(
  { length: 5 },
  (_, i) => '00000000-0000-0000-0000-' + String(i + 1).padStart(12, '0'),
)
for (const [i, uid] of [admin, author, normal, friend, visitor].entries())
  await db.query('insert into auth.users values($1,$2)', [uid, 'test' + i + '@example.test'])
await db.query("update profiles set role='admin' where id=$1", [admin])
const one = async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0] ?? {})[0]
const who = async (uid, role = 'authenticated') => {
  await db.exec('reset role; set role ' + role)
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid ?? ''])
}
await who(author)
assert.equal(await one('select is_contributor()'), false)
const original = {
  title: 'Cricket analysis',
  slug: 'cricket-analysis',
  summary: 'My summary',
  body_markdown: 'This is the original approved article text.',
  format: 'general',
  category_id: '',
  tag_ids: [],
}
await assert.rejects(
  one('select save_article_revision(null,0,$1,true)', [original]),
  /Contributor access/,
)
await one("select request_contributor('I write cricket analysis','cricket','sample')")
await who(normal)
await assert.rejects(one("select manage_contributor($1,'approved','')", [author]), /Admin required/)
assert.equal(Number(await one('select count(*) from contributor_access')), 0)
await who(admin)
await assert.rejects(
  one("select manage_contributor($1,'approved','')", [normal]),
  /request contributor access first/,
)
await one("select manage_contributor($1,'approved','Welcome')", [author])
await who(author)
assert.equal(await one('select is_contributor()'), true)
await one("select save_public_author('Cricket Author','Cricket writing','')")
let revision = await one('select save_article_revision(null,0,$1,false)', [original])
revision = await one('select save_article_revision($1,$2,$3,true)', [
  revision.id,
  revision.version,
  original,
])
await assert.rejects(
  one('select save_article_revision($1,$2,$3,false)', [revision.id, revision.version, original]),
  /locked/,
)
await assert.rejects(
  one("select review_article_revision($1,$2,'approved','')", [revision.id, revision.version]),
  /Admin required/,
)
await who(null, 'anon')
assert.equal(Number(await one('select count(*) from article_public_catalog')), 0)
await who(admin)
const articleId = await one("select review_article_revision($1,$2,'approved','Published')", [
  revision.id,
  revision.version,
])
await who(author)
const revised = { ...original, body_markdown: 'The revised editorial is awaiting approval.' }
revision = await one('select save_article_revision($1,$2,$3,true)', [
  revision.id,
  revision.version + 1,
  revised,
])
await who(null, 'anon')
assert.equal(
  await one('select body_markdown from article_public_catalog where id=$1', [articleId]),
  original.body_markdown,
)
assert.equal(
  await one('select author_name from article_public_catalog where id=$1', [articleId]),
  'Cricket Author',
)
assert.equal(Number(await one('select record_article_view($1,$2)', [articleId, visitor])), 1)
assert.equal(Number(await one('select record_article_view($1,$2)', [articleId, visitor])), 1)
await assert.rejects(one('select count(*) from article_view_events'), /permission denied/)
await who(normal)
await one('select toggle_article_bookmark($1,true)', [articleId])
assert.equal(Number(await one('select count(*) from article_bookmarks')), 1)
await assert.rejects(
  one('select editorial_analytics(current_date-1,current_date+1,false)'),
  /Contributor access/,
)
await who(author)
assert.equal(Number(await one('select count(*) from article_bookmarks')), 0)
let stats = await one('select editorial_analytics(current_date-1,current_date+1,false)')
assert.equal(stats.totalViews, 1)
assert.equal(stats.readers, 1)
await who(admin)
await one("select review_article_revision($1,$2,'changes_requested','Provide a reference')", [
  revision.id,
  revision.version,
])
await who(author)
assert.ok(Number(await one('select count(*) from contributor_notifications')) >= 2)
revision = await one('select save_article_revision($1,$2,$3,true)', [
  revision.id,
  revision.version + 1,
  revised,
])
await who(admin)
assert.equal(
  Number(
    await one("select review_article_revision($1,$2,'approved','')", [
      revision.id,
      revision.version,
    ]),
  ),
  Number(articleId),
)
assert.equal(
  await one('select body_markdown from articles where id=$1', [articleId]),
  revised.body_markdown,
)
await one("select manage_contributor($1,'suspended','Access paused')", [author])
await who(author)
assert.equal(await one('select is_contributor()'), false)
await assert.rejects(
  one('select editorial_analytics(current_date,current_date,false)'),
  /Contributor access/,
)
await who(null, 'anon')
assert.equal(Number(await one('select count(*) from history_for_day(4,2)')), 1)
console.log(
  'PASS request, permission isolation, draft submission, approval/revision, notifications, deduplicated views, bookmarks, analytics, history',
)
await who(normal)
const solo = await one("select auto_ipl_create('RCB','solo','medium',20)")
let g = await one('select auto_ipl_read($1)', [solo])
assert.equal(g.stage, 'lobby')
assert.equal(g.state.players.length, 282)
await who(friend)
await assert.rejects(one('select auto_ipl_read($1)', [solo]), /access denied/)
await assert.rejects(one("select auto_ipl_join($1,'MI')", [g.code]), /not found/)
await who(normal)
await one("select auto_ipl_action($1,$2,'start','{}')", [solo, g.version])
g = await one('select auto_ipl_read($1)', [solo])
assert.ok(g.state.lot)
assert.equal(g.state.caps, undefined)
assert.equal(g.state.maxSquad, 25)
await assert.rejects(
  one("select auto_ipl_action($1,$2,'bid','{}')", [solo, g.version - 1]),
  /Game changed/,
)
await one("select auto_ipl_action($1,$2,'watchlist',$3)", [
  solo,
  g.version,
  { players: [g.state.lot.name] },
])
assert.equal((await one('select auto_ipl_read($1)', [solo])).watchlist.length, 1)
const multi = await one("select auto_ipl_create('CSK','multi','hard',8)")
g = await one('select auto_ipl_read($1)', [multi])
await who(friend)
await assert.rejects(one("select auto_ipl_join($1,'CSK')", [g.code]), /occupied/)
await one("select auto_ipl_join($1,'MI')", [g.code])
g = await one('select auto_ipl_read($1)', [multi])
assert.equal(g.members.length, 2)
await assert.rejects(one("select auto_ipl_action($1,$2,'start','{}')", [multi, g.version]), /host/)
await who(normal)
await one("select auto_ipl_action($1,$2,'start','{}')", [multi, g.version])
g = await one('select auto_ipl_read($1)', [multi])
const lot = g.state.lot
// Set deterministic game clock/caps for a controlled bid test; only test DB owner can do this.
await db.exec('reset role')
await db.query(
  "update ipl_auto_games set state=jsonb_set(jsonb_set(state,'{caps}',jsonb_build_object('PBKS',100000)),'{nextAt}',to_jsonb(clock_timestamp()-interval '1 second')) where id=$1",
  [multi],
)
await who(friend)
g = await one('select auto_ipl_read($1)', [multi])
assert.equal(g.state.leader, 'PBKS')
assert.ok(g.state.history.length)
await db.exec('reset role')
await db.query(
  "update ipl_auto_games set state=jsonb_set(state,'{deadline}',to_jsonb(clock_timestamp()-interval '1 second')) where id=$1",
  [multi],
)
await who(normal)
g = await one('select auto_ipl_read($1)', [multi])
assert.equal(g.state.sold[0].name, lot.name)
assert.equal(g.state.sold[0].team, 'PBKS')
assert.equal(g.state.lot, null)
console.log(
  'PASS solo/multiplayer isolation, unique franchises, automatic nomination/bid/settlement, private bot caps, stale versions and saved watchlist',
)
// Reproduce simultaneous clicks using the same version for both members.
async function setClock(game, patch) {
  await db.exec('reset role')
  await db.query('update ipl_auto_games set state=state || $2::jsonb where id=$1', [game, patch])
  await who(normal)
}
const read = (id) => one('select auto_ipl_read($1)', [id])
const skip = (game) =>
  one("select auto_ipl_action($1,$2,'pass',$3)", [
    game.id,
    game.version,
    { player: game.state.lot.name, recall: game.state.recallRound },
  ])
await setClock(solo, {
  caps: { PBKS: 300, SRH: 300 },
  nextAt: '2099-01-01',
  deadline: '2099-01-01',
})
const player = await read(solo)
await skip(player)
const finished = await read(solo)
assert.equal(finished.state.lot, null)
assert.equal(finished.state.sold.length, 1)
assert.ok(finished.state.lotBids.length > 1)
assert.equal(finished.state.lastResult.amount, 300)
const winner = finished.state.lastResult.team
assert.equal(finished.state.teams[winner].purse, player.state.teams[winner].purse - 300)
await setClock(multi, { nextAt: '2000-01-01' })
await read(multi)
await setClock(multi, { caps: {}, nextAt: '2099-01-01' })
const next = await read(multi)
await skip(next)
assert.deepEqual((await read(multi)).state.passed, ['CSK'])
await who(friend)
await skip(next)
const closed = await read(multi)
assert.equal(closed.state.lastResult.status, 'unsold')
assert.equal(closed.state.lot, null)
await setClock(multi, { nextAt: '2000-01-01' })
const fresh = await read(multi)
assert.deepEqual(fresh.state.passed, [])
await assert.rejects(skip(next), /nomination has ended/)
await assert.rejects(
  skip({ ...fresh, state: { ...fresh.state, recallRound: true } }),
  /nomination has ended/,
)
console.log('PASS instant solo settlement, simultaneous multiplayer skips, stale skips and reset')
await db.close()
