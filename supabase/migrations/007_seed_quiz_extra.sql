-- 0007_seed_quiz_extra.sql
-- DEMO CONTENT: 31 more demo questions (total 60). Remove later with:
--   delete from public.quiz_questions where is_demo;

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
      {"q":"How many legal deliveries make up a standard over in international cricket?",
       "opts":["Four","Five","Six","Eight"],"correct":3,
       "why":"An over consists of six legal deliveries. Wides and no-balls do not count towards the six.",
       "src":"MCC Laws of Cricket, Law 17 (The over)",
       "era":null,"fmt":"other","diff":"beginner","cat":"bowling"},

      {"q":"What does the dismissal abbreviation LBW stand for?",
       "opts":["Long Ball Wide","Leg Before Wicket","Last Ball Won","Line Between Wickets"],"correct":2,
       "why":"LBW stands for leg before wicket. A batter can be out if the ball would have hit the stumps but strikes the batter first, subject to the conditions in the Law.",
       "src":"MCC Laws of Cricket, Law 36 (Leg before wicket)",
       "era":null,"fmt":"other","diff":"beginner","cat":"bowling"},

      {"q":"Which Indian batter is widely nicknamed the 'Master Blaster'?",
       "opts":["Virender Sehwag","Sachin Tendulkar","Sourav Ganguly","Yuvraj Singh"],"correct":2,
       "why":"Sachin Tendulkar is widely known by the nickname Master Blaster.",
       "src":"ESPNcricinfo player profile",
       "era":null,"fmt":"other","diff":"beginner","cat":"players"},

      {"q":"Which Indian batter earned the nickname 'The Wall' for his solid defence?",
       "opts":["VVS Laxman","Gautam Gambhir","Rahul Dravid","Mohammad Azharuddin"],"correct":3,
       "why":"Rahul Dravid became known as The Wall for his patient, technically sound batting.",
       "src":"ESPNcricinfo player profile",
       "era":null,"fmt":"other","diff":"beginner","cat":"players"},

      {"q":"Which Pakistani fast bowler is nicknamed the 'Rawalpindi Express'?",
       "opts":["Wasim Akram","Waqar Younis","Imran Khan","Shoaib Akhtar"],"correct":4,
       "why":"Shoaib Akhtar earned the nickname for his pace and his Rawalpindi roots.",
       "src":"ESPNcricinfo player profile",
       "era":null,"fmt":"other","diff":"intermediate","cat":"players"},

      {"q":"Which London ground is often called the 'Home of Cricket'?",
       "opts":["The Oval","Edgbaston","Lord's","Old Trafford"],"correct":3,
       "why":"Lord's, the headquarters of the Marylebone Cricket Club, is known as the Home of Cricket.",
       "src":"MCC; Lord's official history",
       "era":null,"fmt":"other","diff":"beginner","cat":"cricket-history"},

      {"q":"Which two countries contest the Border-Gavaskar Trophy in Test cricket?",
       "opts":["India and Australia","India and England","Australia and England","India and Pakistan"],"correct":1,
       "why":"The trophy is awarded for Test series between India and Australia and is named after Allan Border and Sunil Gavaskar.",
       "src":"ESPNcricinfo; Cricket Australia",
       "era":null,"fmt":"test","diff":"intermediate","cat":"teams"},

      {"q":"Which team won the 2015 Cricket World Cup, held in Australia and New Zealand?",
       "opts":["New Zealand","India","South Africa","Australia"],"correct":4,
       "why":"Australia beat New Zealand by seven wickets in the final at the MCG in Melbourne.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"2010s","fmt":"odi","diff":"beginner","cat":"world-cups"},

      {"q":"Which team won the 2007 Cricket World Cup, held in the West Indies?",
       "opts":["Australia","Sri Lanka","South Africa","England"],"correct":1,
       "why":"Australia beat Sri Lanka in the final in Barbados, in a match that finished in fading light.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"2000s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Which team won the 1999 Cricket World Cup, played mainly in England?",
       "opts":["Pakistan","South Africa","Australia","New Zealand"],"correct":3,
       "why":"Australia beat Pakistan by eight wickets in the final at Lord's.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"1990s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Which three countries co-hosted the 2011 Cricket World Cup?",
       "opts":["India, Pakistan and Sri Lanka","India, Sri Lanka and Bangladesh","India, Bangladesh and Pakistan","Sri Lanka, Bangladesh and Pakistan"],"correct":2,
       "why":"India, Sri Lanka and Bangladesh co-hosted the tournament. Pakistan had been due to co-host, but its matches were moved after security concerns.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo",
       "era":"2010s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Which team won the 2021 ICC Men's T20 World Cup, played in the UAE and Oman?",
       "opts":["New Zealand","Pakistan","England","Australia"],"correct":4,
       "why":"Australia beat New Zealand by eight wickets in the final in Dubai.",
       "src":"ICC T20 World Cup records; ESPNcricinfo scorecard",
       "era":"2020s","fmt":"t20i","diff":"intermediate","cat":"world-cups"},

      {"q":"Which team won the 2024 ICC Men's T20 World Cup, co-hosted by the West Indies and the USA?",
       "opts":["South Africa","India","England","Australia"],"correct":2,
       "why":"India beat South Africa by seven runs in the final in Barbados.",
       "src":"ICC T20 World Cup records; ESPNcricinfo scorecard",
       "era":"2020s","fmt":"t20i","diff":"intermediate","cat":"world-cups"},

      {"q":"Which franchise won the 2016 Indian Premier League?",
       "opts":["Royal Challengers Bangalore","Mumbai Indians","Sunrisers Hyderabad","Kolkata Knight Riders"],"correct":3,
       "why":"Sunrisers Hyderabad beat Royal Challengers Bangalore in the final in Bengaluru.",
       "src":"IPL official records; ESPNcricinfo",
       "era":"2010s","fmt":"t20_league","diff":"intermediate","cat":"ipl"},

      {"q":"Which franchise won the 2009 IPL, played in South Africa?",
       "opts":["Deccan Chargers","Chennai Super Kings","Royal Challengers Bangalore","Rajasthan Royals"],"correct":1,
       "why":"Deccan Chargers beat Royal Challengers Bangalore in the final in Johannesburg.",
       "src":"IPL official records; ESPNcricinfo",
       "era":"2000s","fmt":"t20_league","diff":"advanced","cat":"ipl"},

      {"q":"Which two teams played the first men's One Day International, in January 1971?",
       "opts":["England and West Indies","Australia and England","Australia and New Zealand","England and India"],"correct":2,
       "why":"Australia beat England at the MCG. The match was arranged after the third Test of that series was abandoned because of rain.",
       "src":"ESPNcricinfo scorecard; ICC",
       "era":"1970s","fmt":"odi","diff":"advanced","cat":"cricket-history"},

      {"q":"Which team won the first Women's Cricket World Cup, held in England in 1973?",
       "opts":["Australia","New Zealand","Jamaica","England"],"correct":4,
       "why":"England won the tournament, which was held two years before the first men's World Cup.",
       "src":"ICC Women's Cricket World Cup records; ESPNcricinfo",
       "era":"1970s","fmt":"odi","diff":"advanced","cat":"world-cups"},

      {"q":"Which team beat India in the final of the 2017 Women's Cricket World Cup at Lord's?",
       "opts":["Australia","England","South Africa","New Zealand"],"correct":2,
       "why":"England beat India by nine runs in the final.",
       "src":"ICC Women's Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"2010s","fmt":"odi","diff":"intermediate","cat":"world-cups"},

      {"q":"Who holds the highest individual score in men's ODI cricket, 264, scored against Sri Lanka in 2014?",
       "opts":["Martin Guptill","Virender Sehwag","Chris Gayle","Rohit Sharma"],"correct":4,
       "why":"Rohit Sharma scored 264 at Eden Gardens in Kolkata in November 2014. Re-check before publishing, as records can be broken.",
       "src":"ESPNcricinfo Statsguru; ICC records",
       "era":"2010s","fmt":"odi","diff":"intermediate","cat":"cricket-records"},

      {"q":"Who scored 309 against Pakistan at Multan in 2004, the first Test triple century by an Indian?",
       "opts":["Rahul Dravid","Sachin Tendulkar","Virender Sehwag","VVS Laxman"],"correct":3,
       "why":"Virender Sehwag's 309 earned him the nickname 'Sultan of Multan'.",
       "src":"ESPNcricinfo scorecard; Statsguru",
       "era":"2000s","fmt":"test","diff":"advanced","cat":"batting"},

      {"q":"Which England spinner took all ten wickets in an innings against Australia at Old Trafford in 1956?",
       "opts":["Tony Lock","Jim Laker","Fred Trueman","Alec Bedser"],"correct":2,
       "why":"Jim Laker took 10 for 53 in the second innings, and 19 wickets in the match.",
       "src":"ESPNcricinfo scorecard; Wisden",
       "era":null,"fmt":"test","diff":"advanced","cat":"bowling"},

      {"q":"Which New Zealand spinner took all ten wickets in an innings against India in Mumbai in December 2021?",
       "opts":["Ajaz Patel","Ish Sodhi","Mitchell Santner","Tim Southee"],"correct":1,
       "why":"Ajaz Patel took 10 for 119, only the third bowler to take all ten wickets in a Test innings.",
       "src":"ESPNcricinfo scorecard; ICC",
       "era":"2020s","fmt":"test","diff":"advanced","cat":"bowling"},

      {"q":"Who bowled Don Bradman for a duck in his final Test innings at The Oval in 1948?",
       "opts":["Alec Bedser","Eric Hollies","Jim Laker","Norman Yardley"],"correct":2,
       "why":"Bradman needed four runs to finish with a Test average of exactly 100. He was bowled second ball by Eric Hollies and finished on 99.94.",
       "src":"ESPNcricinfo scorecard; Wisden",
       "era":null,"fmt":"test","diff":"legend","cat":"cricket-history"},

      {"q":"Who took the first hat-trick in a Cricket World Cup, against New Zealand in 1987?",
       "opts":["Kapil Dev","Manoj Prabhakar","Maninder Singh","Chetan Sharma"],"correct":4,
       "why":"Chetan Sharma took three wickets in three balls at Nagpur in the 1987 World Cup.",
       "src":"ICC Cricket World Cup records; ESPNcricinfo scorecard",
       "era":"1980s","fmt":"odi","diff":"expert","cat":"bowling"},

      {"q":"Who scored the first century in men's T20 International cricket, at the 2007 T20 World Cup?",
       "opts":["Chris Gayle","Brendon McCullum","Yuvraj Singh","Herschelle Gibbs"],"correct":1,
       "why":"Chris Gayle scored 117 for West Indies against South Africa in Johannesburg.",
       "src":"ICC T20 World Cup records; ESPNcricinfo Statsguru",
       "era":"2000s","fmt":"t20i","diff":"expert","cat":"batting"},

      {"q":"Which South African wicketkeeper holds the record for most dismissals in Test cricket?",
       "opts":["Adam Gilchrist","Ian Healy","Mark Boucher","MS Dhoni"],"correct":3,
       "why":"Mark Boucher made 555 dismissals in Tests. Re-check before publishing, as records can change.",
       "src":"ESPNcricinfo Statsguru; ICC records",
       "era":null,"fmt":"test","diff":"advanced","cat":"wicketkeeping"},

      {"q":"The 1981 Ashes series is often called 'Botham's Ashes' after which England all-rounder?",
       "opts":["David Gower","Ian Botham","Bob Willis","Graham Gooch"],"correct":2,
       "why":"Ian Botham's batting and bowling turned the series, including the famous Headingley Test.",
       "src":"ESPNcricinfo; Wisden",
       "era":"1980s","fmt":"test","diff":"intermediate","cat":"all-rounders"},

      {"q":"In which year is cricket scheduled to return to the Olympic Games?",
       "opts":["2024","2028","2032","2036"],"correct":2,
       "why":"Cricket in the T20 format is scheduled for the Los Angeles 2028 Olympics. Re-check the latest schedule before publishing.",
       "src":"IOC and ICC announcements",
       "era":"2020s","fmt":"t20i","diff":"intermediate","cat":"cricket-history"},

      {"q":"In which year was cricket last played at the Olympic Games before its planned return?",
       "opts":["1896","1900","1908","1924"],"correct":2,
       "why":"Cricket featured at the 1900 Paris Olympics, with a match between a Great Britain side and a France side.",
       "src":"IOC Olympic history; ESPNcricinfo",
       "era":null,"fmt":"other","diff":"advanced","cat":"cricket-history"},

      {"q":"A bowler running out the non-striker for leaving the crease early is popularly named after which Indian cricketer?",
       "opts":["Lala Amarnath","Vinoo Mankad","Polly Umrigar","Vijay Hazare"],"correct":2,
       "why":"The term comes from Vinoo Mankad, who ran out Bill Brown this way in 1947. The Laws now treat it as an ordinary run out.",
       "src":"MCC Laws of Cricket, Law 38 (Run out); ESPNcricinfo",
       "era":null,"fmt":"other","diff":"intermediate","cat":"cricket-history"},

      {"q":"Which England captain led the 'Bodyline' tactics used on the 1932-33 Ashes tour of Australia?",
       "opts":["Percy Chapman","Wally Hammond","Douglas Jardine","Gubby Allen"],"correct":3,
       "why":"Douglas Jardine captained England on the tour and used fast leg theory, which became known as Bodyline.",
       "src":"ESPNcricinfo; Wisden",
       "era":null,"fmt":"test","diff":"intermediate","cat":"cricket-history"}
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