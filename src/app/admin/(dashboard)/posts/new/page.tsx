import Link from "next/link";
import { connection } from "next/server";
import { PostEditor } from "../../../../admin/components/PostEditor";
import { getAdminPostEditor } from "../../../../lib/admin-data";

export const instant = false;

export default async function NewAdminPostPage() {
  await connection();
  const post = await getAdminPostEditor("wp");

  return (
    <>
      <div className="admin-page-heading admin-editor-heading">
        <div>
          <p className="admin-eyebrow">CONTENT / NEW ARTICLE</p>
          <h1>Create an article</h1>
          <p>Shape a new story for the News Square newsroom.</p>
        </div>
        <Link className="admin-secondary-button" href="/admin/posts">
          Cancel
        </Link>
      </div>
      <PostEditor post={post} />
    </>
  );
}
