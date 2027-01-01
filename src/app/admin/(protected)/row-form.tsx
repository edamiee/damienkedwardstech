import type { ReactNode } from "react";
import { ActionButton, ActionForm, type Action } from "./action-form";

// One row of an admin list: an edit form when it has an id, otherwise the
// dashed "add" form under the list. `rowInput` below follows the same rule,
// so the fields always contrast with the form behind them.
export function RowForm({
  id,
  save,
  remove,
  addLabel,
  inline = false,
  children,
}: {
  id?: string;
  save: Action;
  remove: Action;
  addLabel: string;
  inline?: boolean;
  children: ReactNode;
}) {
  const layout = inline ? "flex-wrap items-center gap-3" : "flex-col gap-2";
  const look = id ? "bg-surface" : "mt-6 border-dashed";
  const buttons = id ? (
    <>
      <button
        type="submit"
        className="rounded-sm bg-teal px-3 py-1.5 text-sm font-semibold text-ground"
      >
        Save
      </button>
      <ActionButton action={remove} fields={{ id }} className="text-sm text-rust">
        Delete
      </ActionButton>
    </>
  ) : (
    <button
      type="submit"
      className={`${inline ? "" : "self-start "}rounded-sm border border-teal px-3 py-1.5 text-sm font-semibold text-teal`}
    >
      {addLabel}
    </button>
  );

  return (
    <ActionForm action={save} className={`flex ${layout} rounded-sm border border-line p-3 ${look}`}>
      {id && <input type="hidden" name="id" value={id} />}
      {children}
      {inline || !id ? buttons : <div className="flex flex-wrap items-center gap-3">{buttons}</div>}
    </ActionForm>
  );
}

export function rowInput(id: string | undefined) {
  return `rounded-sm border border-line px-2 py-1.5 text-sm ${id ? "bg-ground" : "bg-surface"}`;
}

export function RowCheckbox({ name, label, checked }: { name: string; label: string; checked?: boolean }) {
  return (
    <label className="flex items-center gap-1.5 text-sm">
      <input type="checkbox" name={name} defaultChecked={checked ?? true} />
      {label}
    </label>
  );
}
