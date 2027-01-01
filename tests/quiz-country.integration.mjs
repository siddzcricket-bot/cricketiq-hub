import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create table auth.users (id uuid primary key,email text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  grant usage on schema auth to anon,authenticated;
`)
for (const f of ['0001_core_schema.sql','0002_core_schema.sql','0004_grants.sql','0010_admin_quiz.sql','0016_admin_quiz_lists.sql','0017_quiz_management.sql','0027_quiz_country_tags.sql']) await db.exec(readFileSync('supabase/migrations/'+f,'utf8'))
const q = async (s,p=[]) => (await db.query(s,p)).rows
assert.deepEqual((await q("select quiz_country_tags('India and Australia','New Zealand') as tags"))[0].tags,['AU','IN','NZ'])
assert.deepEqual((await q("select quiz_country_tags('Indiana and Canadian','English cricket') as tags"))[0].tags,['CA','EN'])
await db.exec(`insert into auth.users values ('10000000-0000-0000-0000-000000000001','admin@test.com'), ('10000000-0000-0000-0000-000000000002','user@test.com');
update profiles set role='admin' where id='10000000-0000-0000-0000-000000000001';
insert into quiz_categories(name,type,slug) values ('Test','subject','test');
set role authenticated; select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false);`)
const payload={question:'Who represents India?',options:['One','Two','Three','Four'],correct:1,explanation:'India',category_id:'1',era:'2000s',format:'odi',difficulty:'expert',published:true}
const id=(await q('select admin_save_managed_quiz(null,$1::jsonb) as id',[JSON.stringify(payload)]))[0].id
assert.deepEqual((await q('select country_codes from quiz_questions where id=$1',[id]))[0].country_codes,['IN'])
await q('select admin_save_managed_quiz($1,$2::jsonb)',[id,JSON.stringify({...payload,country_override:['NZ','AU']})])
assert.deepEqual((await q('select country_codes from quiz_questions where id=$1',[id]))[0].country_codes,['AU','NZ'])
await q('select admin_save_managed_quiz($1,$2::jsonb)',[id,JSON.stringify({...payload,country_override:[]})])
assert.deepEqual((await q('select country_codes from quiz_questions where id=$1',[id]))[0].country_codes,[])
await q('select admin_save_managed_quiz($1,$2::jsonb)',[id,JSON.stringify({...payload,country_override:null})])
assert.deepEqual((await q('select country_codes from quiz_questions where id=$1',[id]))[0].country_codes,['IN'])
await assert.rejects(q('select admin_save_managed_quiz($1,$2::jsonb)',[id,JSON.stringify({...payload,country_override:['ZZ']})]),/quiz_country_override_valid/)
await db.exec("select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false)")
await assert.rejects(q('select admin_save_managed_quiz($1,$2::jsonb)',[id,JSON.stringify({...payload,country_override:['AU']})]),/Admin required/)
console.log('Country tags: word boundaries, multiple tags, auto-tag, manual override, empty override, invalid tags and authorization passed.')
await db.close()
