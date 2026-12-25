import type { ReactNode } from "react";

interface ErrorStateProps {
  title?: string;
  message?: string;
  eyebrow?: string;
  action?: ReactNode;
  variant?: "page" | "compact";
}

export default function ErrorState({
  title = "Something went wrong.",
  message,
  eyebrow,
  action,
  variant = "compact",
}: ErrorStateProps) {
  if (variant === "compact") {
    return (
      <div
        role="alert"
        className="
          flex
          min-h-40
          flex-col
          items-center
          justify-center
          gap-3
          rounded-(--radius-md)
          border
          border-(--color-border)
          bg-(--color-surface)
          px-6
          py-12
          text-center
        "
      >
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {title}
        </h2>

        {message && (
          <p className="max-w-md text-sm leading-6 text-(--color-text-muted)">
            {message}
          </p>
        )}

        {action && <div className="mt-3">{action}</div>}
      </div>
    );
  }

  return (
    <section
      role="alert"
      className="border-b border-(--color-border)"
    >
      <div
        className="
          mx-auto
          max-w-7xl
          px-6
          py-16
          sm:px-8
          sm:py-20
          lg:px-8
          lg:py-24
        "
      >
        <div
          className="
            flex
            min-h-[360px]
            flex-col
            items-center
            justify-center
            rounded-4xl
            border
            border-(--color-border)
            px-6
            py-20
            text-center
            sm:min-h-[420px]
            sm:px-10
          "
        >
          {eyebrow && (
            <p
              className="
                mb-4
                text-sm
                font-medium
                uppercase
                tracking-[0.3em]
                text-(--color-text-muted)
              "
            >
              {eyebrow}
            </p>
          )}

          <h2
            className="
              max-w-4xl
              text-4xl
              font-semibold
              leading-[0.95]
              tracking-tight
              text-balance
              sm:text-5xl
              lg:text-6xl
            "
          >
            {title}
          </h2>

          {message && (
            <p
              className="
                mt-5
                max-w-2xl
                text-base
                leading-7
                text-(--color-text-muted)
                sm:text-lg
              "
            >
              {message}
            </p>
          )}

          {action && (
            <div className="mt-10">
              {action}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}