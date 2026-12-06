import { defineCollection, reference, z } from "astro:content";
import { glob } from "astro/loaders";

/*
  Content model (spec §5), populated from the real Wix CMS CSV exports
  (TrainingCategories, TrainingCourses, CourseAudience, CourseLearning,
  CourseLevels, TrainingSchedule, Fellows, Insights). Field shapes follow
  what the CSVs actually contain rather than the original guess-schema, so
  nothing here is invented.
*/

const trainingCategory = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/training-categories" }),
  schema: z.object({
    name: z.string(),
    tagline: z.string(),
    description: z.string(),
    certificationBody: z.string().optional(),
    // Explainer video for the category page hero. Optional -- most topics
    // won't have one; the block simply doesn't render when it's absent.
    videoUrl: z.string().optional(),
    videoTitle: z.string().optional(),
    order: z.number(),
    // Search copy for the category page; both fall back to name / tagline.
    // 45 and 155 characters at most (scripts/check-meta-lengths.mjs).
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    // The page's single H1 when it should say more than the short category
    // name ("Kanban Training in Berlin and Online"); falls back to name.
    heading: z.string().optional(),
    // Optional "In Berlin" card under the intro: heading, paragraph, and the
    // next Berlin dates for the category (computed, never listed here).
    berlinHeading: z.string().optional(),
    berlinBody: z.string().optional(),
    // The Kanban hub turns the card into "Public workshops": its own eyebrow,
    // and the next-dates list also takes online sessions (with a format pill).
    publicEyebrow: z.string().optional(),
    publicIncludeOnline: z.boolean().default(false),
    // Optional "For your team" card beside the "In Berlin" card: heading,
    // paragraph and button label (the button goes to the contact page).
    teamHeading: z.string().optional(),
    teamBody: z.string().optional(),
    teamButton: z.string().optional(),
    // Workshop photo (file name in src/assets/workshop-photos, without the
    // extension) that replaces the course list in the hero's right column,
    // with its CSS object-position. Pages without one are unchanged.
    heroPhoto: z.string().optional(),
    heroPhotoPosition: z.string().optional(),
  }),
});

