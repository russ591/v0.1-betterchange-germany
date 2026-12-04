// Builds a "add to Google Calendar" link for the confirmation email —
// a plain URL with the event pre-filled, so it works with one click and
// needs no attachment or backend call. Google Calendar covers the most
// common case cheaply; other providers (Outlook, Apple Mail via an
// attached .ics file) can be added later if needed.
function toGoogleCalendarDate(isoString) {
  return isoString.slice(0, 10).replace(/-/g, "");
}

// The session's start day as seen in Berlin ("20270906"), so a start stored
// as the evening before in UTC still lands on the right day.
function berlinDay(isoString) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(isoString));
  return parts.replace(/-/g, "");
}

// "9:00-13:00|4" -> { dates: "20270906T090000/20270906T130000", days: 4 }, or null.
export function parseTimedCalendar(value, startIso) {
  const match = typeof value === "string" && value.match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})\|(\d{1,2})$/);
  if (!match) return null;
  const [, sh, sm, eh, em, days] = match;
  if (Number(days) < 2) return null;
  const pad = (n) => String(n).padStart(2, "0");
  const day = berlinDay(startIso);
  return { dates: `${day}T${pad(sh)}${sm}00/${day}T${pad(eh)}${em}00`, days: Number(days) };
}

// Returns null for self-paced sessions (no session-date-iso at all) or
// any other missing/invalid date — the email simply omits the button.
export function buildGoogleCalendarUrl(data, locale = "en") {
  const startIso = data["session-date-iso"];
  const endIso = data["session-end-date-iso"];
  if (!startIso || !endIso) return null;
  if (Number.isNaN(new Date(startIso).getTime()) || Number.isNaN(new Date(endIso).getTime())) return null;

  // A multi-day online session ("9:00-13:00|4" in session-calendar): four
  // timed entries, one per day, as a daily recurrence in Berlin time.
  const timed = parseTimedCalendar(data["session-calendar"], startIso);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: data.course || "Training course",
    dates: timed ? timed.dates : `${toGoogleCalendarDate(startIso)}/${toGoogleCalendarDate(endIso)}`,
    details:
      locale === "de"
        ? `Ihre Anmeldung für ${data.course || "diesen Kurs"} bei Better Change Germany.`
        : `Your registration for ${data.course || "this course"} with Better Change Germany.`,
    location: data.location || "",
  });

  if (timed) {
    params.set("ctz", "Europe/Berlin");
    params.set("recur", `RRULE:FREQ=DAILY;COUNT=${timed.days}`);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
