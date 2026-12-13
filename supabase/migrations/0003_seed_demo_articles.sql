-- 0003_seed_demo_articles.sql
-- DEMO CONTENT: remove later with: delete from public.articles where is_demo;

insert into public.article_categories (name, slug) values
  ('International Cricket', 'international-cricket'),
  ('Domestic Cricket', 'domestic-cricket'),
  ('IPL', 'ipl'),
  ('Other T20 Leagues', 'other-t20-leagues'),
  ('Test Cricket', 'test-cricket'),
  ('ODI Cricket', 'odi-cricket'),
  ('T20 International', 't20-international'),
  ('Cricket History', 'cricket-history'),
  ('Records & Statistics', 'records-statistics'),
  ('Analysis & Opinions', 'analysis-opinions')
on conflict (slug) do nothing;

insert into public.articles
  (title, slug, summary, body_markdown, category_id, format, status, is_demo, published_at)
values
(
  'How to Read a Test Match Scorecard',
  'how-to-read-a-test-scorecard',
  'A beginner-friendly walkthrough of the columns in a Test scorecard and what each one tells you.',
  $body$
A Test scorecard packs a lot into a small table. Once you know the columns, a match is much easier to follow.

## The batting section
Each batter's line shows how they were dismissed, the runs they scored, the balls they faced, and their fours and sixes. The strike rate, runs per 100 balls, is often shown too.

## The bowling section
Bowling figures are written as overs, maidens, runs conceded and wickets taken. A maiden is an over in which no runs are scored off the bat.

## Extras and fall of wickets
Extras are runs that don't come off the bat, such as wides, no-balls, byes and leg byes. The fall of wickets lists the total at which each batter was dismissed, which shows how the innings unfolded.
  $body$,
  (select id from public.article_categories where slug = 'test-cricket'),
  'test', 'published', true, '2026-12-01T09:00:00+05:30'
),
(
  'Why Powerplay Overs Matter in T20s',
  'why-powerplay-overs-matter',
  'How fielding restrictions in the early overs shape the way teams plan their batting and bowling.',
  $body$
In a T20 International, the first six overs form the mandatory powerplay. Fielding restrictions apply, so only a limited number of fielders can stand outside the inner circle. Batting sides use these overs to score quickly, while bowling sides try to take early wickets when the ball is moving.

Captains plan around the powerplay. A side batting first may push for a fast start, while the bowling side may keep its best bowler for later. Knowing this helps explain why a team sometimes sends a dynamic batter in early.
  $body$,
  (select id from public.article_categories where slug = 't20-international'),
  't20i', 'published', true, '2026-12-03T09:00:00+05:30'
),
(
  'Understanding Auction Purses in the IPL',
  'understanding-ipl-auction-purses',
  'What a franchise purse is, why it limits squad building, and how teams balance overseas and domestic players.',
  $body$
Each franchise enters the auction with a fixed budget, usually called a purse. Every player a team buys comes out of that amount, so each bid is a trade-off between quality and squad depth.

Teams also follow rules on squad size and on the number of overseas players they can field. Those rules shape which players a franchise can afford and where it can use them in a match.
  $body$,
  (select id from public.article_categories where slug = 'ipl'),
  't20_league', 'published', true, '2026-12-05T09:00:00+05:30'
),
(
  'A Quick Guide to Cricket Records',
  'guide-to-cricket-records',
  'How cricket records are kept and why the same record can be described in different ways.',
  $body$
Cricket records are kept by governing bodies and by statisticians who check match data against official scorecards.

Records are usually split by format, such as Test, ODI or T20 International, so always check which category a record belongs to. Two sources can describe the same achievement with different wording, such as most runs overall versus most runs in a calendar year. Read the qualifier before comparing.
  $body$,
  (select id from public.article_categories where slug = 'records-statistics'),
  'general', 'published', true, '2026-12-08T09:00:00+05:30'
),
(
  'What Is the Follow-On in Test Cricket',
  'what-is-the-follow-on',
  'A plain-English explanation of the follow-on rule and why a captain may choose to enforce it.',
  $body$
If the team batting first builds a large enough lead over the team batting second, the captain can make the trailing side bat again straight away. This is the follow-on. The lead needed depends on the scheduled length of the match.

Enforcing the follow-on can put the opposition under pressure, but it also gives them another innings to recover in. Captains weigh both sides before deciding.
  $body$,
  (select id from public.article_categories where slug = 'test-cricket'),
  'test', 'published', true, '2026-12-10T09:00:00+05:30'
),
(
  'Why Rain-Affected Matches Need a Fair Target System',
  'why-rain-affected-matches-need-targets',
  'Why a revised target is needed when an innings is interrupted, and how CricketIQ approaches it.',
  $body$
When rain shortens an innings, the original target no longer reflects the overs and wickets each side had available. A revised target tries to correct for that.

The official DLS method is licensed, so the DLS Calculator on CricketIQ shows educational estimates, clearly labelled. Use it to understand how the idea works, not as an official result.
  $body$,
  (select id from public.article_categories where slug = 'analysis-opinions'),
  'odi', 'published', true, '2026-12-11T09:00:00+05:30'
),
(
  'The Evolution of One-Day Cricket',
  'evolution-of-one-day-cricket',
  'A short overview of how 50-over cricket changed over the decades.',
  $body$
One-day cricket began as a way to finish a match within a single day, so it could be played alongside Test cricket and reach more spectators.

Over time, rules on fielding, field placings and the number of overs changed several times, and so did the way batters approached the game. ODIs now sit between the long Test game and the shorter T20 format.
  $body$,
  (select id from public.article_categories where slug = 'cricket-history'),
  'odi', 'published', true, '2026-12-07T09:00:00+05:30'
),
(
  'How Franchise T20 Leagues Differ from International Cricket',
  'franchise-t20-leagues-vs-international',
  'Why franchise leagues and national teams play the same format in very different ways.',
  $body$
In a franchise league, teams are owned by private groups and built through player auctions and contracts. Players from many countries often share a dressing room, so team chemistry can matter more than in an international side.

International T20 matches are played by national teams selected from a smaller, shared pool of players.
  $body$,
  (select id from public.article_categories where slug = 'other-t20-leagues'),
  't20_league', 'published', true, '2026-12-04T09:00:00+05:30'
)
on conflict (slug) do nothing;