const trainingCourse = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/training-courses" }),
  schema: z.object({
    name: z.string(),
    code: z.string(),
    category: reference("training-categories"),
    // Freeform: certification levels don't follow one consistent naming
    // pattern across Flight Levels / Kanban / Scrum / ICAgile.
    level: z.string().optional(),
    durationText: z.string(),
    durationDays: z.number(),
    certification: z.string().optional(),
    formats: z.array(z.enum(["in-person", "live-online", "self-paced"])).min(1),
    priceFrom: z.string().optional(),
    specialOfferText: z.string().optional(),
    languages: z.array(z.string()).default([]),
    // Extra "Included" items for this course, appended to every format's
    // shared list from src/data/formatDetails.ts (e.g. the FLIN line on the
    // three advanced Flight Levels courses). Per locale, like all copy here.
    includedExtra: z.array(z.string()).default([]),
    // true for a course that carries no certificate: its format cards leave
    // out the "Certification credential" line and its page hides the general
    // certificate FAQ. No course sets it today (the four Kanban courses did
    // from 3 Dec 2026 until the Better Change Kanban courses replaced them).
    // Per locale, so set it on the English and German entry.
    noCertificate: z.boolean().default(false),
    // Replaces the shared "Certification credential" line in this course's
    // "Included" lists (per locale), for a course whose certificate is Better
    // Change's own: "Better Change certificate of completion" on KFT/A-KFT.
    certificateLine: z.string().optional(),
    // A course's own self-paced copy, replacing the shared workshop-era text
    // from src/data/formatDetails.ts for this course only (FLIN: online and
    // self-paced only). `included` replaces the shared items; the certificate
    // line is added as for every course. Per locale.
    selfPacedCopy: z
      .object({ description: z.string(), chooseIf: z.string(), included: z.array(z.string()) })
      .optional(),
    // The course's own FAQ on its /self-paced/ page, replacing the shared
    // certification question. Per locale.
    selfPacedFaq: z.array(z.object({ question: z.string(), answer: z.string() })).default([]),
    // FL2D, FL3D and FLSA: trainer-led and self-paced presented on an equal
    // footing (two cards under the course title, a comparison table, and a
    // rebuilt self-paced page). Per locale; shared strings are in ui.ts
    // ("flsp.*"). Images are file names (without .png) in
    // src/assets/flight-levels-self-paced.
    selfPacedPage: z
      .object({
        cardImage: z.string(),
        cardAlt: z.string(),
        screenshot: z.object({ desktop: z.string(), phone: z.string(), alt: z.string() }),
        intro: z.array(z.string()),
        facts: z.object({ steps: z.string(), time: z.string(), videos: z.string(), access: z.string() }),
        steps: z.array(z.object({ image: z.string(), title: z.string(), text: z.string(), alt: z.string() })),
        chapters: z.array(z.object({ title: z.string(), note: z.string().optional() })),
        howYouLearn: z.string(),
      })
      .optional(),
    // Screenshot strip instead of a workshop photo (file names in
    // src/assets/flin, without .png): desktop/tablet and phone versions.
    screenshot: z.object({ desktop: z.string(), phone: z.string(), alt: z.string() }).optional(),
    // "A look inside the course": image cards (file name in src/assets/flin)
    // plus a facts card built in HTML, shown before "How this course runs".
    lookInside: z
      .object({
        heading: z.string(),
        intro: z.string(),
        cards: z.array(z.object({ image: z.string(), caption: z.string(), alt: z.string() })),
        facts: z.object({ chapters: z.string(), steps: z.string(), line: z.string(), caption: z.string() }),
      })
      .optional(),
    // Extra rows after Languages in the course page's fact list ("Group: up
    // to 12 people", "Before you come: ..."), per locale.
    extraFacts: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
    // The hands-on workshop layout (KFT and A-KFT): adds the "two ways to take
    // this workshop" cards, "How it runs" and "Why teams book it for
    // themselves" blocks, with the shared copy from src/data/workshopCopy.ts.
    workshop: z.boolean().default(false),
    // Optional course-specific headings for the "who it's for", "what you'll
    // learn" and "how it runs" blocks (per locale); the shared UI strings
    // are used when absent.
    headings: z.object({ who: z.string(), learn: z.string(), how: z.string() }).optional(),
    // "How it runs" paragraphs, shown when set.
    howItRuns: z.array(z.string()).default([]),
    // Workshop photos (file names in src/assets/workshop-photos, without the
    // extension): `photo` is the strip under the title block, `howPhoto` the
    // faded background behind "How it runs"; each has a CSS object-position
    // (the focal point) so heads are never cut off. Optional on every page.
    photo: z.string().optional(),
    photoPosition: z.string().optional(),
    howPhoto: z.string().optional(),
    howPhotoPosition: z.string().optional(),
    // Photo in the right half of "Why teams book it for themselves".
    sidePhoto: z.string().optional(),
    sidePhotoPosition: z.string().optional(),
    whoIsThisFor: z.array(z.string()),
    whatYoullLearn: z.array(z.string()),
    summary: z.string(),
    sortOrder: z.number().optional(),
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    // URL slug from the live site's sitemap (may contain literal
    // parentheses, e.g. "flight-level-2-design-(fl2d)"). Falls back to the
    // content id when absent so new courses don't need to set this.
    urlSlug: z.string().optional(),
  }),
});

