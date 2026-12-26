import type { Metadata } from "next";
import { Render } from "@/lib/render";
import { collections, languagesFor, pageBySlug, pageLang, pageMetadata, postsFor } from "@/app/content";

const home = pageBySlug({{homeSlugJs}})!;

export const metadata: Metadata = pageMetadata(home);

/**
 * The home page. It is rendered entirely on the server; to change its
 * content, edit the page with an empty address ("slug") in content/site.json.
 * On a bilingual site the second language's home page has the language
 * code as its address ("en").
 */
export default function Page() {
  // posts: the home page can hold a Blog posts block for "latest posts".
  return <Render nodes={home.nodes} lang={pageLang(home)} posts={postsFor(home)} languages={languagesFor(home)} collections={collections()} />;
}
