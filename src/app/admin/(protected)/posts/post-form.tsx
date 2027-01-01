"use client";

import { useRef, useState, useTransition } from "react";
import { savePost, deletePost } from "./actions";
import { PublishAtInput } from "@/components/publish-at-input";

type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body_markdown: string;
  cover_image_url: string | null;
  tags: string[] | null;
  series: string | null;
  series_order: number;
  is_site_post: boolean;
  published: boolean;
  publish_at: string | null;
  preview_token: string;
};

async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/admin/upload-image", { method: "POST", body: formData });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Upload failed");
  return data.url as string;
}

export function PostForm({ post }: { post?: Post }) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [coverImageUrl, setCoverImageUrl] = useState(post?.cover_image_url ?? "");
  const [coverUploading, setCoverUploading] = useState(false);
  const [inlineUploading, setInlineUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const [pending, startTransition] = useTransition();
  const [saveError, setSaveError] = useState("");

  // onSubmit rather than action: React resets an action's form when it
  // returns, which would wipe the text just as we report it wasn't saved.
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setSaveError("");
    startTransition(async () => {
      const result = await savePost(formData);
      if (result?.error) setSaveError(result.error);
    });
  }

  function handleDelete() {
    const formData = new FormData();
    formData.set("id", post!.id);
    startTransition(() => deletePost(formData));
  }

  async function handleCoverChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    setCoverUploading(true);
    try {
      setCoverImageUrl(await uploadImage(file));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setCoverUploading(false);
      e.target.value = "";
    }
  }

  async function handleInlineInsert(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError("");
    setInlineUploading(true);
    try {
      const url = await uploadImage(file);
      const alt = file.name.replace(/\.[^.]+$/, "");
      const markdown = `![${alt}](${url})`;
      const textarea = textareaRef.current;
      if (textarea) {
        const start = textarea.selectionStart ?? textarea.value.length;
        const end = textarea.selectionEnd ?? textarea.value.length;
        textarea.value = textarea.value.slice(0, start) + markdown + textarea.value.slice(end);
        const cursor = start + markdown.length;
        textarea.focus();
        textarea.setSelectionRange(cursor, cursor);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setInlineUploading(false);
      e.target.value = "";
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {post && <input type="hidden" name="id" value={post.id} />}
      <input type="hidden" name="cover_image_url" value={coverImageUrl} />
      <label className="flex flex-col gap-1.5 text-sm">
        Title
        <input
          name="title"
          required
          defaultValue={post?.title}
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Excerpt (shown on the Writing index)
        <input
          name="excerpt"
          defaultValue={post?.excerpt ?? ""}
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        Tags (comma-separated)
        <input
          name="tags"
          defaultValue={post?.tags?.join(", ") ?? ""}
          placeholder="data engineering, LLMs"
          className="rounded-sm border border-line bg-surface px-3 py-2"
        />
      </label>

      <div className="flex flex-wrap gap-3">
        <label className="flex flex-1 min-w-[220px] flex-col gap-1.5 text-sm">
          Series name (optional — groups multi-part posts with prev/next links)
          <input
            name="series"
            defaultValue={post?.series ?? ""}
            placeholder="Building an AI Agent"
            className="rounded-sm border border-line bg-surface px-3 py-2"
          />
        </label>
        <label className="flex w-28 flex-col gap-1.5 text-sm">
          Order in series
          <input
            name="series_order"
            type="number"
            defaultValue={post?.series_order ?? 0}
            className="rounded-sm border border-line bg-surface px-3 py-2"
          />
        </label>
      </div>

      <div className="flex flex-col gap-1.5 text-sm">
        Cover image (shown at the top of the post and on the Writing index)
        <div className="flex items-center gap-3">
          {coverImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- arbitrary uploaded image, not worth remotePatterns config
            <img
              src={coverImageUrl}
              alt=""
              className="h-16 w-16 rounded-sm border border-line object-cover"
            />
          )}
          <label className="cursor-pointer rounded-sm border border-line px-3 py-2 text-sm hover:bg-surface">
            {coverUploading ? "Uploading…" : coverImageUrl ? "Replace image" : "Upload image"}
            <input
              type="file"
              accept="image/*"
              onChange={handleCoverChange}
              disabled={coverUploading}
              className="hidden"
            />
          </label>
          {coverImageUrl && (
            <button
              type="button"
              onClick={() => setCoverImageUrl("")}
              className="text-xs text-rust hover:underline"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5 text-sm">
        <div className="flex items-center justify-between">
          <span>Body (Markdown)</span>
          <label className="cursor-pointer text-xs text-teal hover:underline">
            {inlineUploading ? "Uploading…" : "+ Insert image"}
            <input
              type="file"
              accept="image/*"
              onChange={handleInlineInsert}
              disabled={inlineUploading}
              className="hidden"
            />
          </label>
        </div>
        <textarea
          ref={textareaRef}
          name="body_markdown"
          required
          rows={16}
          defaultValue={post?.body_markdown}
          className="rounded-sm border border-line bg-surface px-3 py-2 font-data text-sm"
        />
      </div>

      {uploadError && <p className="text-xs text-rust">{uploadError}</p>}

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_site_post" defaultChecked={post?.is_site_post} />
        About this site (vs. other topics — shown as a badge and filterable in the posts list)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="published" defaultChecked={post?.published} />
        Published
      </label>
      <PublishAtInput defaultIso={post?.publish_at} />
      {post && !post.published && (
        <p className="text-xs text-muted">
          Draft preview link:{" "}
          <span className="font-data text-teal">
            /writing/{post.slug}?preview={post.preview_token}
          </span>
        </p>
      )}
      {saveError && (
        <p role="alert" className="text-sm text-rust">
          {saveError}
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-sm bg-teal px-4 py-2 text-sm font-semibold text-ground disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save"}
        </button>
        {post && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={pending}
            className="rounded-sm border border-rust px-4 py-2 text-sm text-rust disabled:opacity-60"
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}
