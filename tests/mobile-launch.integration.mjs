import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
const admin='10000000-0000-0000-0000-000000000001', user='10000000-0000-0000-0000-000000000002', friend='10000000-0000-0000-0000-000000000003'
const q=async(s,p=[]) => (await db.query(s,p)).rows
await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to anon,authenticated;`)
for(const file of ['0001_core_schema.sql','0002_core_schema.sql','0004_grants.sql','0010_admin_quiz.sql','0011_cricket_rooms.sql','0016_admin_quiz_lists.sql','0017_quiz_management.sql','0019_editorial_platform.sql','0021_content_management.sql','0027_quiz_country_tags.sql','0028_mobile_launch.sql']) await db.exec(readFileSync('supabase/migrations/'+file,'utf8'))
await db.exec(`insert into auth.users values ('${admin}','admin@test.com'),('${user}','user@test.com'),('${friend}','friend@test.com');update profiles set role='admin' where id='${admin}';
 insert into quiz_categories(name,type,slug) values ('IPL','subject','ipl');
 update guess_player_hints set is_published=false;
 insert into guess_player_hints(player_name,country,era,role,difficulty,hint,is_published) values ('Example Player','India','2000s','Batter','Easy','Scored a hundred in a final',true);
 set role authenticated;`)
const as=async id=>q("select set_config('request.jwt.claim.sub',$1,false)",[id])
await as(admin)
for(let i=0;i<12;i++) await q('select admin_save_managed_quiz(null,$1::jsonb)',[JSON.stringify({question:'IPL India record '+i,options:['A','B','C','D'],correct:1,explanation:'Answer A',category_id:'1',era:'2000s',format:'t20_league',difficulty:'expert',published:true})])
await as(user)
const round=(await q("select mobile_quiz_round('{\"pack\":\"ipl\",\"country\":\"IN\"}',12) as r"))[0].r
assert.equal(round.length,12);assert.ok(round.every(x=>!('correct' in x)&&!('explanation' in x)))
const bank=(await q("select mobile_offline_pack('{}') as r"))[0].r;assert.equal(bank.length,12);assert.ok(bank[0].correct)
await assert.rejects(q("select mobile_quiz_pool('{}',1)"),/permission denied/)
const id=(await q('select mobile_friend_create() as id'))[0].id
const get=async()=> (await q('select mobile_friend_get($1) as r',[id]))[0].r
const first=await get();assert.equal(first.questions.length,10);assert.deepEqual(first.board,[])
await as(friend);const second=await get();assert.deepEqual(second.questions,first.questions)
await assert.rejects(q('select mobile_friend_finish($1,$2)',[id,[]]),/Answer every question/)
const choices=second.questions.map(x=>bank.find(b=>b.id===x.id).correct)
assert.equal((await q('select mobile_friend_finish($1,$2) as r',[id,choices]))[0].r.score,10)
await as(user);await q('select mobile_friend_finish($1,$2)',[id,choices]);assert.equal((await get()).board.length,2)
const puzzle=(await q('select mobile_player_puzzle() as p'))[0].p
assert.equal(puzzle.first,'Scored a hundred in a final');assert.equal((await q('select mobile_player_guess($1,$2,false) as p',[puzzle.date,'Wrong']))[0].p.answer,null)
assert.equal((await q('select mobile_player_guess($1,$2,false) as p',[puzzle.date,'Example Player']))[0].p.correct,true)
await q('select mobile_report_question($1,$2,$3)',[round[0].id,'Wrong answer','Check evidence'])
assert.equal((await q('select * from mobile_question_reports')).length,0)
await q('select mobile_request_deletion()');assert.equal((await q('select * from mobile_account_deletion_requests')).length,1)
await q('select mobile_cancel_deletion()');assert.equal((await q('select * from mobile_account_deletion_requests')).length,0)
await assert.rejects(q('select mobile_fulfill_deletion($1)',[friend]),/Admin required/)
await q('select mobile_request_deletion()');await as(admin)
const reports=await q('select * from mobile_question_reports');assert.equal(reports.length,1)
await q('select mobile_resolve_report($1)',[reports[0].id])
await q('select mobile_fulfill_deletion($1)',[user]);assert.equal((await q('select * from mobile_account_deletion_requests')).length,0)
await db.exec('reset role');assert.equal((await q('select * from auth.users where id=$1',[user])).length,0)
console.log('Mobile integration: filtered round, offline pack, friend snapshot and score, daily puzzle, report RLS and deletion passed.')
await db.close()
