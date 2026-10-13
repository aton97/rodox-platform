"use client";

import type { MouseEvent, ReactNode } from "react";

export function ConfirmActionButton({ children, message, className }: { children: ReactNode; message: string; className?: string }) {
  function confirmAction(event: MouseEvent<HTMLButtonElement>) {
    if (!window.confirm(message)) event.preventDefault();
  }

  return <button type="submit" className={className} onClick={confirmAction}>{children}</button>;
}
