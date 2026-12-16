import assert from "node:assert/strict";
import { test } from "node:test";
import { interviewIcs } from "./ics";
import { imageType } from "./storage";
import { companyInput, interviewInput, jobInput, parseForm } from "./validation";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

test("interviewIcs writes one event in UTC with its text escaped", () => {
  const ics = interviewIcs({
    id: "abc",
    startsAt: new Date("2026-12-20T09:30:00Z"),
    minutes: 45,
    title: "Interview: Sales, Retail; Kolkata",
    place: "12 Park Street\nSecond floor",
    url: "https://example.test/candidate",
    stamp: new Date("2026-12-16T00:00:00Z"),
  });
  const lines = ics.split("\r\n");
  assert.equal(lines[0], "BEGIN:VCALENDAR");
  assert.ok(lines.includes("DTSTART:20261220T093000Z"));
  assert.ok(lines.includes("DTEND:20261220T101500Z"));
  assert.ok(lines.includes("SUMMARY:Interview: Sales\\, Retail\\; Kolkata"));
  assert.ok(lines.includes("LOCATION:12 Park Street\\nSecond floor"));
  assert.equal(lines.at(-1), ""); // the file must end with a line break
});

test("long calendar lines are folded without breaking a character", () => {
  const ics = interviewIcs({ id: "a", startsAt: new Date(0), minutes: 30, title: "ক".repeat(80), place: "x", url: "u", stamp: new Date(0) });
  assert.ok(ics.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
  assert.ok(ics.replace(/\r\n /g, "").includes("ক".repeat(80)));
});

const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);

test("interviewInput reads the time as Indian time and checks it", () => {
  const ok = parseForm(interviewInput, form({ startsAt: `${soon}T15:30`, minutes: "30", mode: "video", place: "https://meet.example/abc" }));
  assert.ok(ok.ok, ok.ok ? "" : ok.error);
  assert.equal(ok.data.startsAt.toISOString(), `${soon}T10:00:00.000Z`);

  const refuse = (patch: Record<string, string>) => {
    const result = parseForm(interviewInput, form({ startsAt: `${soon}T15:30`, minutes: "30", mode: "phone", place: "We will call you", ...patch }));
    return result.ok ? "accepted" : result.error;
  };
  assert.equal(refuse({}), "accepted");
  assert.match(refuse({ startsAt: "2020-01-01T10:00" }), /future/);
  assert.match(refuse({ startsAt: "tomorrow" }), /date and time/);
  assert.match(refuse({ mode: "telepathy" }), /interview type/);
  assert.match(refuse({ mode: "video", place: "our usual room" }), /meeting link/);
});

test("a choice question needs at least two different answers", () => {
  const job = {
    title: "Driver", description: "Deliver parcels across the city every weekday.", employmentType: "full_time", workArrangement: "field",
    workCategory: "blue_collar", industry: "Retail", city: "Kolkata", salaryPeriod: "month", experienceMin: "0", education: "none", vacancies: "1",
    status: "draft", deadline: soon,
  };
  const withOptions = (options: string[]) =>
    parseForm(jobInput, form({ ...job, questions: JSON.stringify([{ id: "q1", label: "Which shift?", type: "choice", required: true, options }]) }));
  const ok = withOptions(["Day", " Night ", "Day", ""]);
  assert.ok(ok.ok, ok.ok ? "" : ok.error);
  assert.deepEqual(ok.data.questions[0], { id: "q1", label: "Which shift?", type: "choice", required: true, options: ["Day", "Night"] });
  const bad = withOptions(["Day", "Day"]);
  assert.ok(!bad.ok && /two answers/.test(bad.error));
});

test("imageType trusts the bytes, and never accepts SVG", () => {
  const bytes = (...values: number[]) => new Uint8Array([...values, ...new Array(12).fill(0)]);
  assert.equal(imageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "image/png");
  assert.equal(imageType(bytes(0xff, 0xd8, 0xff)), "image/jpeg");
  assert.equal(imageType(new TextEncoder().encode("RIFF1234WEBPVP8 ")), "image/webp");
  assert.equal(imageType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>")), null);
});

test("companyInput still refuses unsafe websites", () => {
  assert.equal(parseForm(companyInput, form({ name: "A", type: "ngo", city: "Pune", website: "javascript:alert(1)" })).ok, false);
});
