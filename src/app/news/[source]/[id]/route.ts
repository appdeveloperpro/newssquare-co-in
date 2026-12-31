import {
  getNewsPost,
  newsPostHref,
} from "../../../lib/news";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ source: string; id: string }> },
) {
  const { source: sourceParam, id: idParam } = await params;
  if (sourceParam !== "wp" && sourceParam !== "wpos") {
    return new Response(null, { status: 404 });
  }
  const id = Number.parseInt(idParam, 10);
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== idParam) {
    return new Response(null, { status: 404 });
  }
  const post = await getNewsPost(sourceParam, id);
  if (!post) {
    return new Response(null, { status: 404 });
  }
  const destination = new URL(newsPostHref(post), request.url);
  return Response.redirect(destination, 308);
}
