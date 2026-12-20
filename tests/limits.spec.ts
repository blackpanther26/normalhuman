import { test, expect } from "@playwright/test";
import { createLimits } from "../src/app/api/limits";

test("verification allows 60 checks per rolling minute", () => {
  let now = 0;
  const limits = createLimits(() => now);
  for (let i = 0; i < 60; i++) expect(limits.verify()).toBe(true);
  now = 59999;
  expect(limits.verify()).toBe(false);
  now++;
  expect(limits.verify()).toBe(true);
});

test("four requests per account per minute share a 40-request rolling day", () => {
  let now = 0;
  const limits = createLimits(() => now);
  for (let i = 0; i < 4; i++) expect(limits.generate("first")).toBe(true);
  expect(limits.generate("first")).toBe(false);
  expect(limits.generate("second")).toBe(true);
  now = 59999;
  expect(limits.generate("first")).toBe(false);
  now++;
  expect(limits.generate("first")).toBe(true);
  for (let i = 0; i < 34; i++) expect(limits.generate("user" + i)).toBe(true);
  expect(limits.generate("next")).toBe(false);
  now = 86400000;
  for (let i = 0; i < 5; i++) expect(limits.generate("new" + i)).toBe(true);
  expect(limits.generate("last")).toBe(false);
});
