import type { ComponentConfig } from "@puckeditor/core";
import { Article, type ArticleProps } from "@/blocks/Blog/Article";
import { BlogList, type BlogListProps } from "@/blocks/Blog/BlogList";
import { PostHeader, type PostHeaderProps } from "@/blocks/Blog/PostHeader";
import { ui } from "@/lib/i18n";
import { useLang } from "@/lib/lang-store";
import { useSayfalar } from "@/lib/pages-store";
import { AnchorField } from "./fields/AnchorField";
import { AnimationField, DEFAULT_ANIMATION } from "./fields/AnimationField";
import { ImageField } from "./fields/ImageField";
import { ResponsiveNumberField } from "./fields/ResponsiveNumberField";

/**
 * Blog blokları — sadece alan tanımları ve tuvalde çizim. ZIP'E GİTMEZ.
 *
 * Liste ile yazı başlığının verisi bloğun alanlarında değil sitenin
 * sayfalarında: indirilen projede Render bunları sayfalardan üretiyor
 * (lib/posts.ts). Puck yalnızca açık sayfayı gördüğü için tuvalde aynı
 * özet sayfalar deposundan (lib/pages-store.ts) okunuyor.
 */

function BlogListTuvalde(props: BlogListProps) {
  const { yazilar } = useSayfalar();
  return <BlogList {...props} posts={yazilar} />;
}

function PostHeaderTuvalde(props: PostHeaderProps) {
  const { aktifYazi } = useSayfalar();
  const lang = useLang();
  if (!aktifYazi) {
    // Çıktıda bu blok yazı olmayan sayfada hiçbir şey basmıyor; tuvalde
    // de boş kalsaydı kullanıcı bloğu eklediğini göremezdi.
    return (
      <div className="mx-auto my-6 max-w-xl rounded border border-dashed border-[#c3c8ce] bg-white p-4 text-center text-[13px] leading-relaxed text-[#5c6672]">
        {ui(lang, "postHeaderNotPost")}
      </div>
    );
  }
  return <PostHeader {...props} post={aktifYazi} />;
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
  render: BlogListTuvalde,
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
    // Boş: listenin hangi sayfada olduğu bilinmiyor, "/blog" olmayabilir.
    // "Yeni yazı" bu bağlantıyı listenin sayfasıyla dolduruyor.
    backLink: { label: "", href: "" },
    cover: { src: "", alt: "" },
    animation: { ...DEFAULT_ANIMATION, type: "fade", duration: 500 },
  },
  render: PostHeaderTuvalde,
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
