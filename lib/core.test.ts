import assert from "node:assert/strict";
import { test } from "node:test";
import { formatSalary, safeNext, slugify, splitList, toCsv } from "./format";
import { isPdf, safeFileName } from "./storage";
import { jobPostingJsonLd, jsonLdScript } from "./jsonld";
import { jobInput, memberInput, parseForm, profileInput, reportInput, verificationInput } from "./validation";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

const validJob = {
  title: "Retail Sales Associate",
  description: "Help customers on the shop floor and handle billing at the counter.",
  employmentType: "full_time",
  workArrangement: "onsite",
  workCategory: "blue_collar",
  industry: "Retail",
  city: "Kolkata",
  salaryMin: "12000",
  salaryMax: "15000",
  salaryPeriod: "month",
  salaryPublic: "on",
  experienceMin: "0",
  education: "none",
  skills: "Billing, Hindi, Billing",
  vacancies: "5",
  questions: JSON.stringify([{ id: "q1", label: "Can you join immediately?", type: "yes_no", required: true }]),
  status: "published",
  deadline: tomorrow,
};

test("safeNext only allows same-site paths", () => {
  assert.equal(safeNext("/jobs/abc"), "/jobs/abc");
  for (const hostile of ["//evil.example", "/\\evil.example", "https://evil.example", "", undefined, 5]) {
    assert.equal(safeNext(hostile, "/home"), "/home");
  }
});

test("slugify and splitList normalise free text", () => {
  assert.equal(slugify("  Sales Executive — Kolkata!  "), "sales-executive-kolkata");
  assert.equal(slugify("বিক্রয়"), "");
  assert.deepEqual(splitList("Billing, Hindi, , Billing"), ["Billing", "Hindi"]);
});

test("formatSalary respects the employer's privacy choice", () => {
  const pay = { salaryMin: 12000, salaryMax: 15000, salaryPeriod: "month", salaryPublic: true } as const;
  assert.equal(formatSalary(pay), "₹12,000 – ₹15,000 / month");
  assert.equal(formatSalary({ ...pay, salaryPublic: false }), null);
  assert.equal(formatSalary({ ...pay, salaryMin: null }), "₹15,000 / month");
});

test("jobInput accepts a valid posting and normalises it", () => {
  const result = parseForm(jobInput, form(validJob));
  assert.ok(result.ok, result.ok ? "" : result.error);
  assert.deepEqual(result.data.skills, ["Billing", "Hindi"]);
  assert.equal(result.data.resumeRequired, false);
  assert.equal(result.data.pincode, null);
  assert.equal(result.data.questions.length, 1);
  assert.ok(result.data.deadline > new Date());
});

test("jobInput rejects bad postings with a readable message", () => {
  const reject = (patch: Record<string, string>) => {
    const result = parseForm(jobInput, form({ ...validJob, ...patch }));
    assert.equal(result.ok, false);
    return result.ok ? "" : result.error;
  };
  assert.match(reject({ salaryMin: "20000" }), /Minimum salary/);
  assert.match(reject({ title: "" }), /Job title is required/);
  assert.match(reject({ status: "live" }), /status/);
  assert.match(reject({ deadline: "2020-01-01" }), /deadline/i);
  assert.match(reject({ pincode: "12" }), /PIN code/);
  assert.match(reject({ questions: "{not json" }), /questions/i);
});

test("profileInput validates Indian mobile numbers and link schemes", () => {
  const base = { title: "Delivery Partner", phone: "98765 43210", city: "Kolkata", experienceYears: "2", education: "tenth" };
  const ok = parseForm(profileInput, form(base));
  assert.ok(ok.ok && ok.data.phone === "9876543210");
  assert.equal(parseForm(profileInput, form({ ...base, phone: "12345" })).ok, false);
  assert.equal(parseForm(profileInput, form({ ...base, resumeUrl: "javascript:alert(1)" })).ok, false);
});

