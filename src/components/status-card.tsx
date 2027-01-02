const CARD = "rounded-sm border border-line bg-surface p-4";

// One line of health or activity with a coloured dot, for /agent-activity and
// /ai-ops. With an href the whole card links out.
export function StatusCard({
  title,
  dot,
  href,
  children,
}: {
  title: string;
  dot: "bg-teal-soft" | "bg-rust" | "bg-line";
  href?: string;
  children: React.ReactNode;
}) {
  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="font-data text-[11.5px] font-semibold uppercase tracking-[0.06em] text-teal">
          {title}
        </p>
        <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      </div>
      <p className="mt-1.5 text-[13px] text-muted">{children}</p>
    </>
  );

  if (!href) return <div className={CARD}>{content}</div>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`${CARD} transition-colors hover:border-teal`}
    >
      {content}
    </a>
  );
}
