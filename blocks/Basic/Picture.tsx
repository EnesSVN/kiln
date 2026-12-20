import { type ImageRatio, ratioClass, ratioSize } from "@/lib/image-ratio";
import { Media } from "@/lib/Media";
import { frame } from "@/lib/styles";
import type { Image } from "@/lib/types";

export type PictureProps = {
  image: Image;
  /** The image's shape. 4/3 if not set. */
  imageRatio?: ImageRatio;
  /** A short line under the image. */
  caption?: string;
  /** The site's language, passed in by Render. Used for built-in text. */
  lang?: string;
};

/** Image — a single image with an optional caption, for inside a column. */
export function Picture({ image, imageRatio, caption, lang }: PictureProps) {
  const size = ratioSize(imageRatio, "4/3", 800);
  return (
    <figure className="flex flex-col gap-[calc(var(--space)/2)]">
      <div className={frame}>
        <Media
          image={image}
          lang={lang}
          className={`${ratioClass(imageRatio, "4/3")} w-full object-cover`}
          width={size.width}
          height={size.height}
          sizes="(min-width: 1200px) 600px, (min-width: 768px) 50vw, 100vw"
        />
      </div>
      {caption ? (
        <figcaption className="text-[length:var(--fs-body)] leading-[1.5] text-[color:var(--c-muted)]">{caption}</figcaption>
      ) : null}
    </figure>
  );
}
