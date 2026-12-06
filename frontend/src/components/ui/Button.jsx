import { Link } from "react-router-dom";

const BASE =
  "inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-xl font-semibold " +
  "transition-[transform,background-color,border-color,color,box-shadow,filter] duration-150 ease-out-strong " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-55";

const VARIANTS = {
  primary:
    "bg-accent text-on-accent shadow-[0_10px_30px_-12px_var(--accent)] hover:brightness-110",
  secondary:
    "border border-ink/15 bg-surface/60 text-ink backdrop-blur hover:border-ink/30 hover:bg-surface/90",
  ghost: "text-ink/80 hover:bg-ink/5 hover:text-ink",
  danger: "border border-danger/40 text-danger hover:border-danger/70 hover:bg-danger/10",
};

const SIZES = {
  sm: "h-10 px-3.5 text-sm",
  md: "h-11 px-5 text-[15px]",
  lg: "h-13 px-7 text-base",
};

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}

// <Button>, <Button to="/x"> (lien interne) ou <Button href="..."> (lien externe).
export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  to,
  href,
  className = "",
  children,
  type = "button",
  disabled,
  ...props
}) {
  const classes = `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }
  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
