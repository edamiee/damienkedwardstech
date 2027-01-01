import * as duckdb from "@duckdb/duckdb-wasm";
import {
  MODEL_SQL,
  MODELS,
  RAW_TABLES,
  RESOLVE_ACCEPTED,
  SEED_SQL,
  TESTS,
  type AgentCall,
  type ModelName,
  type RawTable,
} from "@/lib/pipeline-lab";

const QUERY_TIMEOUT_MS = 15_000;
const MAX_ROWS = 20;

export type PipelineStatus = {
  rawRows: Record<RawTable, number | null>; // null = table is gone
  buildErrors: Partial<Record<ModelName, string>>;
  failures: { model: ModelName; label: string; detail: string }[];
};

export const isHealthy = (s: PipelineStatus) => s.failures.length === 0;

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

// The whole warehouse: DuckDB compiled to WebAssembly, in a worker in the
// visitor's tab. Nothing typed here ever reaches a real database.
export class PipelineDb {
  private models = { ...MODEL_SQL };
  private ledgerSql = "";

  private constructor(
    private worker: Worker,
    private conn: duckdb.AsyncDuckDBConnection
  ) {}

  static async boot(): Promise<PipelineDb> {
    const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
    // Browsers refuse cross-origin workers, so wrap the CDN script in a blob.
    const workerUrl = URL.createObjectURL(
      new Blob([`importScripts("${bundle.mainWorker}");`], { type: "text/javascript" })
    );
    const worker = new Worker(workerUrl);
    try {
      const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
      await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
      const self = new PipelineDb(worker, await db.connect());
      await self.run(SEED_SQL);
      for (const model of MODELS) await self.build(model);
      await self.signLedger();
      return self;
    } catch (err) {
      worker.terminate();
      throw err;
    } finally {
      URL.revokeObjectURL(workerUrl);
    }
  }

  close() {
    this.worker.terminate();
  }

  async sabotage(sql: string) {
    await this.run(sql);
  }

  // Rebuild every model in order, then run every test.
  async rebuild(): Promise<PipelineStatus> {
    const status: PipelineStatus = {
      rawRows: { raw_customers: null, raw_orders: null, raw_payments: null },
      buildErrors: {},
      failures: [],
    };
    await this.run(this.ledgerSql);
    for (const table of RAW_TABLES) {
      try {
        status.rawRows[table] = Number((await this.rows(`select count(*) as n from ${table}`))[0].n);
      } catch {
        // Dropped by the visitor; the models that read it will say so.
      }
    }
    for (const model of MODELS) {
      try {
        await this.build(model);
      } catch (err) {
        status.buildErrors[model] = message(err);
      }
    }
    for (const test of TESTS) {
      if (status.buildErrors[test.model]) {
        status.failures.push({ model: test.model, label: test.label, detail: "model did not build" });
        continue;
      }
      try {
        const [row] = await this.rows(`select (${test.sql})::bigint as n`);
        if (Number(row.n) !== 0) {
          status.failures.push({ model: test.model, label: test.label, detail: `${row.n} bad rows` });
        }
      } catch (err) {
        status.failures.push({ model: test.model, label: test.label, detail: message(err) });
      }
    }
    return status;
  }

  async execute(call: AgentCall): Promise<{ result: string; status?: PipelineStatus }> {
    const sql = String(call.input.sql ?? "").trim().replace(/;+$/, "");
    try {
      if (call.name === "query") return { result: await this.preview(sql) };

      if (call.name === "patch_model") {
        const model = call.input.model as ModelName;
        if (!MODELS.includes(model)) return { result: `Rejected: no model named ${model}.` };
        if (!/^(select|with|from)\b/i.test(sql)) return { result: "Rejected: a model is a single SELECT statement." };
        if (/finance_ledger/i.test(sql)) return { result: "Rejected: models may not read finance_ledger." };
        this.models[model] = sql;
        const status = await this.rebuild();
        return { result: report(status), status };
      }

      if (call.name === "resolve") {
        const status = await this.rebuild();
        return isHealthy(status)
          ? { result: `${RESOLVE_ACCEPTED}: all ${TESTS.length} tests pass.`, status }
          : { result: `Rejected, tests are still failing.\n${report(status)}`, status };
      }
      return { result: `Error: unknown tool ${call.name}` };
    } catch (err) {
      return { result: `Error: ${message(err)}` };
    }
  }

  private build(model: ModelName) {
    // Dropped first so a failed build can't leave last run's good table behind.
    return this.run(`drop table if exists ${model}; create table ${model} as (${this.models[model]}\n)`);
  }

  // Finance closes the books on the clean data. Kept in memory, not just in
  // the database, and restored before every test run.
  private async signLedger() {
    const rows = await this.rows(
      "select day::varchar as day, region, orders::integer as orders, revenue::double as revenue from daily_revenue order by all"
    );
    const values = rows.map((r) => `(date '${r.day}', '${r.region}', ${r.orders}, ${r.revenue}::double)`);
    this.ledgerSql = `create or replace table finance_ledger as
select * from (values ${values.join(", ")}) t(day, region, orders, revenue)`;
  }

  private async preview(sql: string): Promise<string> {
    if (!/^(select|with|from|describe|summarize|show)\b/i.test(sql)) return "Rejected: read-only queries only.";
    const rows = await this.rows(`select columns(*)::varchar from (${sql}\n) limit ${MAX_ROWS + 1}`);
    if (rows.length === 0) return "0 rows";
    const lines = rows.slice(0, MAX_ROWS).map((r) => Object.values(r).map((v) => v ?? "NULL").join(" | "));
    return [
      Object.keys(rows[0]).join(" | "),
      ...lines,
      ...(rows.length > MAX_ROWS ? [`(first ${MAX_ROWS} rows only)`] : []),
    ].join("\n");
  }

  private async rows(sql: string): Promise<Record<string, unknown>[]> {
    return (await this.run(sql)).toArray().map((row) => row.toJSON());
  }

  private async run(sql: string) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Query timed out.")), QUERY_TIMEOUT_MS);
    });
    try {
      return await Promise.race([this.conn.query(sql), timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}

// The same plain-text report is the agent's page and its feedback after a patch.
export function report(status: PipelineStatus): string {
  if (isHealthy(status)) return `All ${TESTS.length} tests pass.`;
  return [
    `${status.failures.length} of ${TESTS.length} tests failing:`,
    ...status.failures.map((f) => `- ${f.model}: ${f.label} (${f.detail})`),
    ...Object.entries(status.buildErrors).map(([model, err]) => `\n${model} failed to build: ${err}`),
  ].join("\n");
}