// One shared "location" field for every scheduled session, replacing the
// live site's "country" (home/full-schedule) vs "location" (training hub)
// mismatch flagged in spec §2 bug 5.
const trainingSchedule = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/training-schedules" }),
  schema: z.object({
    course: reference("training-courses"),
    date: z.coerce.date().optional(), // absent for self-paced (start anytime)
    // Last day of a live-online session spread over several half days, and
    // its daily times ("9:00-13:00", Berlin time). With both set the date
    // reads "6-9 September 2027 · four half days, 9:00-13:00" everywhere
    // (formatSessionDate); without them it stays "Starts <date>".
    endDate: z.coerce.date().optional(),
    times: z.string().optional(),
    format: z.enum(["in-person", "live-online", "self-paced"]),
    location: z.string(),
    // Multiple trainers can co-teach a session (several of the
    // non-Germany sister-site sessions are run by two people). Plain
    // trainerName stays as a rare fallback for a trainer with no
    // migrated profile at all -- every trainer in the data today has
    // one, so trainers should be preferred whenever possible.
    trainers: z.array(reference("coach-profiles")).optional(),
    trainerName: z.string().optional(),
    price: z.string(),
    offer: z.string().optional(),
    notes: z.string().optional(),
    // Language the session is taught in. English is the default and shows no
    // label; anything else adds "Taught in Italian" to the location line
    // everywhere a date appears (SessionPlace.astro, src/lib/sessionLanguage.ts).
    language: z.enum(["en", "de", "it", "hr", "es", "sv", "da"]).default("en"),
    // "cancelled": the date will not go ahead. The file stays as a record,
    // every listing hides it (src/lib/dates.ts) and its registration page
    // shows a cancelled notice with no form and no waitlist.
    status: z.enum(["available", "sold-out", "tbc", "cancelled"]).default("available"),
    // Sessions run by a sister site (e.g. betterchange-consulting.dk/.it)
    // that aren't fulfilled through our own registration flow at all --
    // the register button sends people to externalUrl in a new tab
    // instead, and the internal /training/register/[session] page isn't
    // even generated for these (see its getStaticPaths filter).
    isExternal: z.boolean().default(false),
    externalUrl: z.string().url().optional(),
    // Set only by the .com-to-.de sync (docs/sync-runbook.md): the Events
    // Calendar event id on betterchange-consulting.com this session mirrors,
    // and that event's page. A session WITHOUT sourceId belongs to Russ and
    // the sync must never edit or remove it (that is what protects his own
    // German courses).
    sourceId: z.string().optional(),
    sourceUrl: z.string().url().optional(),
  }),
});

const coachProfile = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/coach-profiles" }),
  schema: z.object({
    name: z.string(),
    firstName: z.string().optional(),
    role: z.string(),
    country: z.string(),
    languages: z.array(z.string()),
    photo: z.string().optional(),
    linkedinUrl: z.string().optional(),
    yearsExperience: z.string().optional(),
    // Spec §2 bug 1: only Russell Hill's profile has real content today —
    // every other Fellow's bio/background/approach is still literal
    // "[PLACEHOLDER]" text in the CMS. Interim fix: everyone stays listed
    // on the About page, but only hasFullProfile: true entries link
    // through to a profile page.
    hasFullProfile: z.boolean(),
    bio: z.string().optional(),
    backgroundAndExpertise: z.string().optional(),
    approach: z.string().optional(),
    specialities: z.array(z.string()).optional(),
    certifications: z.array(z.string()).optional(),
    coursesDelivered: z.array(z.string()).optional(), // TrainingCourse codes
    displayOrder: z.number().default(10),
    // Short paragraph on this person's experience in one subject they teach,
    // keyed by training-category id (kanban, flight-levels, coaching,
    // leadership, scrum). Display copy only (registration "Your trainer",
    // category hubs, Kanban course pages, profile pages): never in form
    // values, emails or structured data. Russ's approved wording, EN and DE.
    trainingNotes: z.record(z.string(), z.string()).optional(),
    // URL slug from the live site's sitemap (may contain accented
    // characters, e.g. "jesper-ørting"). Falls back to the content id.
    urlSlug: z.string().optional(),
    // Distinct from every other coach here: a Better Change Fellow is
    // specifically self-described as such in their own bio text (there's
    // no separate "Fellow" role value -- `role` stays their job title,
    // e.g. "Better Change Coach"). Drives the Insights hub's sort/hero
    // rules, which deliberately deprioritize Fellow-authored articles.
    isFellow: z.boolean().default(false),
    // Explicit, correctable fact rather than something inferred from bio
    // pronouns at build time -- drives the homepage team teaser's daily
    // rotation (src/lib/team.ts), which guarantees at least 2 women in
    // every day's rotating set. Not displayed anywhere.
    isFemale: z.boolean().default(false),
  }),
});

