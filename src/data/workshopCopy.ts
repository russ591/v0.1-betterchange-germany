// Shared copy for the Better Change Kanban workshops (Kanban for Teams and
// Advanced Kanban for Teams), approved by Russ on 3 Dec 2026 (handover
// "Kanban for Teams and Advanced Kanban for Teams"). Used by every course
// with `workshop: true`: the two cards under the title, the "why teams book
// it for themselves" section and the booking-page offers line. Change the
// wording only with Russ. The FAQ lives in src/content/course-faqs.
//
// German follows the site rules: no direct address, English course names.
import type { Locale } from "@/lib/i18n";

export interface WorkshopCopy {
  // "How it runs": the two paragraphs of `howItRuns` become two cards with
  // these titles (per course), and one line of times beneath them.
  howTitles: Record<string, [string, string]>;
  howTimes: string;
  trainerHeading: string;
  trainerRole: string;
  profileLink: string;
  deliveryLabel: string;
  waysHeading: string;
  publicCard: {
    heading: string;
    inPerson: string;
    liveOnline: string;
    terms: string;
    button: string;
  };
  teamCard: {
    heading: string;
    body: string;
    button: string;
  };
  whyHeading: string;
  whyBody: string;
  // Above the booking form on a Kanban workshop's registration page.
  offersLine: string;
  // The Kanban package option inside the booking form.
  package: {
    heading: string;
    intro: string;
    tick: string;
    chooseDate: string;
    savingsLabel: string;
    onePerBooking: string;
    orderNote: string;
    summaryName: string;
  };
}

const en: WorkshopCopy = {
  howTitles: {
    kft: ["Part one: see how work flows", "Part two: build your own system"],
    "a-kft": ["Part one: beyond the board", "Part two: version two of your system"],
  },
  howTimes: "In Berlin: two full days, 9:00 to 17:00. Online: four half days, 9:00 to 13:00 Berlin time.",
  trainerHeading: "Your trainer",
  trainerRole: "Trainer & Coach",
  profileLink: "More about Russell",
  deliveryLabel: "Delivered in English, with German to fall back on when it helps.",
  waysHeading: "Two ways to take this workshop",
  publicCard: {
    heading: "Join a public workshop",
    inPerson: "In person in Berlin",
    liveOnline: "Live online",
    terms: "€990 per person, plus VAT; up to 12 people",
    button: "Book a place",
  },
  teamCard: {
    heading: "Bring it to your team",
    body: "At your office, or online for teams spread across locations; one team or several, up to 12 people; price on request",
    button: "Talk to us",
  },
  whyHeading: "Why teams book it for themselves",
  whyBody:
    "With your own team, the second part stops being an exercise. Your team builds the system it will actually use, on its own work and, if you can export it, its own data, with the people who'll live with it taking part. One team can design its board together, or three or four teams can each build their own and see where they meet. We come to your office anywhere in Germany, or run it online for teams spread across locations.",
  offersLine:
    "Three for the price of two: book three places on the same course and pay for two. Taking both courses? The Kanban package saves 20 %. One offer per booking. Coming with more colleagues? It's often better to bring the workshop in-house.",
  package: {
    heading: "Kanban package",
    intro: "Taking both Kanban courses? Add the other course here and both cost 20 % less, per person, in either format.",
    tick: "Add",
    chooseDate: "Choose a date for the second course",
    savingsLabel: "Kanban package (20 %)",
    orderNote: "Kanban for Teams comes first, so only dates in that order are shown.",
    onePerBooking: "One offer per booking: with the Kanban package, the 3-for-2 offer does not apply.",
    summaryName: "Kanban package",
  },
};

