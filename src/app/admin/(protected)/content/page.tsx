import type { ReactNode } from "react";
import { getSiteContent, SITE_CONTENT_DEFAULTS, type SiteContentKey } from "@/lib/site-content";
import { Area, Field, Section } from "../fields";
import { saveSiteContent, regenerateWeeklyInsight } from "./actions";

const MONO_LIST = "font-data text-[13px]";

function Note({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted">{children}</p>;
}

function AdminLink({ href }: { href: string }) {
  return (
    <a href={href} className="text-teal hover:underline">
      {href}
    </a>
  );
}

function SiteLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-teal hover:underline">
      {href} ↗
    </a>
  );
}

export default async function AdminSiteContentPage() {
  const content = await getSiteContent();
  const text = (name: SiteContentKey) => ({ name, defaultValue: content[name] });

  // A flag counts as its default until it's explicitly set the other way.
  const toggle = (name: SiteContentKey, label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        name={name}
        defaultChecked={
          SITE_CONTENT_DEFAULTS[name] === "true" ? content[name] !== "false" : content[name] === "true"
        }
        className="h-4 w-4 accent-teal"
      />
      {label}
    </label>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-2xl">Site content</h1>
      <p className="mt-1 text-sm text-muted">
        Edits go live immediately — no redeploy needed.
      </p>

      {/* Separate form: as the first button in the main one, Enter in any
          field would trigger "Regenerate now" instead of Save. */}
      <form id="regenerate-weekly-insight" action={regenerateWeeklyInsight} />
      <form action={saveSiteContent} className="mt-8 flex flex-col gap-8">
        <Section title="Site identity">
          <Field label="Name (header, footer, and browser tab title)" {...text("site_name")} />
        </Section>

        <Section title="Status bar">
          <Note>The &quot;Uncharted&quot; line under the hero, next to the sign-in link.</Note>
          <Field label="Label" {...text("uncharted_heading")} />
          <Field label='Text (shown after the "sign in" link)' {...text("uncharted_body")} />
          <Field
            label='"Last published by..." label (shown before the linked title, only when something agent-published exists to show)'
            {...text("hermes_activity_label")}
          />
        </Section>

        <Section title="Chat widget">
          {toggle("chat_enabled", "Show the chat button on public pages")}
          <Field label="Header (shown at the top of the chat panel)" {...text("chat_header")} />
          <Field label="Subheader" {...text("chat_subheader")} />
          <Field
            label="Example question (shown before the visitor asks anything)"
            {...text("chat_example_question")}
          />
          <Note>
            Answers are grounded in the{" "}
            <a href="/admin/chat-index" className="text-teal hover:underline">
              chat index
            </a>{" "}
            — keep it rebuilt after publishing new content.
          </Note>
        </Section>

        <Section title="Newsletter">
          {toggle("newsletter_capture_enabled", "Show the signup form on the homepage")}
          {toggle(
            "newsletter_sending_enabled",
            "Actually email subscribers the weekly note (needs a verified sender below)"
          )}
          <Field
            label="From address (must be a Resend-verified sender, e.g. Damien <hello@damienkedwards.tech>)"
            placeholder="Name <hello@yourdomain.com>"
            mono="font-data text-sm"
            {...text("newsletter_from_email")}
          />
          <Note>
            Both start off. Turning on signup just shows the form and stores
            emails — turning on sending also requires{" "}
            <code className="font-data">RESEND_API_KEY</code> to be set and a
            from address verified in Resend, or sending silently no-ops.
            Subscribers are listed at <AdminLink href="/admin/subscribers" />.
          </Note>
        </Section>

        <Section title="Testimonials">
          {toggle("testimonials_enabled", "Show the testimonials section on the homepage")}
          <Note>
            Off by default. Add quotes at <AdminLink href="/admin/testimonials" />{" "}
            — the section only renders once this is on and at least one is visible.
          </Note>
        </Section>

        <Section title="Homepage hero">
          <Field label="Eyebrow (small label above the headline)" {...text("home_eyebrow")} />
          <Area label="Headline" rows={2} {...text("home_heading")} />
          <Area label="Subheading" rows={3} {...text("home_subheading")} />
          <Field
            label="Now (one short line — what you're building or exploring currently; leave blank to hide it)"
            placeholder="Building an agent that..."
            {...text("now_line")}
          />
        </Section>

        <Section title='"Latest in AI" homepage block'>
          <Area
            label={
              <>
                Links — one per line, as{" "}
                <code className="font-data">Title | https://…</code>. The source
                label shown next to each link is derived from the URL&apos;s
                domain. Leave blank to hide the whole section.
              </>
            }
            rows={5}
            placeholder="Anthropic News | https://www.anthropic.com/news"
            mono={MONO_LIST}
            {...text("ai_news_links")}
          />
        </Section>

        <Section title="Weekly AI note">
          <Note>
            Regenerated automatically every Monday via Claude. Edit it
            directly here, or regenerate it on demand — regenerating
            ignores whatever&apos;s typed below and doesn&apos;t need Save.
          </Note>
          <Area label="Current note" rows={2} {...text("weekly_ai_insight")} />
          <button
            type="submit"
            form="regenerate-weekly-insight"
            className="self-start rounded-sm border border-teal px-4 py-2 text-sm font-semibold text-teal"
          >
            Regenerate now
          </button>
        </Section>

        <Section title="About page">
          <Area
            label={
              <>
                Body (one paragraph per line) — use{" "}
                <code className="font-data">[text](url)</code> for links
              </>
            }
            rows={8}
            mono="font-data text-sm"
            {...text("about_body")}
          />
          <Area
            label={
              <>
                &quot;What I do&quot; cards — one per line, as{" "}
                <code className="font-data">
                  Title | body | build-log link title | build-log slug
                </code>
                . Mirrors the homepage&apos;s three service cards, but each one
                here links to the build log entry that backs it up.
              </>
            }
            rows={6}
            mono={MONO_LIST}
            {...text("about_capabilities")}
          />
          <Field label="Skills & tools (comma-separated)" {...text("about_skills")} />
          <Field
            label="Resume link (PDF or Google Doc URL — leave blank to hide the button)"
            type="url"
            placeholder="https://…"
            {...text("resume_url")}
          />
          <Area
            label={
              <>
                &quot;Also published elsewhere&quot; links — one per line, as{" "}
                <code className="font-data">Title | https://…</code>. Leave blank
                to hide the whole section.
              </>
            }
            rows={4}
            placeholder="My Post on Company Blog | https://example.com/blog/post"
            mono={MONO_LIST}
            {...text("about_elsewhere_links")}
          />
        </Section>

        <Section title="Contact page">
          <Area label="Intro text" rows={2} {...text("contact_intro")} />
          <Field label="Contact email" type="email" {...text("contact_email")} />
          <Field
            label="LinkedIn URL (leave blank to hide the button)"
            type="url"
            placeholder="https://www.linkedin.com/in/…"
            {...text("contact_linkedin")}
          />
        </Section>

        <Section title="Business inquiries">
          {toggle(
            "business_inquiry_enabled",
            "Ask project type, budget, and timeline on the contact form"
          )}
          <Area
            label="Note shown above those fields"
            rows={2}
            {...text("business_inquiry_intro")}
          />
          <Note>
            Off by default — the contact form stays a plain name/email/message
            form until this is on. Messages submitted this way are tagged
            &quot;Business inquiry&quot; at <AdminLink href="/admin/contact-messages" />
            , and — if <code className="font-data">TELEGRAM_BOT_TOKEN</code> is
            configured — also pinged straight to your Telegram admin chat.
          </Note>
        </Section>

        <Section title="How this site works page">
          <Area label="Intro paragraph" rows={3} {...text("how_it_works_intro")} />
          <Area
            label={
              <>
                &quot;Five ways content gets in&quot; cards — one per line, as{" "}
                <code className="font-data">Title | detail</code>
              </>
            }
            rows={6}
            mono={MONO_LIST}
            {...text("how_it_works_sources")}
          />
          <Area
            label={
              <>
                &quot;How it gets found again&quot; cards — same{" "}
                <code className="font-data">Title | detail</code> format
              </>
            }
            rows={6}
            mono={MONO_LIST}
            {...text("how_it_works_surfaces")}
          />
          <Area
            label='"Built with" stack list — one item per line'
            rows={7}
            mono={MONO_LIST}
            {...text("how_it_works_stack")}
          />
          <Note>
            The flow diagram and the build-log links at the bottom of the page
            pull their labels from the cards above automatically — edit those,
            not the diagram directly. See <SiteLink href="/how-it-works" />.
          </Note>
          <Area
            label='"A related, separate project" callout — body text'
            rows={3}
            {...text("how_it_works_related_body")}
          />
          <Field label="Link text" {...text("how_it_works_related_link_title")} />
          <Field
            label="Build log slug it links to (leave blank to hide the whole callout)"
            mono={MONO_LIST}
            {...text("how_it_works_related_link_slug")}
          />
        </Section>

        <Section title="MCP tools">
          <Note>
            Turn a tool off entirely — it drops out of{" "}
            <code className="font-data">/api/mcp</code>&apos;s tool list for real
            MCP clients and off the <SiteLink href="/mcp-demo" />{" "}
            playground alike. Check <SiteLink href="/agent-activity" />{" "}
            for what MCP clients have actually been calling before switching one off.
          </Note>
          {toggle("mcp_search_enabled", "Search site content")}
          {toggle("mcp_availability_enabled", "Check availability")}
          {toggle("mcp_build_log_stats_enabled", "Get build log stats")}
          {toggle("mcp_pipeline_patterns_enabled", "Search pipeline patterns")}
        </Section>

        <Section title="Agent activity page">
          <Field
            label="Eyebrow (small label above the headline)"
            {...text("agent_activity_eyebrow")}
          />
          <Field label="Headline" {...text("agent_activity_heading")} />
          <Area
            label='Intro paragraph (a fixed "See how it works →" link to /how-it-works is appended automatically after this text)'
            rows={3}
            {...text("agent_activity_intro")}
          />
          <Note>
            See it live at <SiteLink href="/agent-activity" />.
          </Note>
        </Section>

        <Section title="AI ops page">
          <Field label="Eyebrow (small label above the headline)" {...text("ai_ops_eyebrow")} />
          <Field label="Headline" {...text("ai_ops_heading")} />
          <Area label="Intro paragraph" rows={3} {...text("ai_ops_intro")} />
          <Note>
            See it live at <SiteLink href="/ai-ops" />.
          </Note>
        </Section>

        <Section title="Footer">
          <Field label="Tagline (next to the copyright line)" {...text("footer_tagline")} />
        </Section>

        <button
          type="submit"
          className="self-start rounded-sm bg-teal px-5 py-2.5 text-sm font-semibold text-ground"
        >
          Save
        </button>
      </form>
    </div>
  );
}
