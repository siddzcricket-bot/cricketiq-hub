-- 0005_seed_quiz_part1.sql
-- DEMO CONTENT: remove later with: delete from public.quiz_questions where is_demo;

insert into public.quiz_categories (name, type, slug) values
  ('1970s', 'era', '1970s'), ('1980s', 'era', '1980s'), ('1990s', 'era', '1990s'),
  ('2000s', 'era', '2000s'), ('2010s', 'era', '2010s'), ('2020s', 'era', '2020s'),
  ('Test Cricket', 'format', 'test-cricket'), ('ODI Cricket', 'format', 'odi-cricket'),
  ('T20 International', 'format', 't20-international'), ('T20 Leagues', 'format', 't20-leagues'),
  ('Players', 'subject', 'players'), ('Teams', 'subject', 'teams'),
  ('World Cups', 'subject', 'world-cups'), ('IPL', 'subject', 'ipl'),
  ('Cricket Records', 'subject', 'cricket-records'), ('Cricket History', 'subject', 'cricket-history'),
  ('Batting', 'subject', 'batting'), ('Bowling', 'subject', 'bowling'),
  ('All-rounders', 'subject', 'all-rounders'), ('Wicketkeeping', 'subject', 'wicketkeeping'),
  ('Beginner', 'difficulty', 'beginner'), ('Intermediate', 'difficulty', 'intermediate'),
  ('Advanced', 'difficulty', 'advanced'), ('Expert', 'difficulty', 'expert'),
  ('Legend', 'difficulty', 'legend')
on conflict (type, slug) do nothing;

do $seed$
declare
  item jsonb;
  q_id bigint;
  opt_id bigint;
  correct_id bigint;
  i int;
