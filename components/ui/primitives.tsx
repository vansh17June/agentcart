import { type ReactNode, type ButtonHTMLAttributes } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`glass-surface rounded-2xl border border-border-subtle ${className}`}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]";

  const variants: Record<string, string> = {
    primary:
      "bg-accent-primary text-white hover:brightness-110 shadow-[0_0_0_1px_rgba(91,141,239,0.4),0_8px_24px_-8px_rgba(91,141,239,0.6)]",
    secondary:
      "bg-white/[0.06] text-text-primary border border-border-strong hover:bg-white/[0.1]",
    ghost: "text-text-muted hover:text-text-primary hover:bg-white/[0.05]",
    danger: "bg-accent-danger/15 text-accent-danger border border-accent-danger/30 hover:bg-accent-danger/25",
  };

  const sizes: Record<string, string> = {
    sm: "px-3.5 py-1.5 text-sm",
    md: "px-5 py-2.5 text-sm",
    lg: "px-7 py-3.5 text-base",
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: "neutral" | "success" | "warning" | "danger" | "violet";
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: "bg-white/[0.06] text-text-muted border-border-subtle",
    success: "bg-accent-success-soft text-accent-success border-accent-success/25",
    warning: "bg-accent-warning-soft text-accent-warning border-accent-warning/25",
    danger: "bg-accent-danger-soft text-accent-danger border-accent-danger/25",
    violet: "bg-accent-violet-soft text-accent-violet border-accent-violet/25",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
