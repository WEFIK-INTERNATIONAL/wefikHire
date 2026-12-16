import assert from "node:assert/strict";
import { test } from "node:test";
import { matchProfile } from "./match";

const job = { city: "Kolkata", workArrangement: "onsite", experienceMin: 2, education: "twelfth", skills: ["Billing", "Customer Handling", "Tally"], title: "Store Supervisor" } as const;
const profile = { title: "Sales Associate", city: " kolkata", experienceYears: 3, education: "graduate", skills: ["customer handling", "billing"] };

test("matchProfile lists what fits and what does not, in plain words", () => {
  const match = matchProfile(job, profile);
  assert.deepEqual(match.fits, ["Same city", "3 years experience", "Graduate", "2 of 3 skills: Billing, Customer Handling"]);
  assert.deepEqual(match.gaps, ["Not listed: Tally"]);
});

test("matchProfile reports gaps without hiding the strengths", () => {
  const match = matchProfile(job, { ...profile, city: "Pune", experienceYears: 0, education: "tenth", skills: ["Tally"] });
  assert.deepEqual(match.fits, ["1 of 3 skills: Tally"]);
  assert.deepEqual(match.gaps, ["Lives in Pune", "Asks for 2 years, has none", "Asks for 12th pass, has 10th pass", "Not listed: Billing, Customer Handling"]);
});

test("a job that asks for nothing has nothing to miss", () => {
  const open = { ...job, workArrangement: "remote", experienceMin: 0, education: "none", skills: [] } as const;
  const match = matchProfile(open, { ...profile, city: "Pune", education: "none", experienceYears: 0, skills: [] });
  assert.deepEqual(match.gaps, []);
  assert.deepEqual(match.fits, ["Remote", "Freshers can apply"]);
  // An unstated education level is unknown, not a failure.
  assert.deepEqual(matchProfile(job, { ...profile, education: "none" }).gaps, ["Education not stated", "Not listed: Tally"]);
});

test("score ranks better matches first and stays between 0 and 1", () => {
  const good = matchProfile(job, profile).score;
  const weak = matchProfile(job, { ...profile, city: "Pune", experienceYears: 0, skills: [] }).score;
  assert.ok(good > weak && good <= 1 && weak >= 0);
});

test("a language counts when a job lists it among its skills", () => {
  const match = matchProfile({ ...job, skills: ["Billing", "Bengali"] }, { ...profile, skills: ["Billing"], languages: ["bengali", "Hindi"] });
  assert.ok(match.fits.includes("2 of 2 skills: Billing, Bengali"));
  assert.deepEqual(match.gaps, []);
});
