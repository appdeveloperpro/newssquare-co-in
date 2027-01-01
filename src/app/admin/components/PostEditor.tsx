"use client";

import { useActionState } from "react";
import { saveAdminPost } from "../actions";
import type { AdminPostEditorData } from "../../lib/admin-data";

export function PostEditor({ post }: { post: AdminPostEditorData }) {
  const [state, formAction, isPending] = useActionState(saveAdminPost, {});
  const categories = post.terms.filter((term) => term.taxonomy === "category");

  return (
    <form action={formAction} className="admin-editor-form">
      <input type="hidden" name="id" value={post.id ?? ""} />
      <input type="hidden" name="source" value={post.source} />
      <div className="admin-editor-layout">
        <div className="admin-editor-main">
          <section className="admin-panel admin-editor-panel">
            <div className="admin-field">
              <label htmlFor="post-title">Article title</label>
              <input
                id="post-title"
                name="title"
                type="text"
                maxLength={500}
                placeholder="Give your story a clear, compelling headline"
                defaultValue={post.title}
                required
              />
              <span className="admin-field-hint">
                Keep it clear and concise for readers.
              </span>
            </div>
            <div className="admin-field">
              <label htmlFor="post-slug">URL slug</label>
              <input
                id="post-slug"
                name="slug"
                type="text"
                maxLength={200}
                placeholder="Generated from the title if left blank"
                defaultValue={post.slug}
              />
            </div>
            <div className="admin-field">
              <label htmlFor="post-image-url">Featured image URL</label>
              <input
                id="post-image-url"
                name="image-url"
                type="url"
                maxLength={2048}
                placeholder="https://example.com/image.jpg"
                defaultValue={post.imageUrl ?? ""}
              />
              <span className="admin-field-hint">
                Use a public HTTP or HTTPS image URL. Leave blank to remove it.
              </span>
            </div>
          </section>

          <section className="admin-panel admin-editor-panel">
            <div className="admin-editor-section-heading">
              <div>
                <h2>Story content</h2>
                <p>Write or paste the article body. Basic HTML is supported.</p>
              </div>
              <span className="admin-editor-format">HTML</span>
            </div>
            <textarea
              className="admin-content-editor"
              id="post-content"
              name="content"
              maxLength={250000}
              placeholder="Start writing your story…"
              defaultValue={post.content}
              spellCheck
            />
          </section>

          <section className="admin-panel admin-editor-panel">
            <div className="admin-field">
              <label htmlFor="post-excerpt">Short description</label>
              <textarea
                id="post-excerpt"
                name="excerpt"
                maxLength={2000}
                rows={3}
                placeholder="A short summary shown in article listings."
                defaultValue={post.excerpt}
              />
              <span className="admin-field-hint">
                The website keeps previews short; the full article stays on its story page.
              </span>
            </div>
          </section>
        </div>

        <aside className="admin-editor-aside">
          <section className="admin-panel admin-publish-panel">
            <div className="admin-panel-heading compact">
              <h2>Publishing</h2>
              <span className="admin-save-indicator">
                <span /> Ready
              </span>
            </div>
            <div className="admin-field">
              <label htmlFor="post-status">Status</label>
              <select id="post-status" name="status" defaultValue={post.status}>
                <option value="draft">Draft</option>
                <option value="pending">Pending review</option>
                <option value="publish">Published</option>
                <option value="private">Private</option>
              </select>
            </div>
            <div className="admin-editor-source">
              <span>Imported collection</span>
              <strong>{post.source.toUpperCase()}</strong>
            </div>
            {state.error && (
              <p className="admin-form-error" role="alert">
                {state.error}
              </p>
            )}
            <button
              className="admin-primary-button admin-save-button"
              type="submit"
              disabled={isPending}
            >
              {isPending ? "Saving…" : post.id ? "Save changes" : "Create article"}
            </button>
          </section>

          <section className="admin-panel admin-taxonomy-panel">
            <div className="admin-panel-heading compact">
              <h2>Categories</h2>
              <span>{categories.length}</span>
            </div>
            {categories.length > 0 ? (
              <div className="admin-category-list">
                {categories.map((category) => (
                  <label className="admin-checkbox-row" key={category.id}>
                    <input
                      type="checkbox"
                      name="categories"
                      value={category.id}
                      defaultChecked={post.assignedCategoryIds.includes(category.id)}
                    />
                    <span>{category.name}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="admin-field-hint">No categories are available.</p>
            )}
            <div className="admin-field admin-new-category-field">
              <label htmlFor="new-categories">Add categories</label>
              <input
                id="new-categories"
                name="new-categories"
                type="text"
                maxLength={2000}
                placeholder="Local news, Community"
              />
              <span className="admin-field-hint">
                Separate new category names with commas.
              </span>
            </div>
          </section>

          <section className="admin-panel admin-taxonomy-panel">
            <div className="admin-panel-heading compact">
              <h2>Tags</h2>
            </div>
            <div className="admin-field">
              <label className="visually-hidden" htmlFor="post-tags">
                Tags separated by commas
              </label>
              <textarea
                id="post-tags"
                name="tags"
                rows={4}
                maxLength={5000}
                placeholder="local news, education, community"
                defaultValue={post.assignedTags.join(", ")}
              />
              <span className="admin-field-hint">
                Separate tags with commas. New tags are created when saved.
              </span>
            </div>
          </section>
        </aside>
      </div>
    </form>
  );
}
