import { useId } from "react";

type Base = { label: string; name: string; error?: string; hint?: React.ReactNode; optional?: boolean; className?: string };

export function Field({
  label,
  name,
  error,
  hint,
  optional,
  className = "",
  as = "input",
  ...rest
}: Base & { as?: "input" | "textarea" } & Omit<React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className">) {
  const id = useId();
  const described = [error && `${id}-e`, hint && `${id}-h`].filter(Boolean).join(" ") || undefined;
  const Tag = as as "input";
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
        {optional && <span className="font-normal text-moss"> (optional)</span>}
      </label>
      <Tag id={id} name={name} aria-invalid={error ? true : undefined} aria-describedby={described} className="field" {...rest} />
      {error && (
        <p id={`${id}-e`} className="mt-1.5 text-[0.95rem] font-medium text-berry">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${id}-h`} className="mt-1.5 text-[0.95rem] text-moss">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Hidden from people, filled in by bots. */
export function Trap() {
  return (
    <div className="absolute -left-[9999px]" aria-hidden>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" />
    </div>
  );
}
