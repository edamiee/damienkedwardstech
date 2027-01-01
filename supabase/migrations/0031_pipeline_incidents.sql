-- Finished runs of /break-my-pipeline: backs the scoreboard and the
-- shareable replay pages. Stumped runs double as eval cases for the agent.
create table public.pipeline_incidents (
  id uuid primary key,
  sabotage_label text not null,
  sabotage_sql text not null,
  outcome text not null check (outcome in ('fixed', 'stumped', 'data_loss')),
  steps jsonb not null,
  duration_ms int not null,
  cost_usd numeric(10,6) not null,
  created_at timestamptz not null default now()
);

create index pipeline_incidents_outcome_idx on public.pipeline_incidents (outcome);

alter table public.pipeline_incidents enable row level security;

-- No public policy: visitors reach single rows by unguessable id through the
-- service-role client, same as /ai-ops does for ai_usage_log.
create policy "admin full access to pipeline incidents" on public.pipeline_incidents
  for all using (public.is_admin()) with check (public.is_admin());
