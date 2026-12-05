begin;

-- One bounded snapshot of aggregate counts. No base rows leave Postgres and
-- PostgREST's row limit cannot truncate the inputs or the resulting totals.
-- SECURITY DEFINER gives access to auth.users for real registration counts.
create function public.admin_statistics(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  zone constant text := 'Europe/Warsaw';
  since timestamptz;
  until_at timestamptz;
  today date := (now() at time zone zone)::date;
  report jsonb := '{"version": 1}'::jsonb;
  section jsonb;
begin
  if p_from is null or p_to is null or p_from > p_to or p_to > today
    or p_from < date '2026-01-01' or p_to - p_from >= 90 then
    raise exception 'Invalid statistics range' using errcode = '22023';
  end if;
  since := p_from::timestamp at time zone zone;
  until_at := least((p_to + 1)::timestamp at time zone zone, statement_timestamp());

  begin
    with accounts as (
      select (created_at at time zone zone)::date as day
      from auth.users where created_at >= since and created_at < until_at
    )
    select jsonb_build_object(
      'current', (select count(*) from auth.users),
      'registered', (select count(*) from accounts),
      'daily', coalesce((select jsonb_object_agg(day, n) from (select day, count(*) as n from accounts group by 1) d), '{}')
    ) into section;
    report := report || jsonb_build_object('accounts', section);
  exception when undefined_table or undefined_column or invalid_schema_name then
    null;
  end;

  begin
    with results_in_range as (
      select (created_at at time zone zone)::date as day, version, proxy, score, retake, species, region
      from public.results where created_at >= since and created_at < until_at
    )
    select jsonb_build_object(
      'lifetime', (select count(*) from public.results),
      'recorded', count(*),
      'average', round(avg(score), 1),
      'retakes', count(*) filter (where retake),
      'hybrids', count(*) filter (where cardinality(species) = 2),
      'modes', coalesce((
        select jsonb_object_agg(mode, n) from (
          select
            case when version = 3 then 'table' when version = 1 then 'legacy'
              when version = 2 and proxy then 'proxy' when version = 2 then 'self' else 'other' end as mode,
            count(*) as n
          from results_in_range group by 1
        ) m
      ), '{}'),
      'species', coalesce((
        select jsonb_object_agg(key, n) from (
          select unnest(species) as key, count(*) as n from results_in_range
          group by 1 order by n desc, key limit 6
        ) s
      ), '{}'),
      'regions', coalesce((
        select jsonb_object_agg(region, n) from (
          select region, count(*) as n from results_in_range where region is not null
          group by 1 order by n desc, region limit 6
        ) r
      ), '{}'),
      'daily', coalesce((select jsonb_object_agg(day, n) from (select day, count(*) as n from results_in_range group by 1) d), '{}')
    ) into section from results_in_range;
    report := report || jsonb_build_object('results', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    with votes_in_range as (
      select (created_at at time zone zone)::date as day, verdict, case_slug, user_id
      from public.verdicts where created_at >= since and created_at < until_at
    )
    select jsonb_build_object(
      'lifetime', (select count(*) from public.verdicts),
      'votes', count(*),
      'linkedVotes', count(user_id),
      'choices', coalesce((select jsonb_object_agg(verdict, n) from (select verdict, count(*) as n from votes_in_range group by 1) v), '{}'),
      'cases', coalesce((
        select jsonb_object_agg(case_slug, n) from (
          select case_slug, count(*) as n from votes_in_range group by 1 order by n desc, case_slug limit 6
        ) c
      ), '{}'),
      'daily', coalesce((select jsonb_object_agg(day, n) from (select day, count(*) as n from votes_in_range group by 1) d), '{}')
    ) into section from votes_in_range;
    report := report || jsonb_build_object('verdicts', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    select jsonb_build_object(
      'received', count(*) filter (where created_at >= since and created_at < until_at),
      'pending', count(*) filter (where status = 'nowe'),
      'statuses', coalesce((
        select jsonb_object_agg(status, n) from (
          select status, count(*) as n from public.case_submissions
          where created_at >= since and created_at < until_at group by 1
        ) s
      ), '{}')
    ) into section from public.case_submissions;
    report := report || jsonb_build_object('submissions', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    with sightings_in_range as (
      select observed_on, species, region, user_id from public.sightings
      where observed_on between p_from and p_to
    )
    select jsonb_build_object(
      'reported', count(*),
      'observers', count(distinct user_id),
      'species', coalesce((
        select jsonb_object_agg(species, n) from (
          select species, count(*) as n from sightings_in_range group by 1 order by n desc, species limit 6
        ) s
      ), '{}'),
      'regions', coalesce((
        select jsonb_object_agg(region, n) from (
          select region, count(*) as n from sightings_in_range where region is not null
          group by 1 order by n desc, region limit 6
        ) r
      ), '{}'),
      'daily', coalesce((select jsonb_object_agg(observed_on, n) from (select observed_on, count(*) as n from sightings_in_range group by 1) d), '{}')
    ) into section from sightings_in_range;
    report := report || jsonb_build_object('sightings', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    select jsonb_build_object('actions', coalesce(jsonb_object_agg(kind, n), '{}'))
    into section from (
      select kind, sum(n) as n from public.tallies where day between p_from and p_to
      group by 1 order by n desc, kind limit 20
    ) t;
    report := report || jsonb_build_object('tallies', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    select jsonb_build_object(
      'current', count(*),
      'added', count(*) filter (where saved_at >= since and saved_at < until_at),
      'kinds', coalesce((
        select jsonb_object_agg(kind, n) from (
          select kind, count(*) as n from public.saved_items where saved_at >= since and saved_at < until_at group by 1
        ) k
      ), '{}')
    ) into section from public.saved_items;
    report := report || jsonb_build_object('savedItems', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    select jsonb_build_object(
      'current', count(*),
      'added', count(*) filter (where saved_at >= since and saved_at < until_at)
    ) into section from public.saved_results;
    report := report || jsonb_build_object('savedResults', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    select jsonb_build_object(
      'activeFamilies', count(*) filter (where kind = 'family' and expires_at > now()),
      'activeTeams', count(*) filter (where kind = 'team' and expires_at > now()),
      'createdFamilies', count(*) filter (where kind = 'family' and created_at >= since and created_at < until_at),
      'createdTeams', count(*) filter (where kind = 'team' and created_at >= since and created_at < until_at),
      'activeMembers', (
        select count(*) from public.family_members m join public.family_groups g on g.id = m.group_id
        where g.expires_at > now()
      ),
      'joins', (select count(*) from public.family_members where joined_at >= since and joined_at < until_at)
    ) into section from public.family_groups;
    report := report || jsonb_build_object('groups', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    with votes_in_range as (
      select year, phrase from public.word_votes where created_at >= since and created_at < until_at
    )
    select jsonb_build_object(
      'votes', (select count(*) from votes_in_range),
      'years', coalesce((select jsonb_object_agg(year, n) from (select year, count(*) as n from votes_in_range group by 1) y), '{}'),
      'nominees', coalesce((
        select jsonb_object_agg(key, n) from (
          select year::text || '/' || phrase as key, count(*) as n from votes_in_range
          group by 1 order by n desc, key limit 6
        ) p
      ), '{}')
    ) into section;
    report := report || jsonb_build_object('words', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    with pages_in_range as (
      select day, user_id from public.calendar_pages where day between p_from and p_to
    )
    select jsonb_build_object(
      'pages', count(*),
      'readers', count(distinct user_id),
      'daily', coalesce((select jsonb_object_agg(day, n) from (select day, count(*) as n from pages_in_range group by 1) d), '{}')
    ) into section from pages_in_range;
    report := report || jsonb_build_object('calendar', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    select jsonb_build_object(
      'active', count(*) filter (where newsletter),
      'optedIn', count(*) filter (where newsletter and newsletter_at >= since and newsletter_at < until_at)
    ) into section from public.profiles;
    report := report || jsonb_build_object('profileNewsletter', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    select jsonb_build_object(
      'confirmed', count(confirmed_at),
      'pending', count(*) filter (where confirmed_at is null),
      'signedUp', count(*) filter (where created_at >= since and created_at < until_at),
      'confirmedInRange', count(*) filter (where confirmed_at >= since and confirmed_at < until_at),
      'editions', coalesce((
        select jsonb_object_agg(edition, n) from (
          select edition, count(*) as n from public.newsletter_guests where confirmed_at is not null group by 1
        ) e
      ), '{}')
    ) into section from public.newsletter_guests;
    report := report || jsonb_build_object('guestNewsletter', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  begin
    select jsonb_build_object(
      'issues', count(*), 'recipients', coalesce(sum(recipients), 0), 'sent', coalesce(sum(sent), 0)
    ) into section from public.bulletin_issues where week between p_from and p_to;
    report := report || jsonb_build_object('issues', section);
  exception when undefined_table or undefined_column then
    null;
  end;

  return report;
end;
$$;

revoke all on function public.admin_statistics(date, date) from public, anon, authenticated;
grant execute on function public.admin_statistics(date, date) to service_role;

commit;
