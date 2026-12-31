import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getAdminPostEditor } from "../../../../../lib/admin-data";
import { PostEditor } from "../../../../components/PostEditor";
import { TrashPostForm } from "../../../../components/TrashPostForm";

export const instant = false;

type Params = Promise<{ source: string; id: string }>;

export default async function EditAdminPostPage({
  params,
}: {
  params: Params;
}) {
  await connection();
  const { source, id: rawId } = await params;
  if (source !== "wp" && source !== "wpos") {
    notFound();
  }
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) {
    notFound();
  }
  let post;
  try {
    post = await getAdminPostEditor(source, id);
  } catch {
    notFound();
  }

  return (
    <>
      <div className="admin-page-heading admin-editor-heading">
        <div>
          <p className="admin-eyebrow">CONTENT / EDIT ARTICLE</p>
          <h1>Edit article</h1>
          <p>Update this story and its publishing details.</p>
        </div>
        <div className="admin-editor-heading-actions">
          <Link className="admin-secondary-button" href="/admin/posts">
            Cancel
          </Link>
          <TrashPostForm source={source} id={id} />
        </div>
      </div>
      <PostEditor post={post} />
    </>
  );
}
