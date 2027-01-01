import { RESOLVE_ACCEPTED, type Outcome, type Step } from "@/lib/pipeline-lab";

const text = (value: unknown) => (typeof value === "string" ? value : "");

function Code({ children, tone = "muted" }: { children: string; tone?: "muted" | "teal" }) {
  return (
    <pre
      className={`mt-2 max-h-56 max-w-full overflow-auto rounded-sm border border-line bg-ground p-3 font-data text-[11.5px] leading-relaxed ${
        tone === "teal" ? "text-teal" : "text-muted"
      }`}
    >
      {children}
    </pre>
  );
}

function StepBody({ step }: { step: Step }) {
  const { name, input, result } = step;

  if (name === "query") {
    return (
      <>
        <p className="text-sm">{text(input.why)}</p>
        <details className="mt-1">
          <summary className="cursor-pointer text-[12.5px] text-muted hover:text-teal">Query and result</summary>
          <Code>{text(input.sql)}</Code>
          {result && <Code>{result}</Code>}
        </details>
      </>
    );
  }

  if (name === "patch_model") {
    return (
      <>
        <p className="text-sm">{text(input.why)}</p>
        <Code tone="teal">{text(input.sql)}</Code>
        {result && <p className="mt-1.5 text-[12.5px] text-muted">{result.split("\n")[0]}</p>}
      </>
    );
  }

  if (name === "resolve") {
    return (
      <>
        <p className="text-sm">{text(input.root_cause)}</p>
        <p className="mt-1 text-sm">{text(input.fix)}</p>
        {result && !result.startsWith(RESOLVE_ACCEPTED) && (
          <p className="mt-1.5 text-[12.5px] text-rust">Rejected. Tests are still failing.</p>
        )}
      </>
    );
  }

  return <p className="text-sm">{text(input.summary)}</p>;
}

const STEP_LABELS: Record<string, string> = {
  query: "Investigate",
  patch_model: "Patch",
  resolve: "Root cause",
  escalate: "Escalate",
};

export function IncidentSteps({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex flex-col divide-y divide-line">
      {steps.map((step, i) => (
        <li key={i} className="py-3 first:pt-0">
          <p className="mb-0.5 font-data text-[12px] text-teal">
            {STEP_LABELS[step.name] ?? step.name}
            {step.name === "patch_model" && ` ${text(step.input.model)}`}
          </p>
          <StepBody step={step} />
        </li>
      ))}
    </ol>
  );
}

const OUTCOMES: Record<Outcome, { title: string; className: string }> = {
  fixed: { title: "Fixed. Every test passes.", className: "bg-teal" },
  stumped: { title: "Stumped. Humans win this one.", className: "bg-rust" },
  data_loss: { title: "Data destroyed. No SQL can bring it back, so this one doesn't count.", className: "bg-rust" },
};

export function OutcomeBanner({
  outcome,
  seconds,
  costUsd,
  children,
}: {
  outcome: Outcome;
  seconds: number;
  costUsd: number;
  children?: React.ReactNode;
}) {
  const { title, className } = OUTCOMES[outcome];
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-sm px-4 py-3 text-sm text-ground ${className}`}
    >
      <p>
        <span className="font-semibold">{title}</span> {seconds}s, ${costUsd.toFixed(3)} of Claude.
      </p>
      {children}
    </div>
  );
}
