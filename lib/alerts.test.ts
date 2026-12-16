import assert from "node:assert/strict";
import { test } from "node:test";
import { alertLabel, cleanAlert } from "./alert-filters";

test("cleanAlert keeps only known filters with real values", () => {
  assert.deepEqual(
    cleanAlert({ q: "  driver ", city: "Kolkata", type: "full_time", arrangement: "moon", industry: "Nope", minPay: "15000", experience: "0", page: "4", company: "x" }),
    { q: "driver", city: "Kolkata", type: "full_time", minPay: 15000, experience: 0 },
  );
  assert.deepEqual(cleanAlert({ q: " ", minPay: "-5", experience: "", type: "toString" }), {});
});

test("alertLabel reads as a sentence a person recognises", () => {
  assert.equal(alertLabel({ q: "driver", city: "Kolkata", type: "full_time", minPay: 15000 }), "driver jobs in Kolkata · Full-time · ₹15,000+ a month");
  assert.equal(alertLabel({ experience: 0, arrangement: "remote" }), "Jobs · Remote · Freshers can apply");
});
