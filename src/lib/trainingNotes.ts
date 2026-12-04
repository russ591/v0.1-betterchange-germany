import type { CollectionEntry } from "astro:content";
import { baseSlug, localizedCoachProfile, type Locale } from "@/lib/i18n";

// Display copy only: a trainer's note for one training category, in the
// page's language. The `profile` handed to most components is the English
// entry (a session's trainers reference the canonical English id), so the
// German note is read from the German counterpart. Returns undefined when the
// trainer has no note for that category, and callers then render what they
// always did. Never use this for form values, emails or structured data.
export async function trainingNoteFor(
  profile: CollectionEntry<"coach-profiles">,
  categoryId: string,
  locale: Locale
): Promise<string | undefined> {
  const localized = await localizedCoachProfile(profile, locale);
  return localized.data.trainingNotes?.[baseSlug(categoryId)]?.trim() || undefined;
}

export function firstNameOf(profile: CollectionEntry<"coach-profiles">): string {
  return profile.data.firstName ?? profile.data.name.split(" ")[0];
}