const de: WorkshopCopy = {
  howTitles: {
    kft: ["Teil eins: erleben, wie Arbeit fließt", "Teil zwei: das eigene System bauen"],
    "a-kft": ["Teil eins: über das Board hinaus", "Teil zwei: Version zwei des eigenen Systems"],
  },
  howTimes: "In Berlin: zwei ganze Tage, 9:00 bis 17:00 Uhr. Online: vier halbe Tage, 9:00 bis 13:00 Uhr (Berliner Zeit).",
  trainerHeading: "Der Trainer",
  trainerRole: "Trainer & Coach",
  profileLink: "Mehr über Russell",
  deliveryLabel: "Auf Englisch, mit Deutsch als Rückfallebene, wenn es hilft.",
  waysHeading: "Zwei Wege zum Workshop",
  publicCard: {
    heading: "Offener Workshop",
    inPerson: "Vor Ort in Berlin",
    liveOnline: "Live online",
    terms: "€990 pro Person zzgl. MwSt.; höchstens 12 Personen",
    button: "Platz buchen",
  },
  teamCard: {
    heading: "Für das eigene Team",
    body: "Vor Ort im Unternehmen oder online für Teams an mehreren Standorten; ein Team oder mehrere gleichzeitig, bis zu 12 Personen; Preis auf Anfrage",
    button: "Kontakt aufnehmen",
  },
  whyHeading: "Warum Teams den Workshop exklusiv buchen",
  whyBody:
    "Mit dem eigenen Team wird der zweite Teil zur echten Arbeit. Das Team baut das System, das es tatsächlich nutzen wird, mit der eigenen Arbeit und, wenn ein Export möglich ist, mit den eigenen Daten, und alle, die damit arbeiten werden, sind dabei. Ein Team gestaltet sein Board gemeinsam, oder drei, vier Teams bauen jeweils ihr eigenes und sehen, wo sie sich berühren. Der Workshop findet vor Ort statt, überall in Deutschland, oder online für Teams an mehreren Standorten.",
  offersLine:
    "Drei Plätze zum Preis von zwei: drei Plätze im selben Kurs buchen, zwei bezahlen. Beide Kurse? Mit dem Kanban-Paket gibt es 20 % Rabatt. Pro Buchung gilt ein Angebot. Mit noch mehr Kolleginnen und Kollegen? Dann lohnt sich oft ein Inhouse-Workshop.",
  package: {
    heading: "Kanban-Paket",
    intro: "Beide Kanban-Kurse? Der zweite Kurs lässt sich hier ergänzen, beide kosten dann pro Person 20 % weniger, in jedem Format.",
    tick: "Ergänzen",
    chooseDate: "Termin für den zweiten Kurs wählen",
    savingsLabel: "Kanban-Paket (20 %)",
    orderNote: "Kanban for Teams kommt zuerst; angezeigt werden deshalb nur Termine in dieser Reihenfolge.",
    onePerBooking: "Pro Buchung gilt ein Angebot: mit dem Kanban-Paket entfällt das Angebot 3 für 2.",
    summaryName: "Kanban-Paket",
  },
};

export function getWorkshopCopy(locale: Locale): WorkshopCopy {
  return locale === "de" ? de : en;
}

// "Where next" block on a workshop's course page (replaces the related-courses
// cards and the "More courses" band). Russ's approved wording, 4 Dec 2026.
export interface WhereNext {
  heading: string;
  body: string;
  button: string;
  // The course the button leads to: its category slug and course id.
  categoryId: string;
  courseId: string;
}

const whereNext: Record<Locale, Record<string, WhereNext>> = {
  en: {
    kft: {
      heading: "Where next",
      body: "Once your board has been running for a few months, Advanced Kanban for Teams takes it further: forecasting without estimates, reading your flow data, and version two of your system.",
      button: "Advanced Kanban for Teams",
      categoryId: "kanban",
      courseId: "a-kft",
    },
    "a-kft": {
      heading: "Where next",
      body: "When the trouble sits between teams rather than inside one, Flight Level 2 Design is the next step: one system for the work that crosses team boundaries.",
      button: "Flight Level 2 Design",
      categoryId: "flight-levels",
      courseId: "fl2d",
    },
  },
  de: {
    kft: {
      heading: "Wie es weitergeht",
      body: "Läuft das Board seit einigen Monaten, geht Advanced Kanban for Teams den nächsten Schritt: Prognosen ohne Schätzungen, Flow-Daten lesen und Version zwei des eigenen Systems.",
      button: "Advanced Kanban for Teams",
      categoryId: "kanban",
      courseId: "a-kft",
    },
    "a-kft": {
      heading: "Wie es weitergeht",
      body: "Liegen die Probleme eher zwischen den Teams als in einem, ist Flight Level 2 Design der nächste Schritt: ein System für die Arbeit, die über Teamgrenzen hinweg läuft.",
      button: "Flight Level 2 Design",
      categoryId: "flight-levels",
      courseId: "fl2d",
    },
  },
};

export function getWhereNext(courseId: string, locale: Locale): WhereNext | undefined {
  return whereNext[locale][courseId];
}
