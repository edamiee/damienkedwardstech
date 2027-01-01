// The sabotage-able pipeline behind /break-my-pipeline: seed data, models,
// tests, and preset attacks. Plain data shared by the browser (which runs it
// in DuckDB) and the server (which describes it to the agent).

export const RAW_TABLES = ["raw_customers", "raw_orders", "raw_payments"] as const;
export const MODELS = ["stg_customers", "stg_orders", "stg_payments", "fct_orders", "daily_revenue"] as const;
export type RawTable = (typeof RAW_TABLES)[number];
export type ModelName = (typeof MODELS)[number];

// Every value is a formula over the row number, so each visitor starts from
// byte-identical data.
export const SEED_SQL = `
create table raw_customers as
select
  'C' || lpad(i::varchar, 4, '0') as customer_id,
  'Customer ' || i as name,
  ['North', 'South', 'East', 'West'][1 + i % 4] as region
from range(1, 201) t(i);

create table raw_orders as
select
  i::integer as order_id,
  'C' || lpad((1 + (i * 37) % 200)::varchar, 4, '0') as customer_id,
  ['web', 'mobile', 'store'][1 + i % 3] as source,
  case when i % 11 = 0 then 'refunded' else 'completed' end as status,
  timestamp '2026-09-01 00:10:00' + to_minutes(i * 36) as ordered_at,
  timestamp '2026-09-01 01:00:00' + to_minutes(i * 36) as loaded_at
from range(1, 1201) t(i);

create table raw_payments as
select
  (50000 + i)::integer as payment_id,
  i::integer as order_id,
  ['card', 'paypal', 'bank'][1 + (i * 7) % 5 % 3] as method,
  (1500 + (i * 7919) % 20000)::decimal(12, 2) as amount_cents,
  timestamp '2026-09-01 00:10:00' + to_minutes(i * 36 + 2 + i % 20) as paid_at
from range(1, 1201) t(i);
`;

export const MODEL_SQL: Record<ModelName, string> = {
  stg_customers: `select customer_id, name, region
from raw_customers`,
  stg_orders: `select order_id, customer_id, source, status, ordered_at
from raw_orders`,
  stg_payments: `select payment_id, order_id, method, amount_cents / 100 as amount, paid_at
from raw_payments`,
  fct_orders: `select
  o.order_id, o.customer_id, c.region, o.source, o.status,
  o.ordered_at, p.amount, p.paid_at
from stg_orders o
join stg_customers c on c.customer_id = o.customer_id
left join stg_payments p on p.order_id = o.order_id`,
  daily_revenue: `select
  ordered_at::date as day, region,
  count(*) as orders, sum(amount) as revenue
from fct_orders
where status = 'completed'
group by all`,
};

// Each query counts bad rows; zero passes.
export const TESTS: { id: string; model: ModelName; label: string; sql: string }[] = [
  {
    id: "stg_customers_unique",
    model: "stg_customers",
    label: "customer_id is unique and never null",
    sql: "select count(*) - count(distinct customer_id) from stg_customers",
  },
  {
    id: "stg_orders_unique",
    model: "stg_orders",
    label: "order_id is unique and never null",
    sql: "select count(*) - count(distinct order_id) from stg_orders",
  },
  {
    id: "stg_orders_customer_exists",
    model: "stg_orders",
    label: "every customer_id exists in stg_customers",
    sql: "select count(*) from stg_orders o where not exists (select 1 from stg_customers c where c.customer_id = o.customer_id)",
  },
  {
    id: "stg_orders_status",
    model: "stg_orders",
    label: "status is 'completed' or 'refunded'",
    sql: "select count(*) from stg_orders where status is null or status not in ('completed', 'refunded')",
  },
  {
    id: "stg_payments_unique",
    model: "stg_payments",
    label: "payment_id is unique and never null",
    sql: "select count(*) - count(distinct payment_id) from stg_payments",
  },
  {
    id: "stg_payments_amount",
    model: "stg_payments",
    label: "amount is between $10 and $250",
    sql: "select count(*) from stg_payments where amount is null or amount not between 10 and 250",
  },
  {
    id: "fct_orders_unique",
    model: "fct_orders",
    label: "one row per order",
    sql: "select count(*) - count(distinct order_id) from fct_orders",
  },
  {
    id: "fct_orders_paid_after_ordered",
    model: "fct_orders",
    label: "every order is paid, and never before it was placed",
    sql: "select count(*) from fct_orders where paid_at is null or paid_at < ordered_at",
  },
  {
    id: "daily_revenue_ledger",
    model: "daily_revenue",
    label: "orders and revenue match finance_ledger for every day and region",
    sql: `select count(*) from daily_revenue d
full join finance_ledger l on l.day = d.day and l.region = d.region
where d.orders is distinct from l.orders
   or round(d.revenue::double, 2) is distinct from round(l.revenue::double, 2)`,
  },
];

export const SABOTAGES: { id: string; label: string; sql: string }[] = [
  {
    id: "rename",
    label: "Rename a column",
    sql: "alter table raw_orders rename customer_id to cust_ref",
  },
  {
    id: "duplicate",
    label: "Duplicate the orders",
    sql: "insert into raw_orders\nselect * replace (loaded_at + interval 1 day as loaded_at)\nfrom raw_orders where order_id % 4 = 0",
  },
  {
    id: "timezone",
    label: "Shift a timezone",
    sql: "update raw_orders set ordered_at = ordered_at + interval 5 hour\nwhere source = 'mobile'",
  },
  {
    id: "join-key",
    label: "Poison a join key",
    sql: "update raw_orders set customer_id = lower(customer_id) || ' '\nwhere order_id % 4 = 0",
  },
  {
    id: "units",
    label: "Mix up dollars and cents",
    sql: "update raw_payments set amount_cents = amount_cents / 100\nwhere method = 'paypal'",
  },
];

export const MAX_SABOTAGE_CHARS = 1000;

const SABOTAGE_STATEMENT =
  /^(update|insert\s+into|delete\s+from|truncate|alter\s+table|drop\s+table(\s+if\s+exists)?|create\s+or\s+replace\s+table)\s+raw_(customers|orders|payments)\b/i;

// Visitors may do anything to the raw tables, but not to the referee: no
// redefining count(), no editing the tests' own inputs.
export function checkSabotage(sql: string): string | null {
  const statements = sql.split(";").map((s) => s.trim()).filter(Boolean);
  if (statements.length === 0) return "Write some SQL first.";
  if (sql.length > MAX_SABOTAGE_CHARS) return `Keep it under ${MAX_SABOTAGE_CHARS} characters.`;
  if (!statements.every((s) => SABOTAGE_STATEMENT.test(s))) {
    return "Only raw_customers, raw_orders and raw_payments are fair game. Start each statement with UPDATE, INSERT INTO, DELETE FROM, ALTER TABLE, DROP TABLE or CREATE OR REPLACE TABLE.";
  }
  return null;
}

export type Outcome = "fixed" | "stumped" | "data_loss";

export type AgentCall = { id: string; name: string; input: Record<string, unknown> };

// One thing the agent did, as shown live and in a replay.
export type Step = { name: string; input: Record<string, unknown>; result?: string };

export type AgentReply = {
  state: string;
  signature: string;
  calls: AgentCall[];
  costUsd: number;
  durationMs: number;
  outcome: Outcome | null;
  incidentId: string | null; // null when the run couldn't be saved
};

// The client sends this prefix when the tests confirm a resolve() call.
export const RESOLVE_ACCEPTED = "ACCEPTED";
