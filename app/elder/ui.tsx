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
      ? "bg-[#28634e] text-white border-[#28634e]"
      : "bg-white text-[#24332d] border-[#24332d]";
  return (
    <button
      type="button"
      {...rest}
      style={{ minHeight: tall ? 80 : 64, ...style }}
      className={`w-full rounded-2xl border-[3px] px-5 py-3 font-bold text-[1em] flex items-center justify-center gap-3 disabled:opacity-60 ${colours} ${FOCUS} ${className}`}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border-[3px] border-[#24332d] bg-white p-5 ${className}`}>
      {children}
    </section>
  );
}
