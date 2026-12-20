"use client";

import { useFormStatus } from "react-dom";

import { confirmEmailLink } from "./actions";
import { Button } from "@/components/ui/button";

/** The link's values, sent back unchanged; the action checks them again. */
export type ConfirmLinkFields = {
  token_hash: string | null;
  type: string | null;
  code: string | null;
  next: string | null;
};

export function ConfirmLinkForm({
  fields,
  label,
}: {
  fields: ConfirmLinkFields;
  label: string;
}) {
  return (
    <form action={confirmEmailLink}>
      {Object.entries(fields).map(
        ([name, value]) =>
          value !== null && (
            <input key={name} type="hidden" name={name} value={value} />
          ),
      )}
      <SubmitButton label={label} />
    </form>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "Confirming…" : label}
    </Button>
  );
}