const insightsArticle = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/insights-articles" }),
  schema: z.object({
    // Kept as English loanwords on German entries too (Change Management,
    // Leadership, Coaching, Flight Levels, Kanban, Blog, Webinar, etc.),
    // same as the filter tags elsewhere on the site -- with two agreed
    // exceptions: "Product Development" -> "Produktentwicklung" and
    // "AI" -> "KI". Standing rule for the whole batch-by-batch Insights
    // translation project; no need to re-flag this per batch.
    title: z.string(),
    contentType: z.string().optional(),
    primaryCategory: z.string().optional(),
    categories: z.array(z.string()).default([]),
    date: z.coerce.date(),
    readTimeMinutes: z.number().optional(),
    // Reference when the author has a migrated profile, plain name
    // fallback otherwise. On German entries, always pull author from
    // the EN source article, not from the batch draft's per-article
    // header (Russ's author-ID-to-name mapping there is unreliable --
    // confirmed mismatches across several batches). Only flag if the
    // EN source's own attribution looks wrong. Standing rule for the
    // whole batch-by-batch Insights translation project; no need to
    // re-flag this per batch.
    author: reference("coach-profiles").optional(),
    authorName: z.string().optional(),
    // Translated into German on German entries as part of each batch's
    // reviewed draft, same as bodyHtml. Standing rule for the whole
    // batch-by-batch Insights translation project; no need to re-flag
    // this per batch.
    excerpt: z.string(),
    featured: z.boolean().default(false),
    imageUrl: z.string().optional(),
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    bodyHtml: z.string(),
    // URL slug from the live site's sitemap — many contain literal
    // punctuation (colons, apostrophes, em-dashes). Falls back to the
    // content id when absent so new articles don't need to set this.
    urlSlug: z.string().optional(),
    // Set only by the .com-to-.de sync (docs/sync-runbook.md): the WordPress
    // post id on betterchange-consulting.com this article was rewritten
    // from, and that post's URL. Set identically on the English and German
    // entry. An article without sourceId is Russ's own and the sync never
    // touches it.
    sourceId: z.string().optional(),
    sourceUrl: z.string().url().optional(),
    // A handful of articles are chapters of one ongoing story (e.g. the
    // "Agile Mishaps" series: an intro, five numbered mishaps, and a
    // closing piece) rather than standalone posts. seriesOrder is the
    // chapter's 1-based position; when both are set, the Insights hub only
    // ever hero-features the seriesOrder: 1 entry (the other chapters
    // would spoil/duplicate the series' front door), and each chapter's
    // "related reading" links to its nearest siblings in the series
    // instead of the usual same-category picks. Set identically on both
    // the English and German entry when a series has a translation.
    seriesId: z.string().optional(),
    seriesOrder: z.number().optional(),
    // Hand-written connective sentence for the article page's Related
    // training card ("Want to build a product vision? These courses ...").
    // Optional: when absent the card uses a template sentence keyed off
    // why the courses were matched (src/lib/relatedTraining.ts). Set per
    // locale, so a German entry needs its own (no direct address, per
    // house style); a German entry without one gets the German template.
    relatedTrainingIntro: z.string().optional(),
  }),
});

// Impressum, Datenschutzerklärung and AGB — real legal text migrated
// verbatim from the live .de site, kept as markdown so headings/lists
// render through Astro's standard markdown pipeline rather than a
// hand-transcribed HTML string.
const legalPage = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/legal-pages" }),
  schema: z.object({
    title: z.string(),
  }),
});

// A single icon-card cell shared by both the concept grid and the offer
// cards on a service detail page -- same shape, different rendering
// component (ServiceIconCardGrid.astro vs ServiceOfferCards.astro). `icon`
// is a key into src/data/serviceSectionIcons.ts, not raw markup, so a
// content file stays plain data.
const serviceCard = z.object({
  icon: z.string(),
  label: z.string(),
  description: z.string(),
});

// One dedicated detail page per service shown on /services, rebuilt as
// the icon-led structured-grid template (Option B) rather than prose --
// see the approved coaching-page-option-b-mockup.md / services-template-
// option-b-spec.md for the pattern this schema encodes. `name`/`blurb`/
// the grid's own `items` list are deliberately NOT repeated here: they
// already live in src/data/services.ts's getServices(), keyed by the same
// `icon` id, and that stays the single source of truth for the /services
// grid card copy (which isn't changing). No markdown body is used -- like
// training-courses, every field the page needs is structured frontmatter.
const service = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/services" }),
  schema: z.object({
    icon: z.enum(["training", "coaching", "consulting", "facilitation"]),
    urlSlug: z.string().optional(),
    metaTitle: z.string().optional(),
    metaDescription: z.string().optional(),
    // Optional: only pages with a natural enumerable "set of ideas" have
    // one (Coaching's 4 stances, Training's 6 TBR principles) -- Consulting
    // and Facilitation skip it per the spec.
    conceptGrid: z
      .object({
        heading: z.string(),
        intro: z.string(),
        items: z.array(serviceCard),
        closing: z.string().optional(),
      })
      .optional(),
    offerCardsHeading: z.string(),
    offerCards: z.array(serviceCard),
    // Plain prose, not a card -- for the one closing/philosophy statement
    // per page that doesn't compress into a scannable fact (e.g. Coaching's
    // "long-term engagements", Training's format list). Raw inline HTML
    // (just <strong>, same restraint as insights-articles' bodyHtml)
    // since Training's version needs bold text. Facilitation has none.
    closingParagraphHtml: z.string().optional(),
    atAGlanceHeading: z.string().optional(),
    atAGlance: z.array(z.object({ icon: z.string(), label: z.string() })).optional(),
  }),
});