test("JobPosting structured data disappears with the vacancy and hides private pay", () => {
  const source = {
    isLive: true,
    job: {
      id: "id-1",
      slug: "sales-kolkata-abc123",
      title: "Sales </script>",
      description: "Sell things.",
      employmentType: "internship",
      workArrangement: "remote",
      city: "Kolkata",
      area: null,
      pincode: null,
      salaryMin: 5000,
      salaryMax: 8000,
      salaryPeriod: "month",
      salaryPublic: true,
      publishedAt: new Date("2026-12-01T00:00:00Z"),
      expiresAt: new Date("2026-12-31T00:00:00Z"),
    },
    company: { name: "Demo Stores", slug: "demo-stores", website: null },
  } as const;

  const live = jobPostingJsonLd(source, "https://example.test");
  assert.equal(live?.employmentType, "INTERN");
  assert.equal(live?.jobLocationType, "TELECOMMUTE");
  assert.equal(live?.baseSalary?.value.unitText, "MONTH");
  assert.equal(live?.url, "https://example.test/jobs/sales-kolkata-abc123");
  assert.ok(!jsonLdScript(live).includes("</script>"));

  assert.equal(jobPostingJsonLd({ ...source, isLive: false }, "https://example.test"), null);
  const hidden = jobPostingJsonLd({ ...source, job: { ...source.job, salaryPublic: false } }, "https://example.test");
  assert.equal(hidden && "baseSalary" in hidden, false);
});

test("verificationInput needs only a phone, and tidies a GSTIN", () => {
  const minimal = parseForm(verificationInput, form({ contactPhone: "+91 98765-43210" }));
  assert.ok(minimal.ok && minimal.data.contactPhone === "+919876543210" && minimal.data.gstin === null);

  const withGstin = parseForm(verificationInput, form({ contactPhone: "9876543210", gstin: "19abcde1234f1z5" }));
  assert.ok(withGstin.ok && withGstin.data.gstin === "19ABCDE1234F1Z5");

  const bad = parseForm(verificationInput, form({ contactPhone: "9876543210", gstin: "not-a-gstin" }));
  assert.ok(!bad.ok && /GSTIN/.test(bad.error));
  assert.equal(parseForm(verificationInput, form({ contactPhone: "9876543210", proofUrl: "javascript:alert(1)" })).ok, false);
});

test("team and report forms reject values outside their lists", () => {
  const member = parseForm(memberInput, form({ email: "Person@Example.com", role: "recruiter" }));
  assert.ok(member.ok && member.data.email === "person@example.com");
  // Ownership cannot be handed out from the team page.
  assert.equal(parseForm(memberInput, form({ email: "person@example.com", role: "owner" })).ok, false);

  assert.ok(parseForm(reportInput, form({ reason: "asks_for_money" })).ok);
  assert.equal(parseForm(reportInput, form({ reason: "spam" })).ok, false);
});

test("toCsv quotes awkward cells and defuses spreadsheet formulas", () => {
  assert.equal(toCsv([["Name", "Note"], ["Asha, R", 'said "hi"']]), 'Name,Note\r\n"Asha, R","said ""hi"""');
  assert.equal(toCsv([["=HYPERLINK(1)", "+919876543210", "-5", "@x", 7, null]]), "'=HYPERLINK(1),'+919876543210,'-5,'@x,7,");
});

test("resume uploads are checked by content, and download names are made safe", () => {
  const bytes = (text: string) => new TextEncoder().encode(text);
  assert.equal(isPdf(bytes("%PDF-1.7 ...")), true);
  assert.equal(isPdf(bytes("<html>not a pdf</html>")), false);
  assert.equal(isPdf(bytes("%PDF")), false);
  assert.equal(safeFileName('../../etc/passwd".pdf'), "etcpasswd.pdf");
  assert.equal(safeFileName("My Resume (final).PDF"), "My Resume final.pdf");
  assert.equal(safeFileName("résumé.pdf"), "rsum.pdf");
  assert.equal(safeFileName("...."), "resume.pdf");
});
