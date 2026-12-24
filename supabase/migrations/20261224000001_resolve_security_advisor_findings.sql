-- Resolve Supabase database security advisor findings.

-- Reader views: run with the caller's permissions so RLS on the underlying
-- tables is enforced instead of the view owner's elevated permissions.
alter view podcast.episode_overview set (security_invoker = on);
alter view podcast.article_overview set (security_invoker = on);
alter view podcast.script_overview set (security_invoker = on);
alter view podcast.audio_overview set (security_invoker = on);
alter view jobs.attempt_log set (security_invoker = on);
alter view podcast.published_episode_assets set (security_invoker = on);

-- The web app reads published_episode_assets with the service role. The
-- underlying podcast tables are not readable by anon, so remove the view's
-- anon grant rather than exposing those tables.
revoke select on podcast.published_episode_assets from anon;

-- Fix mutable search_path on our trigger function and the pgflow helpers.
alter function podcast.reject_domain_event_mutation()
  set search_path = pg_catalog, pg_temp;

alter function pgflow.cascade_complete_taskless_steps(uuid)
  set search_path = pgflow, pgmq, public, extensions, pg_temp;
alter function pgflow._cascade_force_skip_steps(uuid, text, text)
  set search_path = pgflow, pgmq, public, extensions, pg_temp;
alter function pgflow.ensure_workers()
  set search_path = pgflow, pgmq, public, extensions, pg_temp;
alter function pgflow.get_run_with_states(uuid)
  set search_path = pgflow, pgmq, public, extensions, pg_temp;
alter function pgflow.mark_worker_stopped(uuid)
  set search_path = pgflow, pgmq, public, extensions, pg_temp;
alter function pgflow.set_vt_batch(text, bigint[], integer[])
  set search_path = pgflow, pgmq, public, extensions, pg_temp;
alter function pgflow.start_flow_with_states(text, jsonb, uuid)
  set search_path = pgflow, pgmq, public, extensions, pg_temp;
alter function pgflow.track_worker_function(text)
  set search_path = pgflow, pgmq, public, extensions, pg_temp;

-- Trigger function is not an RPC endpoint. Keep EXECUTE for service_role,
-- which inserts domain events and fires the trigger.
revoke execute on function podcast.notify_domain_events_wake()
  from public, anon, authenticated;
grant execute on function podcast.notify_domain_events_wake() to service_role;

-- pg_net is not relocatable, so move its extension schema by recreating it.
-- Its objects stay in the net schema; only the extension metadata moves out of
-- public so API schemas do not list it.
drop extension pg_net;
create extension pg_net with schema extensions;
