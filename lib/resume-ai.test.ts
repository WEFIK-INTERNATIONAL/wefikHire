import assert from "node:assert/strict";
import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import { type ResumeReading, readResumePdf, toProfileDraft } from "./resume-ai";
import { parseForm, profileInput } from "./validation";

const reading: ResumeReading = {
  is_resume: true,
  title: "Retail Sales Associate",
  summary: "Three years on the shop floor.",
  phone: "+91 98765-43210",
  city: "Kolkata",
  experience_years: 3.4,
  education: "graduate",
  qualification: "B.Com, University of Calcutta, 2021",
  skills: ["Billing", "Customer handling", "billing"],
  languages: ["Bengali", "Hindi"],
  work_history: [{ role: "Sales Associate", company: "Demo Mart", start: "Jan 2022", end: "Present", details: "Billing and stock." }],
};

test("toProfileDraft turns a clean reading into form values", () => {
  const draft = toProfileDraft(reading);
  assert.equal(draft.title, "Retail Sales Associate");
  assert.equal(draft.phone, "+919876543210");
  assert.equal(draft.experienceYears, 3); // whole years, rounded down: never overstate experience
  assert.equal(draft.education, "graduate");
  assert.equal(draft.skills, "Billing, Customer handling");
  assert.equal(draft.workHistory.length, 1);
});

test("toProfileDraft leaves out what the form would refuse", () => {
  const draft = toProfileDraft({
    ...reading,
    title: null,
    phone: "1800 22 44",
    experience_years: 400,
    education: null,
    skills: ["React, Next.js", "x".repeat(90), ...Array.from({ length: 40 }, (_, i) => `Skill ${i}`)],
    summary: "y".repeat(3000),
    work_history: [
      { role: "", company: "No role", start: null, end: null, details: null },
      ...Array.from({ length: 15 }, (_, i) => ({ role: `Role ${i}`, company: null, start: null, end: null, details: null })),
    ],
  });
  assert.equal(draft.title, undefined);
  assert.equal(draft.phone, undefined);
  assert.equal(draft.experienceYears, undefined);
  assert.equal(draft.education, undefined);
  // A comma separates skills in the form, so one skill must never contain one.
  assert.ok(draft.skills!.startsWith("React / Next.js, "));
  assert.equal(draft.skills!.split(", ").length, 20);
  assert.equal(draft.summary!.length, 1000);
  assert.equal(draft.workHistory.length, 10);
});

test("a draft always passes the profile form's own checks", () => {
  const draft = toProfileDraft(reading);
  const data = new FormData();
  for (const [name, value] of Object.entries(draft)) {
    data.set(name, name === "workHistory" ? JSON.stringify(value) : String(value));
  }
  const result = parseForm(profileInput, data);
  assert.ok(result.ok, result.ok ? "" : result.error);
  assert.equal(result.data.workHistory[0].company, "Demo Mart");
  assert.equal(result.data.qualification, "B.Com, University of Calcutta, 2021");
});

// A stand-in for the Claude API, so the real SDK client is exercised without a key or a bill.
const servers: Server[] = [];
after(() => servers.forEach((server) => server.close()));

async function stubClient(status: number, message: Record<string, unknown>) {
  const seen: { body?: Record<string, unknown>; headers?: NodeJS.Dict<string | string[]> } = {};
  const server = createServer((request, response) => {
    let text = "";
    request.on("data", (chunk) => (text += chunk));
    request.on("end", () => {
      seen.body = JSON.parse(text);
      seen.headers = request.headers;
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(message));
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { seen, client: new Anthropic({ apiKey: "test", authToken: null, baseURL, maxRetries: 0 }) };
}

const reply = (text: string, stop_reason = "end_turn") => ({
  id: "msg_test",
  type: "message",
  role: "assistant",
  model: "claude-opus-5-5",
  content: text ? [{ type: "text", text }] : [],
  stop_reason,
  stop_sequence: null,
  usage: { input_tokens: 10, output_tokens: 10 },
});

const pdf = new TextEncoder().encode("%PDF-1.4 test");

test("readResumePdf sends the PDF as a document and returns a draft", async () => {
  const { client, seen } = await stubClient(200, reply(JSON.stringify(reading)));
  const result = await readResumePdf(pdf, client);
  assert.ok("draft" in result);
  assert.equal(result.draft.city, "Kolkata");

  const content = (seen.body!.messages as { content: { type: string; source?: Record<string, string> }[] }[])[0].content;
  const document = content.find((block) => block.type === "document");
  assert.equal(document?.source?.media_type, "application/pdf");
  assert.equal(Buffer.from(document!.source!.data, "base64").toString(), "%PDF-1.4 test");
});

test("readResumePdf explains a file that is not a resume", async () => {
  const { client } = await stubClient(200, reply(JSON.stringify({ ...reading, is_resume: false })));
  const result = await readResumePdf(pdf, client);
  assert.ok("error" in result && /does not look like a resume/i.test(result.error));
});

test("readResumePdf fails softly when the service refuses, cuts off, overloads or returns nonsense", async (t) => {
  t.mock.method(console, "error", () => {}); // each failure is logged for the operator
  for (const [status, message] of [
    [200, reply("", "refusal")],
    [200, reply('{"is_resume": true, "title": "Ret', "max_tokens")],
    [200, reply("not json")],
    [529, { type: "error", error: { type: "overloaded_error", message: "Overloaded" } }],
    [401, { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }],
  ] as const) {
    const { client } = await stubClient(status, message);
    const result = await readResumePdf(pdf, client);
    assert.ok("error" in result, `status ${status} should not produce a draft`);
    assert.match(result.error, /fill in the form yourself/i);
    assert.doesNotMatch(result.error, /key|overloaded|json/i); // internals stay in the log
  }
});
