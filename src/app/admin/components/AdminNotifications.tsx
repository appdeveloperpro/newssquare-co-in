"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type NotificationSnapshot = {
  items: Array<{ id: number; message: string; href: string }>;
  unread: number;
};

export function AdminNotifications() {
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const knownIds = useRef<Set<number> | null>(null);

  useEffect(() => {
    let active = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const refresh = async () => {
      try {
        const response = await fetch("/api/admin/notifications", {
          cache: "no-store",
        });
        if (response.status === 401) {
          router.replace("/admin/login?expired=1");
          return;
        }
        if (!response.ok) {
          setToast("Notifications could not be refreshed.");
          return;
        }
        const snapshot = (await response.json()) as NotificationSnapshot;
        if (!active) return;
        setToast(null);
        const ids = new Set(snapshot.items.map((item) => item.id));
        if (knownIds.current) {
          const newest = snapshot.items.find((item) => !knownIds.current?.has(item.id));
          if (newest) {
            setToast(newest.message);
            if (timeout) clearTimeout(timeout);
            timeout = setTimeout(() => setToast(null), 5000);
          }
        }
        knownIds.current = ids;
        setUnread(snapshot.unread);
      } catch {
        if (active) setToast("Notifications are temporarily unavailable.");
      }
    };
    void refresh();
    const interval = setInterval(() => void refresh(), 12000);
    return () => {
      active = false;
      clearInterval(interval);
      if (timeout) clearTimeout(timeout);
    };
  }, [router]);

  return (
    <>
      <Link
        className="admin-notification-link"
        href="/admin/notifications"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
      >
        <span aria-hidden="true">♧</span>
        {unread > 0 && <span className="admin-notification-count">{unread > 99 ? "99+" : unread}</span>}
      </Link>
      {toast && (
        <div className="admin-live-toast" role="status" aria-live="polite">
          <span className="admin-db-dot" />
          {toast}
        </div>
      )}
    </>
  );
}
