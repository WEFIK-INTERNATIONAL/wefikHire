import assert from "node:assert/strict";
import { test } from "node:test";
import { JOB_KINDS, countKinds } from "./kinds";

test("every kind of job has its own address and a real filter", () => {
  assert.deepEqual(JOB_KINDS.get("internship"), { title: "Internship jobs", filters: { type: "internship" } });
  assert.deepEqual(JOB_KINDS.get("work-from-home")?.filters, { arrangement: "remote" });
  assert.deepEqual(JOB_KINDS.get("it-software")?.filters, { industry: "IT & Software" });
  assert.ok([...JOB_KINDS.keys()].every((slug) => /^[a-z0-9-]+$/.test(slug)));
});

test("countKinds adds up the open jobs behind each kind", () => {
  const counts = countKinds([
    { type: "internship", arrangement: "remote", industry: "Retail", fresher: true, jobs: 2 },
    { type: "full_time", arrangement: "onsite", industry: "Retail", fresher: false, jobs: 3 },
  ]);
  assert.equal(counts.get("internship"), 2);
  assert.equal(counts.get("retail"), 5);
  assert.equal(counts.get("work-from-home"), 2);
  assert.equal(counts.get("freshers"), 2);
  assert.equal(counts.get("security") ?? 0, 0);
});
