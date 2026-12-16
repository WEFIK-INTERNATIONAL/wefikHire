/** 2026-12-20T09:30:00.000Z -> 20261220T093000Z */
const stampOf = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

const escape = (value: string) => value.replace(/[\\,;]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Calendar files allow 75 bytes a line. Longer ones continue on the next line after a space. */
function fold(line: string) {
  const parts: string[] = [];
  let part = "";
  for (const character of line) {
    if (Buffer.byteLength(part + character) > 74) {
      parts.push(part);
      part = "";
    }
    part += character;
  }
  return [...parts, part].join("\r\n ");
}

/** A calendar file (.ics) with one interview, for any phone or computer calendar. */
export const interviewIcs = (event: {
  id: string;
  startsAt: Date;
  minutes: number;
  title: string;
  place: string;
  url: string;
  stamp: Date;
}) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//wefikHire//Interviews//EN",
    "BEGIN:VEVENT",
    `UID:${event.id}@wefikhire`,
    `DTSTAMP:${stampOf(event.stamp)}`,
    `DTSTART:${stampOf(event.startsAt)}`,
    `DTEND:${stampOf(new Date(event.startsAt.getTime() + event.minutes * 60_000))}`,
    `SUMMARY:${escape(event.title)}`,
    `LOCATION:${escape(event.place)}`,
    `URL:${event.url}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
