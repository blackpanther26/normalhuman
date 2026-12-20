import { useId, useRef, useState } from "react";
import { recipients } from "@/lib/recipients";

const labels = { to: "To", cc: "Cc", bcc: "Bcc" };
type Field = keyof typeof labels;
type Errors = Partial<Record<Field, string>>;

export function useRecipientFields(
  values: { to: string; cc: string; bcc?: string },
  edit: (field: Field, value: string) => void,
  contacts?: string,
) {
  const id = useId();
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({});
  const [errors, setErrors] = useState<Errors>({});
  const keys = (["to", "cc", "bcc"] as const).filter(
    (field) => values[field] !== undefined,
  );

  function check(field: Field, value: string, requireTo: boolean) {
    try {
      const addresses = recipients(value);
      if (requireTo && field === "to" && !addresses.length)
        return { error: "Enter a valid email address in To." };
      return { addresses };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Invalid address.";
      return { error: `${labels[field]} — ${message}` };
    }
  }

  function validate(requireTo: boolean) {
    const next: Errors = {};
    const addresses: string[] = [];
    for (const field of keys) {
      const result = check(field, values[field]!, requireTo);
      if (result.addresses) addresses.push(...result.addresses);
      else next[field] = result.error;
    }
    setErrors(next);
    const first = keys.find((field) => next[field]);
    if (!first) return addresses;
    const input = inputs.current[first];
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ block: "center" });
  }

  function recheck(field: Field, value: string) {
    const { error } = check(field, value, false);
    setErrors((prev) => ({ ...prev, [field]: error }));
  }

  const fields = keys.map((field) => {
    const error = errors[field];
    const errorId = id + field;
    return (
      <div key={field} className="min-w-0">
        <label>
          <span>{labels[field]}</span>
          <input
            ref={(node) => {
              inputs.current[field] = node;
            }}
            className="min-w-0 flex-1 rounded-md px-3 py-2"
            list={contacts}
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            value={values[field]}
            aria-invalid={!!error}
            aria-describedby={error ? errorId : undefined}
            onBlur={(e) => {
              // Avoid moving a clicked button between pointer down and click.
              if (!(e.relatedTarget instanceof HTMLButtonElement))
                recheck(field, e.target.value);
            }}
            onChange={(e) => {
              const value = e.target.value;
              edit(field, value);
              if (error || value.length > values[field]!.length + 1)
                recheck(field, value);
            }}
          />
        </label>
        {error && (
          <p className="compose-error" id={errorId} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  });
  return { fields, validate };
}
