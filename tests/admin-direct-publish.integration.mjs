// Run against an isolated in-memory database: install @electric-sql/pglite
// without changing package.json, then run this file with Node.
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const db = new PGlite()
try {
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon,authenticated;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text);
    alter table storage.objects enable row level security;`)
  for (const file of ['0001_core_schema.sql', '0002_core_schema.sql', '0004_grants.sql', '0019_editorial_platform.sql', '0024_editorial_workspace.sql', '0026_admin_direct_article_publish.sql']) {
    await db.exec(readFileSync('supabase/migrations/' + file, 'utf8'))
  }
  const admin = '00000000-0000-0000-0000-000000000001'
  const author = '00000000-0000-0000-0000-000000000002'
  const one = async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0] ?? {})[0]
  const who = async (uid, role = 'authenticated') => {
    await db.exec('reset role; set role ' + role)
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid ?? ''])
  }
  for (const [i, uid] of [admin, author].entries()) {
    await db.query('insert into auth.users values($1,$2)', [uid, 'test' + i + '@example.test'])
  }
  await db.query("update profiles set role='admin' where id=$1", [admin])
  const article = {
    title: 'Cricket analysis', slug: 'cricket-analysis', summary: 'Analysis',
    body_markdown: 'This article analyzes a recent cricket match.',
    format: 'general', category_id: '', tag_ids: [],
  }
  const publish = (id, version, content) => one('select publish_own_admin_article_revision($1,$2,$3)', [id, version, content])
  await who(author)
  await one("select request_contributor('I write cricket analysis','cricket','sample')")
  await who(admin)
  await one("select manage_contributor($1,'approved','Welcome')", [author])
  await who(author)
  await assert.rejects(publish(null, 0, article), /Admin required/)
  await one("select save_public_author('Cricket Author','Cricket writing','')")
  const submitted = await one('select save_article_revision(null,0,$1,true)', [{ ...article, slug: 'contributor-analysis' }])
  await who(admin)
  await assert.rejects(publish(submitted.id, submitted.version, article), /Submission not found/)
  await assert.rejects(publish(null, 0, { ...article, title: '' }), /Complete the title/)
  // Admin needs no public author profile and creates no approval request.
  const notificationCount = await one('select count(*) from admin_notifications')
  const draft = await one('select save_article_revision(null,0,$1,false)', [article])
  const published = await publish(draft.id, draft.version, article)
  assert.equal(published.status, 'approved')
  assert.equal(published.slug, article.slug)
  assert.equal(await one('select count(*) from admin_notifications'), notificationCount)
  assert.equal(Number(await one("select count(*) from editorial_activity where submission_id=$1 and action='submitted'", [draft.id])), 0)
  assert.equal(Number(await one("select count(*) from editorial_activity where submission_id=$1 and action='admin_direct_publish'", [draft.id])), 1)
  await assert.rejects(publish(draft.id, draft.version, article), /Submission changed/)
  await assert.rejects(publish(null, 0, article), /slug is already in use/)
  const updated = await publish(draft.id, published.version, { ...article, body_markdown: 'This article has been updated by its administrator.' })
  assert.equal(updated.id, draft.id)
  assert.equal(await one('select count(*) from admin_notifications'), notificationCount)
  await who(null, 'anon')
  assert.equal(await one("select body_markdown from article_public_catalog where slug='cricket-analysis'"), 'This article has been updated by its administrator.')
  assert.equal(Number(await one("select count(*) from article_public_catalog where slug='contributor-analysis'")), 0)
  await assert.rejects(publish(null, 0, article), /permission denied/)
  await who(admin)
  await one("select save_public_author('Admin Author','','')")
  const pending = await one('select save_article_revision(null,0,$1,true)', [{ ...article, slug: 'previously-submitted' }])
  assert.equal((await publish(pending.id, pending.version, { ...article, slug: 'previously-submitted' })).status, 'approved')
  console.log('PASS: administrator direct publication, updates, prior submissions, conflict handling and contributor isolation')
} finally {
  await db.close()
}
