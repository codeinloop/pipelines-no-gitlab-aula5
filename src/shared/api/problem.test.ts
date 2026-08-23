import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { PROBLEM_CATALOG, problemResponse, problemTypeUri, type ProblemCode } from "./problem";

const APP_URL = "https://codetools.test";

beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = APP_URL;
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_APP_URL;
});

describe("problem type URIs", () => {
  test("every code points to the category landing error catalog anchor (id === code)", () => {
    for (const code of Object.keys(PROBLEM_CATALOG) as ProblemCode[]) {
      expect(problemTypeUri(code)).toBe(`${APP_URL}/tools/domain-tools#${code}`);
    }
  });

  test("problemResponse emits the repointed type URI in the body", async () => {
    const response = problemResponse("validation_error", { instance: "/api/v1/dns/not-a-domain" });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.type).toBe(`${APP_URL}/tools/domain-tools#validation_error`);
    expect(body.code).toBe("validation_error");
  });
});
