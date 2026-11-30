interface LoadingStateProps {
  message?: string;
  fullPage?: boolean;
}

export default function LoadingState({
  message = "Loading...",
  fullPage = false,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`
        flex
        items-center
        justify-center
        gap-3
        text-sm
        text-(--color-text-muted)
        ${
          fullPage
            ? "flex-1 min-h-0"
            : "min-h-32 py-16"
        }
      `}
    >
      <span
        className="
          h-[18px]
          w-[18px]
          animate-spin
          rounded-full
          border-2
          border-current
          border-r-transparent
        "
        aria-hidden="true"
      />

      <span>{message}</span>
    </div>
  );
}