import { useId } from "react";
import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

interface SelectProps
  extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export default function Select({
  label,
  error,
  id,
  className = "",
  children,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? props.name ?? generatedId;
  const errorId = `${selectId}-error`;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={selectId}
          className="
            mb-2
            block
            text-xs
            font-semibold
            uppercase
            tracking-wide
            text-(--color-text-muted)
          "
        >
          {label}

          {props.required && (
            <span
              className="ml-1 text-(--color-error)"
              aria-hidden="true"
            >
              *
            </span>
          )}
        </label>
      )}

      <div className="relative">
        <select
          {...props}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`
            block
            h-11
            w-full
            appearance-none
            rounded-(--radius-md)
            border
            border-(--color-border)
            bg-(--color-surface)
            py-2
            pl-3.5
            pr-10
            text-sm
            leading-5
            text-(--color-text)
            outline-none
            transition-colors
            duration-200
            focus:border-(--color-text)
            focus:ring-2
            focus:ring-(--color-accent)
            focus:ring-offset-1
            focus:ring-offset-(--color-background)
            disabled:cursor-not-allowed
            disabled:opacity-60
            ${error
              ? "border-(--color-error) focus:border-(--color-error) focus:ring-(--color-error)"
              : ""
            }
            ${className}
          `}
        >
          {children}
        </select>

        <ChevronDown
          size={17}
          strokeWidth={1.8}
          aria-hidden="true"
          className="
            pointer-events-none
            absolute
            right-3.5
            top-1/2
            -translate-y-1/2
            text-(--color-text-muted)
          "
        />
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-2 text-xs text-(--color-error)"
        >
          {error}
        </p>
      )}
    </div>
  );
}