begin
  for item in
    select value from jsonb_array_elements($json$[
      {"q":"Which team won the first Cricket World Cup, played in England in 1975?",
       "opts":["West Indies","Australia","England","India"],"correct":1,
       "why":"West Indies beat Australia in the final at Lord's.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"1970s","fmt":"odi","diff":"beginner","cat":"world-cups"},

      {"q":"Who captained India to victory in the 1983 Cricket World Cup?",
       "opts":["Sunil Gavaskar","Kapil Dev","Mohinder Amarnath","Bishan Singh Bedi"],"correct":2,
       "why":"Kapil Dev led India, who beat West Indies in the final at Lord's.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"1980s","fmt":"odi","diff":"beginner","cat":"world-cups"},

      {"q":"Which country won the 1987 Cricket World Cup, the first held outside England?",
       "opts":["India","Pakistan","Australia","England"],"correct":3,
       "why":"Australia beat England by 7 runs in the final in Kolkata. India and Pakistan co-hosted the tournament.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"1980s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Which team won the 1992 Cricket World Cup, held in Australia and New Zealand?",
       "opts":["England","Sri Lanka","New Zealand","Pakistan"],"correct":4,
       "why":"Pakistan, captained by Imran Khan, beat England in the final at the MCG in Melbourne.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"1990s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Which team won the 1996 Cricket World Cup?",
       "opts":["Australia","Sri Lanka","India","West Indies"],"correct":2,
       "why":"Sri Lanka beat Australia in the final in Lahore.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"1990s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Which stadium hosted the 2011 Cricket World Cup final, won by India?",
       "opts":["Eden Gardens, Kolkata","M. A. Chidambaram Stadium, Chennai","Wankhede Stadium, Mumbai","Arun Jaitley Stadium, Delhi"],"correct":3,
       "why":"India beat Sri Lanka in the final at the Wankhede Stadium in Mumbai.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"2010s","fmt":"odi","diff":"beginner","cat":"world-cups"},

      {"q":"Which team won the 2019 Cricket World Cup final at Lord's?",
       "opts":["England","New Zealand","Australia","India"],"correct":1,
       "why":"England beat New Zealand after both the match and the Super Over ended level.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"2010s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Which team won the first ICC Men's T20 World Cup in 2007?",
       "opts":["Pakistan","Australia","Sri Lanka","India"],"correct":4,
       "why":"India beat Pakistan by five runs in the final in Johannesburg.",
       "src":"ICC T20 World Cup records; ESPNcricinfo scorecard",
       "era":"2000s","fmt":"t20i","diff":"beginner","cat":"world-cups"},

      {"q":"Who hit six sixes in one over against England at the 2007 T20 World Cup?",
       "opts":["Virender Sehwag","MS Dhoni","Yuvraj Singh","Gautam Gambhir"],"correct":3,
       "why":"Yuvraj Singh hit six sixes off Stuart Broad's over in Durban.",
       "src":"ICC T20 World Cup records; ESPNcricinfo scorecard",
       "era":"2000s","fmt":"t20i","diff":"intermediate","cat":"batting"},

      {"q":"Which team won the first Indian Premier League season in 2008?",
       "opts":["Chennai Super Kings","Rajasthan Royals","Mumbai Indians","Deccan Chargers"],"correct":2,
       "why":"Rajasthan Royals beat Chennai Super Kings in the final.",
       "src":"IPL official records; ESPNcricinfo",
       "era":"2000s","fmt":"t20_league","diff":"beginner","cat":"ipl"},

      {"q":"Who became the first batter to score a double century in a men's One Day International, in 2010?",
       "opts":["Sachin Tendulkar","Virender Sehwag","Rohit Sharma","Chris Gayle"],"correct":1,
       "why":"Sachin Tendulkar scored 200 not out against South Africa in Gwalior.",
       "src":"ESPNcricinfo Statsguru; ICC records",
       "era":"2010s","fmt":"odi","diff":"intermediate","cat":"cricket-records"},

      {"q":"Who holds the highest individual score in men's Test cricket, 400 not out?",
       "opts":["Matthew Hayden","Mahela Jayawardene","Brian Lara","Don Bradman"],"correct":3,
       "why":"Brian Lara scored 400 not out against England in Antigua in 2004. Re-check before publishing, as records can be broken.",
       "src":"ESPNcricinfo Statsguru; ICC records",
       "era":"2000s","fmt":"test","diff":"advanced","cat":"cricket-records"},

      {"q":"Which Indian bowler took all 10 wickets in a Test innings against Pakistan in Delhi in 1999?",
       "opts":["Harbhajan Singh","Anil Kumble","Javagal Srinath","Kapil Dev"],"correct":2,
       "why":"Anil Kumble took 10 for 74, the second time a bowler had taken all ten in a Test innings, after Jim Laker.",
       "src":"ESPNcricinfo scorecard; ICC records",
       "era":"1990s","fmt":"test","diff":"intermediate","cat":"bowling"},

      {"q":"Whose first ball in Ashes cricket in England in 1993 became known as the 'Ball of the Century'?",
       "opts":["Muttiah Muralitharan","Anil Kumble","Glenn McGrath","Shane Warne"],"correct":4,
       "why":"Shane Warne's first Ashes delivery in England bowled Mike Gatting at Old Trafford.",
       "src":"ESPNcricinfo; Wisden",
       "era":"1990s","fmt":"test","diff":"intermediate","cat":"bowling"},

      {"q":"What is the dismissal called when the wicketkeeper breaks the wicket while the batter is out of the crease after missing the ball?",
       "opts":["Run out","Stumped","Hit wicket","Obstructing the field"],"correct":2,
       "why":"A batter is stumped when the wicketkeeper puts down the wicket while the batter is outside the crease and not attempting a run.",
       "src":"MCC Laws of Cricket, Law 39 (Stumped)",
       "era":null,"fmt":"other","diff":"beginner","cat":"wicketkeeping"}
    ]$json$::jsonb)
  loop
    -- Skip a question if it was already inserted by an earlier run
    if exists (select 1 from public.quiz_questions where question_text = item->>'q') then
      continue;
    end if;

    insert into public.quiz_questions
      (question_text, explanation, source_reference, category_id, era, format, difficulty, is_demo, is_published)
    values (
      item->>'q',
      item->>'why',
      item->>'src',
      (select id from public.quiz_categories where type = 'subject' and slug = item->>'cat'),
      item->>'era',
      item->>'fmt',
      item->>'diff',
      true,
      true
    )
    returning id into q_id;

    for i in 1..4 loop
      insert into public.quiz_options (question_id, option_text, option_order)
      values (q_id, item->'opts'->>(i - 1), i)
      returning id into opt_id;

      if i = (item->>'correct')::int then
        correct_id := opt_id;
      end if;
    end loop;

    insert into public.quiz_answer_keys (question_id, correct_option_id)
    values (q_id, correct_id);
  end loop;
end
$seed$;