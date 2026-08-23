import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import sitemap from "./sitemap";

const APP_URL = "https://codetools.test";

beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = APP_URL;
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_APP_URL;
});

describe("sitemap", () => {
  test("no longer lists /docs pages — API docs live inside tool/category pages", () => {
    const urls = sitemap().map((entry) => entry.url);

    expect(urls.some((url) => url.includes("/docs"))).toBe(false);
    // As páginas que hospedam a documentação seguem presentes.
    expect(urls).toContain(`${APP_URL}/pt/tools/domain-tools`);
    expect(urls).toContain(`${APP_URL}/en/tools/domain-tools`);
    expect(urls).toContain(`${APP_URL}/pt/tools/dns-lookup`);
  });
});
