import Link from "next/link";
import {
  displayTermName,
  formatPublishedDate,
  newsPostHref,
  type NewsPost,
} from "../lib/news";

export function NewsCard({
  post,
  horizontal = false,
}: {
  post: NewsPost;
  horizontal?: boolean;
}) {
  return (
    <article className={`news-card${horizontal ? " news-card-horizontal" : ""}`}>
      <Link
        className={`news-card-image${post.imageUrl ? " has-image" : ""}`}
        href={newsPostHref(post)}
        aria-label={post.title}
        style={
          post.imageUrl
            ? { backgroundImage: `url("${post.imageUrl}")` }
            : undefined
        }
      />
      <div className="news-card-copy">
        <div className="news-card-meta">
          {post.categories[0] && (
            <span>{displayTermName(post.categories[0].name)}</span>
          )}
          <time dateTime={post.publishedAt}>
            {formatPublishedDate(post.publishedAt)}
          </time>
        </div>
        <h3>
          <Link href={newsPostHref(post)}>{post.title}</Link>
        </h3>
        {post.excerpt && <p>{post.excerpt}</p>}
        {horizontal && (
          <Link className="news-card-read" href={newsPostHref(post)}>
            पूरा पढ़ें <span aria-hidden="true">↗</span>
          </Link>
        )}
      </div>
    </article>
  );
}
