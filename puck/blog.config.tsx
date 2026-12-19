import type { ComponentConfig } from "@puckeditor/core";
import { Article, type ArticleProps } from "@/blocks/Blog/Article";
import { BlogList, type BlogListProps } from "@/blocks/Blog/BlogList";
import { PostHeader, type PostHeaderProps } from "@/blocks/Blog/PostHeader";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { usePages } from "@/lib/pages-store";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ImageField } from "./fields/ImageField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/**
 * Blog blocks — field definitions and drawing on the canvas only. DOES NOT
 * GO INTO THE ZIP.
 *
 * The data of the list and the post header is not in the block's fields
 * but in the site's pages: in the downloaded project Render produces it
 * from the pages (lib/posts.ts). Puck sees only the open page, so on the
 * canvas the same summary is read from the pages store
 * (lib/pages-store.ts).
 */

function BlogListOnCanvas(props: BlogListProps) {
  const { posts } = usePages();
  return <BlogList {...props} posts={posts} />;
}

function PostHeaderOnCanvas(props: PostHeaderProps) {
  const { activePost } = usePages();
  const lang = useLang();
  if (!activePost) {
    // In the output this block renders nothing on a page that is not a post;
    // if it stayed empty on the canvas too, the user could not see they had
    // added the block.
    return (
      <div className="mx-auto my-6 max-w-xl rounded border border-dashed border-[#c3c8ce] bg-white p-4 text-center text-[13px] leading-relaxed text-[#5c6672]">
        {ui(lang, "postHeaderNotPost")}
      </div>
    );
  }
  return <PostHeader {...props} post={activePost} />;
}

export const blogListConfig: ComponentConfig<BlogListProps> = {
  label: "Blog yazıları",
  fields: {
    title: { type: "text", label: "Bölüm başlığı" },
    subtitle: { type: "textarea", label: "Bölüm açıklaması" },
    layout: {
      type: "radio",
      label: "Düzen",
      options: [
        { label: "Kartlar", value: "grid" },
        { label: "Liste", value: "list" },
      ],
    },
    showCover: {
      type: "radio",
      label: "Kapak görselleri",
      options: [
        { label: "Göster", value: true },
        { label: "Gizle", value: false },
      ],
    },
    limit: { type: "number", label: "En fazla yazı (0: hepsi)", min: 0, max: 24 },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    anchorId: "blog",
    title: "Blog",
    subtitle: "",
    layout: "grid",
    showCover: true,
    limit: 0,
    animation: { ...DEFAULT_ANIMATION, type: "slide-up", duration: 600, stagger: 90 },
  },
  render: BlogListOnCanvas,
};

export const postHeaderConfig: ComponentConfig<PostHeaderProps> = {
  label: "Yazı başlığı",
  fields: {
    backLink: {
      type: "object",
      label: "Geri bağlantısı",
      objectFields: {
        label: { type: "text", label: "Bağlantı metni (boşsa çıkmaz)" },
        href: { type: "text", label: "Bağlantı" },
      },
    },
    cover: { type: "custom", label: "Kapak görseli (16/9)", render: ImageField },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    // Empty: it is not known which page the list is on, "/blog" may not exist.
    // "New post" fills this link with the list's page.
    backLink: { label: "", href: "" },
    cover: { src: "", alt: "" },
    animation: { ...DEFAULT_ANIMATION, type: "fade", duration: 500 },
  },
  render: PostHeaderOnCanvas,
};

export const articleConfig: ComponentConfig<ArticleProps> = {
  label: "Yazı metni",
  fields: {
    body: { type: "textarea", label: "Metin (## başlık, - madde, **kalın**)" },
    anchorId: { type: "custom", label: "Bölüm kimliği", render: AnchorField },
    padding: { type: "custom", label: "İç boşluk", render: ResponsiveNumberField },
    animation: { type: "custom", label: "Animasyon", render: AnimationField },
  },
  defaultProps: {
    body: "Start with the point of the post in one or two sentences.\n\n## A subheading\n\nLeave a blank line between paragraphs. Use **bold** for a key phrase and [a link](https://example.com) for a source.\n\n- A list item starts with a dash\n- Another one",
    animation: { ...DEFAULT_ANIMATION, type: "fade", duration: 500 },
  },
  render: Article,
};
