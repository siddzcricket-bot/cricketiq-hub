-- 0002_quiz_schema.sql: quiz categories, questions, options, answers, attempts

-- 1. Quiz categories (browse groups: era, format, subject, difficulty)
create table public.quiz_categories (
  id bigint generated always as identity primary key,
  name text not null,
  type text not null check (type in ('era', 'format', 'subject', 'difficulty')),
  slug text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (type, slug)
);

-- 2. Questions
create table public.quiz_questions (
  id bigint generated always as identity primary key,
  question_text text not null,
  explanation text not null default '',
  source_reference text,
  image_url text,
  category_id bigint references public.quiz_categories (id) on delete set null,
  era text check (era in ('1970s', '1980s', '1990s', '2000s', '2010s', '2020s')),
  format text check (format in ('test', 'odi', 't20i', 't20_league', 'other')),
  difficulty text not null default 'beginner'
    check (difficulty in ('beginner', 'intermediate', 'advanced', 'expert', 'legend')),
  is_demo boolean not null default true,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Answer options (four per question; the admin form enforces this)
create table public.quiz_options (
  id bigint generated always as identity primary key,
  question_id bigint not null references public.quiz_questions (id) on delete cascade,
  option_text text not null,
  option_order smallint not null check (option_order between 1 and 4),
  unique (question_id, option_order),
  unique (question_id, id)
);

-- 4. Correct answers, stored apart from the options so players can't read them.
-- The primary key allows exactly one correct answer per question.
create table public.quiz_answer_keys (
  question_id bigint primary key references public.quiz_questions (id) on delete cascade,
  correct_option_id bigint not null,
  foreign key (question_id, correct_option_id)
    references public.quiz_options (question_id, id) on delete cascade
);

-- 5. Quiz attempts and answers (saved for logged-in users only)
create table public.quiz_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  mode text not null default 'standard',
  total_questions int not null check (total_questions > 0),
  score int not null default 0 check (score >= 0),
  time_taken_seconds int check (time_taken_seconds >= 0),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint score_within_total check (score <= total_questions)
);

create table public.quiz_answers (
  id bigint generated always as identity primary key,
  attempt_id bigint not null references public.quiz_attempts (id) on delete cascade,
  question_id bigint not null references public.quiz_questions (id) on delete cascade,
  selected_option_id bigint references public.quiz_options (id) on delete set null,
  is_correct boolean not null,
  time_taken_ms int check (time_taken_ms >= 0),
  unique (attempt_id, question_id)
);

-- 6. Achievements (future-ready; table only for now)
create table public.user_achievements (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  code text not null,
  earned_at timestamptz not null default now(),
  unique (user_id, code)
);

-- 7. Indexes
create index quiz_questions_filter_idx on public.quiz_questions (is_published, era, format, difficulty);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, started_at desc);

-- 8. Answer checker: returns true or false for one option without revealing the correct one
create or replace function public.check_answer(p_question_id bigint, p_option_id bigint)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.quiz_answer_keys k
    where k.question_id = p_question_id and k.correct_option_id = p_option_id
  );
$$;

grant execute on function public.check_answer(bigint, bigint) to anon, authenticated;

-- 9. Row Level Security on every quiz table
alter table public.quiz_categories enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_options enable row level security;
alter table public.quiz_answer_keys enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.user_achievements enable row level security;

-- 10. Access rules
create policy "Anyone reads active quiz categories; admins read all"
  on public.quiz_categories for select
  using (is_active or public.is_admin());

create policy "Admins manage quiz categories"
  on public.quiz_categories for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Anyone reads published questions; admins read all"
  on public.quiz_questions for select
  using (is_published or public.is_admin());

create policy "Admins manage questions"
  on public.quiz_questions for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Anyone reads options of published questions; admins read all"
  on public.quiz_options for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.quiz_questions q
      where q.id = quiz_options.question_id and q.is_published
    )
  );

create policy "Admins manage options"
  on public.quiz_options for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins manage answer keys"
  on public.quiz_answer_keys for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Users see own attempts; admins see all"
  on public.quiz_attempts for select
  using (user_id = auth.uid() or public.is_admin());

create policy "Users create own attempts"
  on public.quiz_attempts for insert
  with check (user_id = auth.uid());

create policy "Users update own attempts"
  on public.quiz_attempts for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Admins delete attempts"
  on public.quiz_attempts for delete
  using (public.is_admin());

create policy "Users see own answers; admins see all"
  on public.quiz_answers for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.quiz_attempts a
      where a.id = quiz_answers.attempt_id and a.user_id = auth.uid()
    )
  );

create policy "Users save answers to own attempts"
  on public.quiz_answers for insert
  with check (
    exists (
      select 1 from public.quiz_attempts a
      where a.id = quiz_answers.attempt_id and a.user_id = auth.uid()
    )
  );

create policy "Users see own achievements; admins see all"
  on public.user_achievements for select
  using (user_id = auth.uid() or public.is_admin());

create policy "Admins manage achievements"
  on public.user_achievements for all
  using (public.is_admin())
  with check (public.is_admin());