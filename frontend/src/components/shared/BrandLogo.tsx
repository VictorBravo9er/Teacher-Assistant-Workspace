interface BrandLogoProps {
  id?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  showText?: boolean;
  subtitle?: string;
  onClick?: () => void;
}

export default function BrandLogo({
  id,
  size = "md",
  className = "",
  showText = true,
  subtitle,
  onClick,
}: BrandLogoProps) {
  const sizeMap = {
    sm: {
      svg: "w-7 h-7",
      title: "text-base",
      sub: "text-[9px]",
    },
    md: {
      svg: "w-9 h-9",
      title: "text-xl",
      sub: "text-[10px]",
    },
    lg: {
      svg: "w-12 h-12",
      title: "text-3xl",
      sub: "text-xs",
    },
  }[size];

  const content = (
    <>
      <img
        src="/logo.svg"
        alt="Didactiq Logo"
        className={`${sizeMap.svg} shrink-0`}
      />
      {showText && (
        <div className="flex flex-col justify-center">
          <span
            className={`${sizeMap.title} font-bold font-display tracking-tight text-primary-text leading-none`}
          >
            Didact<span className="text-primary">iq</span>
          </span>
          {subtitle && (
            <span
              className={`${sizeMap.sub} text-primary/80 font-mono font-bold uppercase tracking-wider mt-0.5`}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        id={id}
        onClick={onClick}
        className={`flex items-center gap-2.5 select-none cursor-pointer hover:opacity-90 transition-opacity text-left bg-transparent border-0 p-0 ${className}`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      id={id}
      className={`flex items-center gap-2.5 select-none ${className}`}
    >
      {content}
    </div>
  );
}
