import { site } from "@/content/site";
import { renderGlyphCover } from "@/lib/glyphCover";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const project = site.projects.find(({ slug }) => file === `${slug}.svg`);
  if (!project) return new Response(null, { status: 404 });
  return new Response(renderGlyphCover(project), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
