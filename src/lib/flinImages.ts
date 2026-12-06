import type { ImageMetadata } from "astro";

// Course screenshots and lesson stills (src/assets/flin), picked by file name
// (without .png) from a course's `screenshot` and `lookInside` frontmatter.
const files = import.meta.glob<{ default: ImageMetadata }>("/src/assets/flin/*.png", { eager: true });

export function flinImage(id: string): ImageMetadata {
  const mod = files[`/src/assets/flin/${id}.png`];
  if (!mod) throw new Error(`Missing image src/assets/flin/${id}.png`);
  return mod.default;
}
