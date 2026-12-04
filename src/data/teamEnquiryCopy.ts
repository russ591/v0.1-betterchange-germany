// Wording for the "For your team" enquiry panel on the Kanban hub
// (TeamEnquiry.astro): a short set of questions that expands in the page
// instead of sending the visitor to a blank contact form. The English
// questions were drafted on 3 Dec 2026 and are for Russ to approve; the German
// follows the site rules (no direct address, English course names, colon
// gender form). The answers travel in the same Netlify form as the contact
// page (`contact` / `contact-de`), composed into its `message` field.
import type { Locale } from "@/lib/i18n";

export interface TeamEnquiryCopy {
  open: string;
  close: string;
  reassure: string;
  qTeams: string;
  teams: string[];
  qSize: string;
  sizes: string[];
  // Shown when the biggest team size is chosen (the last entry of `sizes`).
  sizeHint: string;
  qToday: string;
  pickAny: string;
  today: string[];
  qChallenge: string;
  fewWords: string;
  placeholder: string;
  suggestions: string[];
  qCourse: string;
  qWhere: string;
  where: string[];
  notSure: string;
  name: string;
  email: string;
  previewHeading: string;
  notSaid: string;
  consent: string;
  send: string;
  // Labels used when the answers are composed into the message.
  msg: {
    intro: string;
    teams: string;
    size: string;
    today: string;
    challenge: string;
    workshop: string;
    where: string;
  };
}

const en: TeamEnquiryCopy = {
  open: "Tell us about your teams",
  close: "Hide the questions",
  reassure: "About a minute. No commitment, and a reply within a business day.",
  qTeams: "How many teams would take part?",
  teams: ["1 team", "2 to 3", "4 to 6", "7 or more"],
  qSize: "How big is a typical team?",
  sizes: ["Up to 6", "7 to 12", "13 or more"],
  sizeHint: "A workshop takes up to 12 people. Larger teams would be split across two sessions.",
  qToday: "How do they work today?",
  pickAny: "Pick any",
  today: ["A Kanban board already", "Scrum", "No shared method yet", "It varies by team"],
  qChallenge: "What is getting in the way?",
  fewWords: "A few words is plenty",
  placeholder: "For example: too much started and not enough finished.",
  suggestions: ["Too much in progress", "Unpredictable delivery", "Urgent work jumps the queue", "Blockers and dependencies"],
  qCourse: "Which workshop sounds closer?",
  qWhere: "Where would you like it?",
  where: ["At our office", "Online", "Not sure yet"],
  notSure: "Not sure yet",
  name: "Your name",
  email: "Email",
  previewHeading: "What we'll receive",
  notSaid: "not said",
  consent: "I agree to my data being used to respond to this enquiry, in line with the [privacy policy](privacy).",
  send: "Send enquiry",
  msg: {
    intro: "Enquiry about a Kanban workshop for a team",
    teams: "Teams",
    size: "Team size",
    today: "Working today",
    challenge: "Getting in the way",
    workshop: "Workshop",
    where: "Where",
  },
};

const de: TeamEnquiryCopy = {
  open: "Das Team kurz beschreiben",
  close: "Fragen ausblenden",
  reassure: "Dauert etwa eine Minute. Unverbindlich, und die Antwort kommt innerhalb eines Werktags.",
  qTeams: "Wie viele Teams würden teilnehmen?",
  teams: ["1 Team", "2 bis 3", "4 bis 6", "7 oder mehr"],
  qSize: "Wie groß ist ein typisches Team?",
  sizes: ["Bis zu 6", "7 bis 12", "13 oder mehr"],
  sizeHint: "Ein Workshop hat bis zu 12 Teilnehmer:innen. Größere Teams würden auf zwei Termine aufgeteilt.",
  qToday: "Wie wird heute gearbeitet?",
  pickAny: "Mehrfachauswahl möglich",
  today: ["Es gibt schon ein Kanban-Board", "Scrum", "Noch keine gemeinsame Methode", "Von Team zu Team verschieden"],
  qChallenge: "Was steht im Weg?",
  fewWords: "Ein paar Stichworte genügen",
  placeholder: "Zum Beispiel: zu viel angefangen und zu wenig fertig.",
  suggestions: [
    "Zu viel gleichzeitig in Arbeit",
    "Lieferung nicht vorhersehbar",
    "Dringendes drängelt sich vor",
    "Blockaden und Abhängigkeiten",
  ],
  qCourse: "Welcher Workshop passt eher?",
  qWhere: "Wo soll der Workshop stattfinden?",
  where: ["Bei uns vor Ort", "Online", "Noch offen"],
  notSure: "Noch unklar",
  name: "Name",
  email: "E-Mail",
  previewHeading: "Das kommt bei uns an",
  notSaid: "keine Angabe",
  consent: "Ich bin damit einverstanden, dass meine Daten gemäß der [Datenschutzerklärung](privacy) zur Beantwortung dieser Anfrage verwendet werden.",
  send: "Anfrage senden",
  msg: {
    intro: "Anfrage zu einem Kanban-Workshop für ein Team",
    teams: "Teams",
    size: "Teamgröße",
    today: "Arbeitsweise heute",
    challenge: "Was im Weg steht",
    workshop: "Workshop",
    where: "Ort",
  },
};

export function getTeamEnquiryCopy(locale: Locale): TeamEnquiryCopy {
  return locale === "de" ? de : en;
}