// German-language scaffold (phase A): page-level prose for the three
// hand-built marketing pages (home, services, training hub) that isn't
// otherwise sourced from a content collection. One entry per language --
// "en.md" and "de.md" -- rather than the locale-subfolder convention used
// by training-categories/training-courses, since each of these collections
// only ever holds a single page's two language variants, not a list.
const homePage = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/home-page" }),
  schema: z.object({
    metaDescription: z.string(),
    heroEyebrow: z.string(),
    heroHeadingLead: z.string(),
    heroHeadingTrail: z.string(),
    heroBody: z.string(),
    stats: z.array(z.object({ label: z.string(), value: z.string(), description: z.string() })),
    workedWithLabel: z.string(),
    servicesEyebrow: z.string(),
    servicesHeading: z.string(),
    upcomingEyebrow: z.string(),
    upcomingHeading: z.string(),
    teamEyebrow: z.string(),
    teamHeading: z.string(),
    teamBody: z.string(),
    quoteEyebrow: z.string(),
    quoteText: z.string(),
    quoteCite: z.string(),
    insightsEyebrow: z.string(),
    insightsHeading: z.string(),
  }),
});

const servicesPage = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/services-page" }),
  schema: z.object({
    metaDescription: z.string(),
    heroEyebrow: z.string(),
    heroHeading: z.string(),
    heroBody: z.string(),
    servicesEyebrow: z.string(),
    servicesHeading: z.string(),
    howItWorksEyebrow: z.string(),
    howItWorksHeading: z.string(),
    steps: z.array(z.object({ heading: z.string(), body: z.string() })),
    insightsEyebrow: z.string(),
    insightsHeading: z.string(),
  }),
});

const trainingHubPage = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/training-hub-page" }),
  schema: z.object({
    metaDescription: z.string(),
    heroEyebrow: z.string(),
    heroHeading: z.string(),
    heroBody: z.string(),
    // Workshop photo beside the hero text (see src/data/workshopPhotos.ts).
    heroPhoto: z.string().optional(),
    heroPhotoPosition: z.string().optional(),
    disciplinesEyebrow: z.string(),
    disciplinesHeading: z.string(),
    upcomingEyebrow: z.string(),
    upcomingHeading: z.string(),
    formatsEyebrow: z.string(),
    formatsHeading: z.string(),
    formats: z.array(z.object({ name: z.string(), description: z.string() })),
    inHouseEyebrow: z.string(),
    inHouseHeading: z.string(),
    inHouseBody: z.string(),
    feedbackEyebrow: z.string(),
    feedbackHeading: z.string(),
    feedbackIntro: z.string(),
    testimonials: z.array(
      z.object({
        quote: z.string(),
        role: z.string(),
        // Anonymous quotes (the training overview) carry location, course
        // and format; named ones carry name, href and placements instead.
        location: z.string().optional(),
        course: z.string().optional(),
        format: z.string().optional(),
        // Named testimonial: the person's name, the public LinkedIn post or
        // recommendation it comes from, and which kind that link is (picks
        // the link label). Never used for review or rating structured data.
        name: z.string().optional(),
        href: z.string().url().optional(),
        linkKind: z.enum(["post", "recommendation"]).optional(),
        // Where a named testimonial is shown, and its position there (lower
        // first). A testimonial with placements is not shown on the
        // training overview.
        placements: z
          .array(z.object({ page: z.enum(["kft", "a-kft", "kanban-hub"]), order: z.number() }))
          .optional(),
      })
    ),
    ratingValue: z.string(),
    ratingLabel: z.string(),
  }),
});

