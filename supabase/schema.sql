-- NIPPONGO MASTER database. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to run again.

/* ---------------- learners ---------------- */
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- One row per piece of progress. collection is the kind of record:
--   settings, lesson, srs (revision schedule), attempt (quiz results), mock, day (study time),
--   wrong, writing, speak, listen, read, bookmark, note, badge, daily, challenge, typing
create table if not exists public.user_records (
  user_id uuid not null references auth.users (id) on delete cascade,
  collection text not null check (char_length(collection) between 1 and 40),
  key text not null check (char_length(key) between 1 and 400),
  value jsonb,                         -- null = deleted
  updated_ms bigint not null,          -- time of the change on the learner's device
  primary key (user_id, collection, key)
);
-- due-card lookups for one learner
create index if not exists user_records_due on public.user_records (user_id, ((value ->> 'due')::numeric)) where collection = 'srs';

-- keep the newest change when two devices save the same record
create or replace function public.keep_newest() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.updated_ms < old.updated_ms then return old; end if;
  return new;
end $$;
drop trigger if exists user_records_keep_newest on public.user_records;
create trigger user_records_keep_newest before update on public.user_records for each row execute function public.keep_newest();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.user_records enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "read own records" on public.user_records;
create policy "read own records" on public.user_records for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "add own records" on public.user_records;
create policy "add own records" on public.user_records for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "change own records" on public.user_records;
create policy "change own records" on public.user_records for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "delete own records" on public.user_records;
create policy "delete own records" on public.user_records for delete to authenticated using ((select auth.uid()) = user_id);

-- readable views over the records (they follow the same row security)
create or replace view public.user_progress with (security_invoker = true) as
  select user_id, key as lesson_id, coalesce((value ->> 'done')::boolean, false) as completed, (value ->> 'best')::numeric as best_score, to_timestamp(updated_ms / 1000.0) as updated_at
  from public.user_records where collection = 'lesson' and value is not null;
create or replace view public.revision_schedule with (security_invoker = true) as
  select user_id, key as item_id, to_timestamp((value ->> 'due')::numeric / 1000) as due_at, (value ->> 'ivl')::numeric as interval_days, (value ->> 'ease')::numeric as ease, (value ->> 'reps')::int as reps, (value ->> 'lapses')::int as lapses
  from public.user_records where collection = 'srs' and value is not null;
create or replace view public.quiz_attempts with (security_invoker = true) as
  select user_id, to_timestamp(key::numeric / 1000) as taken_at, value ->> 'kind' as kind, (value ->> 'right')::int as correct, (value ->> 'total')::int as total, value -> 'skills' as skills
  from public.user_records where collection = 'attempt' and value is not null;
create or replace view public.mock_attempts with (security_invoker = true) as
  select user_id, to_timestamp(key::numeric / 1000) as taken_at, (value ->> 'level')::int as jlpt_level, value ->> 'title' as title, (value ->> 'pct')::int as percent, value -> 'sections' as sections
  from public.user_records where collection = 'mock' and value is not null;

-- access: signed-in people only, and only through the policies above
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.user_records to authenticated;
grant select on public.user_progress, public.revision_schedule, public.quiz_attempts, public.mock_attempts to authenticated;
revoke all on public.profiles, public.user_records, public.user_progress, public.revision_schedule, public.quiz_attempts, public.mock_attempts from anon;

/* ---------------- course content (optional) ----------------
   The app reads its content from /public/data, which is faster and free to serve.
   These tables hold the same content for reports, an admin screen or an API. Fill them with: npm run seed */
create table if not exists public.jlpt_levels (level int primary key check (level between 1 and 5), name text not null, study_hours text);
create table if not exists public.courses (id text primary key, level int not null references public.jlpt_levels, title text not null, position int not null);
create table if not exists public.modules (id text primary key, level int not null references public.jlpt_levels, title text not null, position int not null);
create table if not exists public.lessons (id text primary key, course_id text not null references public.courses on delete cascade, position int not null, chapter text, title text not null, items jsonb not null);
create table if not exists public.kana (id text primary key, script text not null check (script in ('hiragana', 'katakana')), character text not null, romaji text not null, kind text not null, example jsonb, strokes jsonb not null);
create table if not exists public.kanji (character text primary key, level int not null references public.jlpt_levels, meanings text[] not null, onyomi text[] not null, kunyomi text[] not null, stroke_count int not null, strokes jsonb not null, words jsonb not null, related text[] not null, example jsonb);
create table if not exists public.vocabulary (id text primary key, level int not null references public.jlpt_levels, word text not null, reading text not null, meaning text not null, category text not null, part_of_speech text, example jsonb);
create table if not exists public.grammar (id text primary key, level int not null references public.jlpt_levels, pattern text not null, meaning text not null, structure text not null, usage text not null, content jsonb not null);
create table if not exists public.passages (id text primary key, level int not null references public.jlpt_levels, kind text not null, title text not null, title_en text not null, content jsonb not null);
create table if not exists public.audio_resources (id bigint generated always as identity primary key, text text not null, scope text not null, file text not null, start_seconds numeric not null, duration_seconds numeric not null, unique (scope, text));
create table if not exists public.quizzes (id text primary key, title text not null, builder text not null, description text);
create table if not exists public.mock_exams (id text primary key, level int not null references public.jlpt_levels, title text not null, sections jsonb not null, official boolean not null default false);
create index if not exists kanji_level on public.kanji (level);
create index if not exists vocabulary_level on public.vocabulary (level, category);
create index if not exists lessons_course on public.lessons (course_id, position);

do $$ declare t text; begin
  foreach t in array array['jlpt_levels','courses','modules','lessons','kana','kanji','vocabulary','grammar','passages','audio_resources','quizzes','mock_exams'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "content is public" on public.%I', t);
    execute format('create policy "content is public" on public.%I for select using (true)', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
  end loop;
end $$;
