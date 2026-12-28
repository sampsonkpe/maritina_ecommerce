interface PageHeaderProps {
  title: string;
  className?: string;
}

export default function PageHeader({
  title,
  className = "",
}: PageHeaderProps) {
  return (
    <h1
      className={`
        mb-8
        text-3xl font-semibold tracking-tight
        sm:text-4xl
        ${className}
      `}
    >
      {title}
    </h1>
  );
}