const aboutPage = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/about-page" }),
  schema: z.object({
    metaDescription: z.string(),
    heroEyebrow: z.string(),
    heroHeading: z.string(),
    heroBody: z.string(),
    approachEyebrow: z.string(),
    approachHeading: z.string(),
    approachParagraphs: z.array(z.string()),
    // Callout near the top of the page. In `networkNoteBody`, `[text](key)`
    // links `text` to the site with that key in src/data/networkSites.ts
    // (opens in a new tab), so the copy stays in content and the URLs stay
    // in the shared site list. A key whose site isn't live renders as plain text.
    networkNoteHeading: z.string(),
    networkNoteBody: z.string(),
    stats: z.array(z.object({ label: z.string(), value: z.string(), description: z.string() })),
    peopleEyebrow: z.string(),
    teamHeading: z.string(),
    teamBody: z.string(),
  }),
});

const contactPage = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/contact-page" }),
  schema: z.object({
    metaDescription: z.string(),
    eyebrow: z.string(),
    heading: z.string(),
    body: z.string(),
    location: z.string(),
    responseTime: z.string(),
    stepsEyebrow: z.string(),
    steps: z.array(z.object({ title: z.string(), body: z.string() })),
    languagesNote: z.string(),
    honeypotLabel: z.string(),
    nameLabel: z.string(),
    emailLabel: z.string(),
    messageLabel: z.string(),
    consentLabel: z.string(),
    submitLabel: z.string(),
  }),
});

const thankYouPage = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/thank-you-page" }),
  schema: z.object({
    metaDescription: z.string(),
    eyebrow: z.string(),
    heading: z.string(),
    body: z.string(),
    buttonLabel: z.string(),
  }),
});

const registerThankYouPage = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/register-thank-you-page" }),
  schema: z.object({
    metaDescription: z.string(),
    eyebrow: z.string(),
    heading: z.string(),
    body: z.string(),
    nextStepsHeading: z.string(),
    steps: z.array(z.string()),
    buttonLabel: z.string(),
  }),
});

const notFoundPage = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/not-found-page" }),
  schema: z.object({
    metaDescription: z.string(),
    eyebrow: z.string(),
    heading: z.string(),
    body: z.string(),
    backHomeLabel: z.string(),
    seeTrainingLabel: z.string(),
    contactLabel: z.string(),
  }),
});

// Course page FAQs: one YAML file per locale with Russ's approved wording
// (docs/course-faqs-final.md) and the display rules as data, evaluated by
// CourseFaq.astro. Edit the YAML to change a question; the component never
// hard-codes text.
const faqQuestion = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  formats: z.array(z.enum(["in-person", "live-online", "self-paced"])).optional(),
  onlyCategories: z.array(z.string()).optional(),
  excludeCategories: z.array(z.string()).optional(),
  onlyCourses: z.array(z.string()).optional(),
});
const courseFaqs = defineCollection({
  loader: glob({ pattern: "*.yaml", base: "./src/content/course-faqs" }),
  schema: z.object({
    heading: z.string(),
    general: z.array(faqQuestion),
    families: z.array(
      z.object({
        id: z.string(),
        courses: z.array(z.string()),
        questions: z.array(faqQuestion),
        // Optional two-group layout (the Kanban workshops): the ids in
        // `workshopIds`, in that order, go under `workshopHeading`; every
        // other shown question follows under `bookingHeading` in its data order.
        groups: z
          .object({ workshopHeading: z.string(), bookingHeading: z.string(), workshopIds: z.array(z.string()) })
          .optional(),
      })
    ),
    partnerNote: z.string(),
  }),
});

export const collections = {
  "course-faqs": courseFaqs,
  "training-categories": trainingCategory,
  "training-courses": trainingCourse,
  "training-schedules": trainingSchedule,
  "coach-profiles": coachProfile,
  "insights-articles": insightsArticle,
  "legal-pages": legalPage,
  services: service,
  "home-page": homePage,
  "services-page": servicesPage,
  "training-hub-page": trainingHubPage,
  "about-page": aboutPage,
  "contact-page": contactPage,
  "thank-you-page": thankYouPage,
  "register-thank-you-page": registerThankYouPage,
  "not-found-page": notFoundPage,
};
