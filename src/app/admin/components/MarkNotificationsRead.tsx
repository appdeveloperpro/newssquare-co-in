"use client";

import { useState } from "react";

export function MarkNotificationsRead() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function markAll() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      if (!response.ok) throw new Error("Notifications could not be updated.");
      window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Notifications could not be updated.");
      setPending(false);
    }
  }
  return (
    <div>
      <button className="admin-secondary-button" type="button" onClick={markAll} disabled={pending}>
        {pending ? "Updating…" : "Mark all as read"}
      </button>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
    </div>
  );
}
