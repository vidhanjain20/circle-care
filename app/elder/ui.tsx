"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export const FOCUS =
  "focus-visible:outline-[6px] focus-visible:outline-offset-2 focus-visible:outline-[#0b3d91]";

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
      ? "bg-[#0b3d91] text-white border-[#0b3d91]"
      : "bg-white text-[#1a1a1a] border-[#1a1a1a]";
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
    <section className={`rounded-2xl border-[3px] border-[#1a1a1a] bg-white p-5 ${className}`}>
      {children}
    </section>
  );
}
