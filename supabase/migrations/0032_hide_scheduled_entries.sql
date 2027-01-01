-- Scheduled entries (published, publish_at in the future) were only hidden by
-- the app's own liveFilter(); the anon key could read them early over the REST
-- API. Enforce the same rule in RLS.
begin;

alter policy "public reads published posts" on public.posts
  using ((published and (publish_at is null or publish_at <= now())) or public.is_admin());

alter policy "public reads published case studies" on public.case_studies
  using ((published and (publish_at is null or publish_at <= now())) or public.is_admin());

commit;
