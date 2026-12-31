"use client";

import type { FormEvent } from "react";
import { restoreAdminPost, trashAdminPost } from "../actions";

export function TrashPostForm({
  source,
  id,
}: {
  source: string;
  id: number;
}) {
  function confirmTrash(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm("Move this article to trash? It will disappear from the website.")) {
      event.preventDefault();
    }
  }

  return (
    <form action={trashAdminPost} onSubmit={confirmTrash}>
      <input type="hidden" name="source" value={source} />
      <input type="hidden" name="id" value={id} />
      <button className="admin-danger-button" type="submit">
        Move to trash
      </button>
    </form>
  );
}

export function RestorePostForm({
  source,
  id,
}: {
  source: string;
  id: number;
}) {
  return (
    <form action={restoreAdminPost}>
      <input type="hidden" name="source" value={source} />
      <input type="hidden" name="id" value={id} />
      <button className="admin-restore-button" type="submit">
        Restore as draft
      </button>
    </form>
  );
}
