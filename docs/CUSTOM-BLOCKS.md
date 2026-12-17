# Your own blocks

Open **Your blocks** in the editor toolbar, press **+ New block** and you
get a small block that already follows Kiln's rules. Change it, press
**Save block**, and it appears in the block list under "Your blocks". You
can also open a `.tsx` file.

A block is one file:

```tsx
import { Reveal } from "@/lib/Reveal";
import { container, heading } from "@/lib/styles";
import type { Animation, Image } from "@/lib/types";

export const label = "Notice box";               // name in the editor (optional)

export const fields = {                           // the settings panel (optional)
  title: { type: "text", label: "Title" },
  image: { type: "image", label: "Image" },       // value: { src, alt }
  href: { type: "link", label: "Link" },          // value: an address
};

export const defaultProps = { title: "Something new", image: { src: "", alt: "" } };

export default function NoticeBox({
  title,
  image,
  animation,
}: {
  title: string;
  image?: Image;
  animation?: Animation;
}) {
  return (
    <section className="bg-[var(--c-bg)] p-[var(--pad-section)] text-[var(--c-fg)]">
      <Reveal anim={animation} className={container}>
        <h2 className={heading}>{title}</h2>
      </Reveal>
    </section>
  );
}
```

The name of the default-exported function is the block's type. It starts
with a capital letter and cannot be the name of one of Kiln's blocks.

## What the editor checks

Saving compiles and runs the file in your browser. These stop the save:

- an import other than `react`, `@/lib/Reveal`, `@/lib/SplitText`,
  `@/lib/Media`, `@/lib/responsive`, `@/lib/styles`, `@/lib/block-text`
  and `@/lib/types` (these are the files every downloaded project has)
- `"use client"`: blocks are drawn on the server in the downloaded project
- props without a type: the downloaded project is strict TypeScript
- a syntax error, code that throws when it loads, or an unknown field type
  (`text`, `textarea`, `number`, `select`, `radio`, `image`, `link`,
  `array`, `object`)
- `resp()` written in a way Kiln cannot read: use `resp(propName, "p")`

These are only warnings, because the block still works: a fixed colour
instead of `var(--c-…)`, an `<img>` without `alt` or `loading="lazy"`,
content not wrapped in `<Reveal>`.

The editor does not run a full type check. If the downloaded project's
`npm run build` reports a type error in `blocks/Custom/`, fix it there and
open the zip in the editor again.

## Animation and spacing

Every block gets an **Animation** field; pass `animation` to `<Reveal
anim={animation}>`. If the block uses `resp(padding, "p")` (or any other
prop with `resp`), that prop gets a spacing field and the export lists
the classes it produces, exactly like Kiln's own blocks.

## In the downloaded project

Each block is `blocks/Custom/<Name>.tsx`, byte for byte what you wrote,
and is registered in `blocks/index.ts`, also when no page uses it. Its
code is not copied into `content/site.json`. Opening the zip in the
editor reads the blocks back from those files, so an edit made in the
project comes back too.

## Safety

A block's code is ordinary JavaScript, and it runs in two places:

- **In the editor**, in your browser, as soon as the site opens. It runs
  with the same access as Kiln itself, so it can read and change
  everything Kiln keeps in this browser, including your other saved sites.
- **In the downloaded project**, on your computer (or your host's build
  machine) during `npm run build`, with the full access Node has there.

The list of allowed imports keeps blocks portable between the editor and
the downloaded project. It is not a security boundary: a block can still
reach anything the page or Node can reach.

When you open a JSON file or zip that contains blocks, the editor names
them, says where their code will run and asks first. Open files only from
people you trust, and read a block's code before you build a project
someone sent you.
