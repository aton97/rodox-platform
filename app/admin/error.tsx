"use client";

import { RouteError } from "@/components/dashboard/route-error";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <RouteError error={error} retry={retry} space="Administración" />;
}
