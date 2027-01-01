"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { requestFormReset } from "react-dom";
import { unstable_rethrow } from "next/navigation";

// A server action that returns the reason when it couldn't do its job.
export type Action = (formData: FormData) => Promise<{ error: string } | null | undefined>;

// Runs server actions and keeps what went wrong, so a page can say so rather
// than look saved.
export function useAction() {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function start(action: Action, formData: FormData, form?: HTMLFormElement) {
    if (pending) return;
    setError("");
    startTransition(async () => {
      const failed = await action(formData).catch((err) => {
        unstable_rethrow(err); // redirect() arrives here too, and means it worked
        return {
          error:
            "That didn't go through. You may be signed out, offline, or on an old version of this page. Copy anything you typed, then reload.",
        };
      });
      startTransition(() => {
        if (failed) setError(failed.error);
        else if (form) requestFormReset(form); // to what's now saved, or to blank
      });
    });
  }

  return {
    error,
    pending,
    // For buttons and dropdowns.
    run(action: Action, fields: Record<string, string>) {
      const formData = new FormData();
      for (const [name, value] of Object.entries(fields)) formData.set(name, value);
      start(action, formData);
    },
    // Props for a <form>. React resets a form when its action returns, wiping
    // the text just as we say it wasn't saved, so onSubmit does the work. The
    // action is for a submit before this page's scripts have loaded.
    formProps: (action: Action) => ({
      action: action as (formData: FormData) => Promise<void>,
      onSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        start(action, new FormData(e.currentTarget), e.currentTarget);
      },
    }),
  };
}

export function ErrorText({ children }: { children: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="w-full text-sm text-rust">
      {children}
    </p>
  );
}

export function ActionForm({
  action,
  className,
  children,
}: {
  action: Action;
  className: string;
  children: ReactNode;
}) {
  const { error, pending, formProps } = useAction();
  return (
    <form
      {...formProps(action)}
      aria-busy={pending}
      className={`aria-busy:opacity-60 ${className}`}
    >
      {children}
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

export function ActionButton({
  action,
  fields = {},
  className,
  children,
}: {
  action: Action;
  fields?: Record<string, string>;
  className: string;
  children: ReactNode;
}) {
  const { error, pending, run } = useAction();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(action, fields)}
        className={`disabled:opacity-60 ${className}`}
      >
        {children}
      </button>
      <ErrorText>{error}</ErrorText>
    </>
  );
}
