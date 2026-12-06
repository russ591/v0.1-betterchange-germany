import type { ImageMetadata } from "astro";

// Course screenshots and lesson stills, picked by file name (without .png)
// from a course's `screenshot`, `lookInside` (FLIN, src/assets/flin) and
// `selfPacedPage` (FL2D, FL3D, FLSA, src/assets/flight-levels-self-paced)
// frontmatter. File names are unique across both folders.
const files = import.meta.glob<{ default: ImageMetadata }>(
  ["/src/assets/flin/*.png", "/src/assets/flight-levels-self-paced/*.png"],
  { eager: true }
);

const byId: Record<string, ImageMetadata> = {};
for (const [path, mod] of Object.entries(files)) byId[path.split("/").pop()!.replace(/\.png$/, "")] = mod.default;

export function flinImage(id: string): ImageMetadata {
  const img = byId[id];
  if (!img) throw new Error(`Missing course image "${id}" in src/assets/flin or src/assets/flight-levels-self-paced`);
  return img;
}

// The wanted widths that do not exceed the picture itself, plus its own width,
// so a srcset never asks for an upscaled copy.
export function widthsUpTo(img: ImageMetadata, wanted: number[]): number[] {
  return [...new Set([...wanted.filter((w) => w < img.width), img.width])].sort((a, b) => a - b);
}
