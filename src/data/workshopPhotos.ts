import type { ImageMetadata } from "astro";
import type { Locale } from "@/lib/i18n";

// Real photos from Russ's workshops, in one style across the site (black and
// white toned from charcoal to warm paper, faces softened: see
// docs/workshop-photo-style.md). A page picks one by file name (without
// ".jpg") in its frontmatter (`photo`, `howPhoto`, `heroPhoto`); this module
// turns the name into the processed image plus its alt text.
const files = import.meta.glob<{ default: ImageMetadata }>("/src/assets/workshop-photos/*.jpg", { eager: true });

const photos: Record<string, ImageMetadata> = {};
for (const [path, mod] of Object.entries(files)) {
  const id = path.split("/").pop()!.replace(/\.jpg$/, "");
  photos[id] = mod.default;
}

// Alt text per photo. A photo without an entry is a spare that no page uses
// yet; using one anywhere fails the build until its alt text is written.
const alt: Record<string, { en: string; de: string }> = {
  "boards-and-tables": {
    en: "Small groups at boards and tables, each working on its own system.",
    de: "Kleine Gruppen an Boards und Tischen, jede arbeitet an ihrem eigenen System.",
  },
  "two-at-the-board": {
    en: "Two participants at a board in a sunlit workshop room.",
    de: "Zwei Teilnehmende an einem Board in einem sonnigen Workshopraum.",
  },
  "big-room-tables-1": {
    en: "A large, high-ceilinged workshop room: small groups at tables and walls covered in sticky notes.",
    de: "Ein großer, heller Workshopraum: kleine Gruppen an Tischen, die Wände voller Haftnotizen.",
  },
  "three-at-the-board": {
    en: "Three participants at a board, working out their team's system together.",
    de: "Drei Teilnehmende an einem Board, die gemeinsam das System ihres Teams ausarbeiten.",
  },
  "group-at-the-wall": {
    en: "A small group standing at a wall of sticky notes, deep in discussion.",
    de: "Eine kleine Gruppe an einer Wand voller Haftnotizen, mitten in der Diskussion.",
  },
  "room-groups-at-tables": {
    en: "Groups working at tables and walls in a bright training room.",
    de: "Gruppen bei der Arbeit an Tischen und Wänden in einem hellen Trainingsraum.",
  },
  "teams-at-work-1": {
    en: "Teams working on large sheets of paper at their tables.",
    de: "Teams bei der Arbeit an großen Papierbögen an ihren Tischen.",
  },
  "big-room-tables-2": {
    en: "Several teams in one large room, each mapping its work at its own table.",
    de: "Mehrere Teams in einem großen Raum, jedes bildet an seinem Tisch die eigene Arbeit ab.",
  },
  "group-at-flipchart-1": {
    en: "A group gathered around a flipchart while others work at the table.",
    de: "Eine Gruppe am Flipchart, während andere am Tisch weiterarbeiten.",
  },
  "standing-circle": {
    en: "Participants standing in a circle, talking through what they have built.",
    de: "Teilnehmende stehen im Kreis und besprechen, was sie gebaut haben.",
  },
  "around-the-table": {
    en: "A group leaning over a long table covered in paper, working it out together.",
    de: "Eine Gruppe beugt sich über einen langen Tisch voller Papier und arbeitet gemeinsam daran.",
  },
  "small-groups": {
    en: "A coaching group in conversation around a table.",
    de: "Eine Coaching-Gruppe im Gespräch am Tisch.",
  },
  "two-at-the-whiteboard": {
    en: "Three people working together at a whiteboard.",
    de: "Drei Personen arbeiten gemeinsam am Whiteboard.",
  },
  "group-at-flipchart-2": {
    en: "A participant presenting at a flipchart to the rest of the group.",
    de: "Eine Person stellt der Gruppe am Flipchart etwas vor.",
  },
  "big-room-busy": {
    en: "A busy training room: people at tables, flipcharts and posters on every wall.",
    de: "Ein voller Trainingsraum: Menschen an Tischen, Flipcharts und Plakate an allen Wänden.",
  },
};

export interface WorkshopPhoto {
  image: ImageMetadata;
  alt: string;
}

export function getWorkshopPhoto(id: string, locale: Locale): WorkshopPhoto {
  const image = photos[id];
  if (!image) throw new Error(`workshopPhotos: no file src/assets/workshop-photos/${id}.jpg`);
  const text = alt[id];
  if (!text) throw new Error(`workshopPhotos: "${id}" is used on a page but has no alt text in src/data/workshopPhotos.ts`);
  return { image, alt: text[locale] };
}

// The faded "How it runs" background is decorative, so it needs no alt text.
export function getBackgroundPhoto(id: string): ImageMetadata {
  const image = photos[id];
  if (!image) throw new Error(`workshopPhotos: no file src/assets/workshop-photos/${id}.jpg`);
  return image;
}
