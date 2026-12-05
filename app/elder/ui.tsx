"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export const FOCUS =
  "focus-visible:outline-[6px] focus-visible:outline-offset-2 focus-visible:outline-[#28634e]";

export function Btn({
  tall,
  variant = "primary",
  className = "",
  style,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tall: boolean; variant?: "primary" | "secondary" }) {
  const colours =
    variant === "primary"
      ? "bg-brand text-white border-brand"
      : "bg-white text-deep border-[#6f7f77]";
  return (
    <button
      type="button"
      {...rest}
      style={{ minHeight: tall ? 80 : 64, ...style }}
      className={`w-full rounded-2xl border-2 px-5 py-3 transition-transform duration-100 active:scale-[0.98] font-bold text-[1em] flex items-center justify-center gap-3 disabled:opacity-60 ${colours} ${FOCUS} ${className}`}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-line bg-white p-5 shadow-[0_6px_20px_#1843330a] ${className}`}>
      {children}
    </section>
  );
}
