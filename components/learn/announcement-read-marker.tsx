"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { markAnnouncementsRead } from "@/app/learn/actions";

export function AnnouncementReadMarker({ announcementIds }: { announcementIds: string[] }) {
  const router = useRouter();
  const attempted = useRef(false);

  useEffect(() => {
    if (attempted.current || !announcementIds.length) return;
    attempted.current = true;
    let active = true;
    void markAnnouncementsRead(announcementIds).then((result) => {
      if (active && result.success) router.refresh();
    });
    return () => { active = false; };
  }, [announcementIds, router]);

  return null;
}
