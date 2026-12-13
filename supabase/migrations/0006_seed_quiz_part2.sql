-- 0006_seed_quiz_part2.sql
-- DEMO CONTENT: remove later with: delete from public.quiz_questions where is_demo;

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
      {"q":"Which two teams played the first official Test match, in March 1877?",
       "opts":["England and Australia","Australia and New Zealand","England and South Africa","Australia and India"],"correct":1,
       "why":"The match was played at the Melbourne Cricket Ground, and Australia won by 45 runs.",
       "src":"ESPNcricinfo; ICC history of Test cricket",
       "era":null,"fmt":"test","diff":"beginner","cat":"cricket-history"},

      {"q":"Which team won the 2003 Cricket World Cup?",
       "opts":["India","Australia","South Africa","Sri Lanka"],"correct":2,
       "why":"Australia beat India in the final in Johannesburg.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"2000s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Which team won the 1979 Cricket World Cup final at Lord's?",
       "opts":["Australia","England","West Indies","Pakistan"],"correct":3,
       "why":"West Indies beat England by 92 runs, winning the tournament for the second time in a row.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"1970s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Who was the first batter to score 100 international centuries across Tests and ODIs?",
       "opts":["Ricky Ponting","Jacques Kallis","Sachin Tendulkar","Virat Kohli"],"correct":3,
       "why":"Sachin Tendulkar finished with 51 Test and 49 ODI centuries, reaching his hundredth in March 2012 against Bangladesh.",
       "src":"ESPNcricinfo Statsguru; ICC records",
       "era":"2010s","fmt":"other","diff":"intermediate","cat":"cricket-records"},

      {"q":"Who holds the record for the most wickets in Test cricket, with 800?",
       "opts":["Shane Warne","Muttiah Muralitharan","Anil Kumble","James Anderson"],"correct":2,
       "why":"Muttiah Muralitharan of Sri Lanka took 800 Test wickets in 133 matches. Re-check before publishing, as records can change.",
       "src":"ESPNcricinfo Statsguru; ICC records",
       "era":null,"fmt":"test","diff":"intermediate","cat":"bowling"},

      {"q":"What was Don Bradman's career batting average in Test cricket?",
       "opts":["89.50","96.21","99.94","91.78"],"correct":3,
       "why":"Don Bradman averaged 99.94 over his Test career, a figure widely regarded as the greatest in the sport.",
       "src":"ESPNcricinfo Statsguru; Wisden",
       "era":null,"fmt":"test","diff":"intermediate","cat":"batting"},

      {"q":"Which wicketkeeper-captain led India to the 2007 T20 World Cup, the 2011 World Cup and the 2013 Champions Trophy?",
       "opts":["Sourav Ganguly","Rahul Dravid","Virat Kohli","MS Dhoni"],"correct":4,
       "why":"MS Dhoni captained India in all three tournaments while keeping wicket.",
       "src":"ICC records; ESPNcricinfo",
       "era":"2010s","fmt":"other","diff":"intermediate","cat":"wicketkeeping"},

      {"q":"Which West Indian all-rounder hit six sixes in one over in a first-class match in 1968?",
       "opts":["Clive Lloyd","Garry Sobers","Viv Richards","Wes Hall"],"correct":2,
       "why":"Garry Sobers hit six sixes off Malcolm Nash for Nottinghamshire against Glamorgan at Swansea.",
       "src":"ESPNcricinfo; Wisden",
       "era":null,"fmt":"other","diff":"advanced","cat":"all-rounders"},

      {"q":"Who scored the fastest century in men's ODI cricket, off 31 balls, in January 2015?",
       "opts":["Shahid Afridi","Brendon McCullum","AB de Villiers","Chris Gayle"],"correct":3,
       "why":"AB de Villiers reached his hundred in 31 balls against West Indies in Johannesburg. Re-check before publishing, as records can be broken.",
       "src":"ESPNcricinfo Statsguru; ICC records",
       "era":"2010s","fmt":"odi","diff":"advanced","cat":"cricket-records"},

      {"q":"Who scored an unbeaten 175 in an IPL match in 2013, the highest individual score in T20 cricket?",
       "opts":["Brendon McCullum","Virat Kohli","AB de Villiers","Chris Gayle"],"correct":4,
       "why":"Chris Gayle hit 175 not out off 66 balls for Royal Challengers Bangalore against Pune Warriors India. Re-check before publishing.",
       "src":"IPL official records; ESPNcricinfo Statsguru",
       "era":"2010s","fmt":"t20_league","diff":"intermediate","cat":"ipl"},

      {"q":"Which team won the first ICC World Test Championship final, in 2021?",
       "opts":["India","New Zealand","Australia","England"],"correct":2,
       "why":"New Zealand beat India by eight wickets in the final at Southampton.",
       "src":"ICC World Test Championship records; ESPNcricinfo scorecard",
       "era":"2020s","fmt":"test","diff":"intermediate","cat":"teams"},

      {"q":"Which team won the 2022 ICC Men's T20 World Cup in Australia?",
       "opts":["Pakistan","India","England","Australia"],"correct":3,
       "why":"England beat Pakistan by five wickets in the final at the MCG in Melbourne.",
       "src":"ICC T20 World Cup records; ESPNcricinfo scorecard",
       "era":"2020s","fmt":"t20i","diff":"intermediate","cat":"world-cups"},

      {"q":"Which team won the 2023 Cricket World Cup, hosted by India?",
       "opts":["India","Australia","New Zealand","South Africa"],"correct":2,
       "why":"Australia beat India by six wickets in the final in Ahmedabad.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"2020s","fmt":"odi","diff":"beginner","cat":"world-cups"},

      {"q":"In which year was the first day-night Test match, played with a pink ball at the Adelaide Oval, between Australia and New Zealand?",
       "opts":["2012","2013","2015","2017"],"correct":3,
       "why":"The match took place in November 2015, and Australia won by three wickets.",
       "src":"ESPNcricinfo scorecard; ICC",
       "era":"2010s","fmt":"test","diff":"advanced","cat":"cricket-history"}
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