import Link from "next/link";
import { getSiteContent } from "@/lib/site-content";
import { parsePairs } from "@/lib/content-pairs";
import { getHomeServices } from "@/lib/home-services";
import { getLatestHermesActivity } from "@/lib/hermes-activity";
import { getTestimonials } from "@/lib/testimonials";
import { formatRelativeTime } from "@/lib/format-relative-time";
import { TerrainHero } from "@/components/terrain-hero";
import { NewsletterForm } from "@/components/newsletter-form";

export default async function HomePage() {
  const [content, services, hermesActivity] = await Promise.all([
    getSiteContent(),
    getHomeServices(),
    getLatestHermesActivity(),
  ]);

  const testimonials =
    content.testimonials_enabled === "true" ? await getTestimonials() : [];
  const aiNews = parsePairs(content.ai_news_links).map((item) => ({
    title: item.title,
    link: item.detail,
    source: (() => {
      try {
        return new URL(item.detail).hostname.replace(/^www\./, "");
      } catch {
        return "";
      }
    })(),
  }));

  return (
    <div className="mx-auto max-w-4xl px-6">
      <section className="relative overflow-hidden py-20 lg:pr-[46%]">
        <TerrainHero />
        <div className="relative z-10">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-rust">
            {content.home_eyebrow}
          </p>
          <h1 className="max-w-[16ch] text-balance font-display text-4xl font-normal leading-tight sm:text-5xl">
            {content.home_heading}
          </h1>
          <p className="mt-5 max-w-[48ch] text-[15.5px] text-muted">
            {content.home_subheading}
          </p>
          {content.now_line && (
            <p className="mt-3 max-w-[48ch] text-sm text-teal">
              <span className="font-semibold">Now:</span> {content.now_line}
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/writing"
              className="inline-flex items-center gap-2 rounded-sm bg-teal px-5 py-2.5 text-sm font-semibold text-ground"
            >
              Read my writing →
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-sm border border-line px-5 py-2.5 text-sm font-semibold"
            >
              Get in touch
            </Link>
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-start gap-6 rounded-sm border border-line bg-surface px-6 py-4 text-[12.5px]">
        <span className="inline-flex items-start gap-2 text-muted">
          <span className="mt-[5px] inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-teal" />
          <span>Published work — open to everyone</span>
        </span>
        <span className="inline-flex items-start gap-2 text-muted">
          <span className="mt-[5px] inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-rust" />
          <span>
            {content.uncharted_heading} — <Link href="/projects" className="text-rust underline">sign in</Link> {content.uncharted_body}
          </span>
        </span>
        {hermesActivity && (
          <span className="inline-flex items-start gap-2 text-muted">
            <span className="mt-[5px] inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-teal-soft" />
            <span>
              {content.hermes_activity_label}{" "}
              <Link href={hermesActivity.href} className="text-teal underline">
                {hermesActivity.title}
              </Link>
              , {formatRelativeTime(hermesActivity.updatedAt)}
            </span>
          </span>
        )}
      </section>

      <section className="mt-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-sm border border-rust bg-surface px-6 py-5">
        <div>
          <h2 className="font-display text-xl">Break my pipeline</h2>
          <p className="mt-1 max-w-[52ch] text-sm text-muted">
            Sabotage a real data pipeline in your browser, then watch an AI agent track down what
            you did and fix it.
          </p>
        </div>
        <Link
          href="/break-my-pipeline"
          className="inline-flex items-center rounded-sm bg-rust px-5 py-2.5 text-sm font-semibold text-ground"
        >
          Try to stump it →
        </Link>
      </section>

      <section className="mt-8 border-l-2 border-teal py-8 pl-5">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-teal">
          Note of the week
        </p>
        <p className="mt-2 max-w-[55ch] font-display text-lg italic leading-snug text-fg">
          {content.weekly_ai_insight}
        </p>
        {content.newsletter_capture_enabled === "true" && <NewsletterForm />}
      </section>

      <section className="py-14">
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.12em] text-teal">
          What I do
        </h2>
        <div className="grid gap-6 sm:grid-cols-3">
          {services.map((item) => (
            <div key={item.id}>
              <h3 className="font-display text-lg">{item.title}</h3>
              <p className="mt-1.5 text-sm text-muted">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {testimonials.length > 0 && (
        <section className="border-t border-line py-14">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.12em] text-teal">
            What people say
          </h2>
          <div className="grid gap-8 sm:grid-cols-2">
            {testimonials.map((t) => (
              <blockquote key={t.id} className="border-l-2 border-teal pl-5">
                <p className="font-display text-lg italic leading-snug text-fg">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <footer className="mt-3 text-sm text-muted">
                  {t.author_name}
                  {t.author_title && `, ${t.author_title}`}
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {aiNews.length > 0 && (
        <section className="border-t border-line py-14">
          <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.12em] text-teal">
            Latest in AI
          </h2>
          <ul className="max-h-[20rem] divide-y divide-line overflow-y-auto rounded-sm border border-line">
            {aiNews.map((item) => (
              <li key={item.link} className="px-4 py-3.5">
                <a
                  href={item.link}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-baseline justify-between gap-4"
                >
                  <span className="text-sm group-hover:text-teal">{item.title}</span>
                  <span className="whitespace-nowrap font-data text-[11px] text-muted">
                    {item.source}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
