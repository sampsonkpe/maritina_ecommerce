import {
  formatStatus,
  getStatusClasses,
  getStatusDotClasses,
} from "../../utils/status";

interface StatusBadgeProps {
  status: string;
  className?: string;
  showDot?: boolean;
}

export default function StatusBadge({
  status,
  className = "",
  showDot = false,
}: StatusBadgeProps) {
  return (
    <span
      className={`
        inline-flex
        min-h-7
        items-center
        justify-center
        gap-1.5
        whitespace-nowrap
        rounded-(--radius-full)
        px-3
        py-1
        text-xs
        font-medium
        leading-none
        ${getStatusClasses(status)}
        ${className}
      `}
    >
      {showDot && (
        <span
          aria-hidden="true"
          className={`
            h-1.5
            w-1.5
            shrink-0
            rounded-full
            ${getStatusDotClasses(status)}
          `}
        />
      )}

      {formatStatus(status)}
    </span>
  );
}