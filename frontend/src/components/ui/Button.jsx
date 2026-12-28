import { LoaderCircle } from "lucide-react";

const variants = {
  primary:
    "bg-primary text-white hover:bg-primary-dark",

  secondary:
    "bg-secondary text-charcoal hover:bg-secondary/80",

  accent:
    "bg-accent text-charcoal hover:bg-accent/85",

  outline:
    "border border-primary text-primary hover:bg-primary/5",

  ghost:
    "text-primary hover:bg-primary/5",

  danger:
    "bg-error text-white hover:bg-error/90",
};

const sizes = {
  sm: "min-h-9 px-3 py-2 text-sm",
  md: "min-h-11 px-5 py-2.5 text-sm",
  lg: "min-h-12 px-6 py-3 text-base",
};

function Button({
  children,
  type = "button",
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`
        inline-flex items-center justify-center gap-2
        rounded-lg font-semibold
        transition-colors duration-200
        disabled:cursor-not-allowed disabled:opacity-50
        ${variants[variant] || variants.primary}
        ${sizes[size] || sizes.md}
        ${className}
      `}
    >
      {loading && (
        <LoaderCircle
          size={18}
          className="animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}

      {children}
    </button>
  );
}

export default Button;