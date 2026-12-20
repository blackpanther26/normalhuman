import { test, expect } from "@playwright/test";
import { googleClientId } from "../src/lib/gmail/google-client";
const original = { ...process.env };
test.afterEach(() => {
  process.env = { ...original };
});
test("Google configuration uses the server override for both Gmail and AI", () => {
  process.env.GOOGLE_CLIENT_ID = " server.apps.googleusercontent.com ";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID =
    "public.apps.googleusercontent.com";
  expect(googleClientId()).toBe("server.apps.googleusercontent.com");
  process.env.GOOGLE_CLIENT_ID = " ";
  expect(googleClientId()).toBe("public.apps.googleusercontent.com");
});
test("A missing Google client ID leaves Gmail unavailable", () => {
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  expect(googleClientId()).toBe("");
});
