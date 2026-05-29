"use client";

import type { ReactNode } from "react";

export function AuthPageShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-wave-shell flex min-h-screen items-center justify-center px-6 py-10">
      <div className="auth-wave-layer" aria-hidden="true">
        <WaveGraphic className="auth-wave auth-wave-left" />
        <WaveGraphic className="auth-wave auth-wave-right" />
      </div>
      <div className="relative z-10 w-full">{children}</div>
    </main>
  );
}

function WaveGraphic({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 920 260"
      fill="none"
      preserveAspectRatio="none"
    >
      <path d="M0 154C102 84 196 84 298 154C398 222 502 222 604 154C706 84 818 84 920 154" />
      <path d="M0 116C102 46 196 46 298 116C398 184 502 184 604 116C706 46 818 46 920 116" />
      <path d="M0 192C102 122 196 122 298 192C398 260 502 260 604 192C706 122 818 122 920 192" />
    </svg>
  );
}
