import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
const admin='10000000-0000-0000-0000-000000000001', user='10000000-0000-0000-0000-000000000002', friend='10000000-0000-0000-0000-000000000003'
const q=async(s,p=[]) => (await db.query(s,p)).rows
await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to anon,authenticated;`)
for(const file of ['0001_core_schema.sql','0002_core_schema.sql','0004_grants.sql','0009_save_quiz_attempt.sql','0010_admin_quiz.sql','0011_cricket_rooms.sql','0016_admin_quiz_lists.sql','0017_quiz_management.sql','0019_editorial_platform.sql','0021_content_management.sql','0022_daily_and_game_analytics.sql','0027_quiz_country_tags.sql','0028_mobile_launch.sql','0029_friend_codes.sql','0030_friend_lobby.sql','0031_quiz_v2.sql']) await db.exec(readFileSync('supabase/migrations/'+file,'utf8'))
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
await db.exec("reset role");
await db.exec("insert into guess_player_hints(player_name,country,era,role,difficulty,hint,is_published) values ('Player Two','India','2000s','Batter','Easy','Second clue',true),('Player Three','Australia','2010s','Bowler','Medium','Third clue',true),('Player Four','England','2020s','Bowler','Hard','Fourth clue',true)");
await db.exec("set role authenticated");
const guess=(await q("select mobile_guess_pack('{}') as r"))[0].r;
assert.equal(guess.length,4);assert.ok(guess.every(x=>x.options.length===4&&new Set(x.options.map(o=>o.text)).size===4));
const dailyGuess=(await q('select mobile_guess_daily() as r'))[0].r;assert.equal(dailyGuess.options.length,4);assert.ok(dailyGuess.options.some(o=>o.id===dailyGuess.correct));
const code=(await q("select friend_lobby_create('{\"count\":5}') as code"))[0].code;
assert.match(code,/^[A-F0-9]{6}$/);
const state=async()=> (await q('select friend_lobby_state($1) as r',[code]))[0].r;
assert.equal((await state()).members.length,1);
await assert.rejects(q('select friend_lobby_start($1)',[code]),/Wait for/);
await as(friend);
await assert.rejects(q('select friend_chat_list($1)',[code]),/Join the room first/);
await q("select set_config('request.jwt.claims','{\"is_anonymous\":true}',false)");
await q("select friend_set_guest_name('Kabir 123')");
const guestDaily=(await q('select daily_get() as r'))[0].r;
await q('select daily_finish($1,$2)',[guestDaily.date,guestDaily.questions.map(x=>bank.find(b=>b.id===x.id).correct)]);
await db.exec('reset role');assert.equal((await q('select * from daily_attempts where user_id=$1',[friend])).length,0);await db.exec('set role authenticated');
await assert.rejects(q("select save_quiz_attempt('[]',0,'mobile-quick')"),/Not signed in/);

await q('select friend_lobby_join($1)',[code]);
assert.equal((await state()).members.length,2);
await q("select friend_chat_send($1,'Good luck!','reaction')",[code]);
await as(user);
const msgs=(await q("select friend_chat_list($1) as r",[code]))[0].r;assert.equal(msgs[0].name,'Kabir 123');
await q('select friend_chat_report($1,$2)',[code,msgs[0].id]);
await q("select friend_lobby_moderate($1,$2,'mute')",[code,friend]);
await as(friend);await assert.rejects(q("select friend_chat_send($1,'hello','text')",[code]),/muted/);
await assert.rejects(q('select friend_lobby_start($1)',[code]),/Only the host/);
await as(user);await q('select friend_lobby_start($1)',[code]);
assert.equal((await state()).round,null);
await assert.rejects(q('select mobile_friend_short_finish($1,$2)',[code,[]]),/Waiting for/);
await db.exec('reset role');await q("update mobile_friend_challenges set started_at=now()-interval '1 second' where code=$1",[code]);await db.exec('set role authenticated');
const one=(await state()).round.questions;
await as(friend); const two=(await state()).round.questions;assert.deepEqual(one,two);assert.equal(one.length,5);
await assert.rejects(q('select mobile_friend_short_finish($1,$2)',[code,[]]),/Answer every question/);
const answers=two.map(x=>bank.find(b=>b.id===x.id).correct);
assert.equal((await q('select mobile_friend_short_finish($1,$2) as r',[code,answers]))[0].r.score,5);
await as(user);await q('select mobile_friend_short_finish($1,$2)',[code,answers]);
assert.equal((await state()).round.board.length,2);
assert.match((await q('select friend_lobby_rematch($1) as code',[code]))[0].code,/^[A-F0-9]{6}$/);
await as(admin);assert.equal((await q('select friend_chat_admin_reports() as r'))[0].r.length,1);
console.log('v2 integration passed: guesses, guest names, waiting room, shared questions, score, chat, moderation, reports, rematch.');
await db.close();
