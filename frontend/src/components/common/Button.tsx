import type {
  ButtonHTMLAttributes,
  ReactNode,
} from "react";
import { Link } from "react-router-dom";

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?:
    | "primary"
    | "secondary"
    | "tertiary"
    | "success"
    | "danger"
    | "warning";
  to?: string;
}

export default function Button({
  children,
  variant = "primary",
  className = "",
  type = "button",
  to,
  ...props
}: ButtonProps) {
  const baseClasses = `
    inline-flex
    min-h-11
    items-center
    justify-center
    gap-2
    rounded-(--radius-full)
    px-5
    py-2.5
    text-sm
    font-medium
    leading-none
    transition-colors
    duration-200
    ease-out
    focus-visible:outline-none
    focus-visible:ring-2
    focus-visible:ring-(--color-accent)
    focus-visible:ring-offset-2
    focus-visible:ring-offset-(--color-background)
    disabled:cursor-not-allowed
    disabled:opacity-50
  `;

  const variantClasses = {
    primary: `
      bg-(--color-accent)
      text-(--color-accent-foreground)
      hover:bg-(--color-accent-hover)
    `,
    secondary: `
      border
      border-(--color-border)
      bg-transparent
      text-(--color-text)
      hover:bg-(--color-surface-muted)
    `,
    tertiary: `
      bg-transparent
      text-(--color-text)
      hover:bg-(--color-surface-muted)
    `,
    success: `
      border
      border-(--color-success-action-border)
      bg-(--color-success-action)
      text-(--color-success)
      hover:bg-(--color-success-action-hover)
    `,
    danger: `
      border
      border-(--color-danger-action-border)
      bg-(--color-danger-action)
      text-(--color-error)
      hover:bg-(--color-danger-action-hover)
    `,
    warning: `
      border
      border-(--color-warning)
      bg-(--color-warning-surface)
      text-(--color-warning)
      hover:bg-(--color-warning-hover)
    `,
  };

  const classes = `
    ${baseClasses}
    ${variantClasses[variant]}
    ${className}
  `;

  if (to) {
    return (
      <Link to={to} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      {...props}
    >
      {children}
    </button>
  );
}