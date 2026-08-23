import { expect, test } from "@playwright/test";

test.describe("toolbox catalog and navigation", () => {
  test("the tools index groups tools by category", async ({ page }) => {
    await page.goto("/en/tools");

    await expect(page.getByRole("heading", { level: 1, name: "Developer tools" })).toBeVisible();
    await expect(page.locator('a[href="/en/tools/dns-lookup"]').first()).toBeVisible();
    await expect(page.locator('a[href="/en/tools/whois"]').first()).toBeVisible();
    await expect(page.locator('a[href="/en/tools/registrar"]').first()).toBeVisible();
    await expect(page.locator('a[href="/en/tools/domain-expiration"]').first()).toBeVisible();
    await expect(page.locator('a[href="/en/tools/domain-tools/monitoring"]').first()).toBeVisible();
  });

  test("the domain-tools category page lists the five domain tools", async ({ page }) => {
    await page.goto("/en/tools/domain-tools");

    await expect(page.locator('a[href="/en/tools/dns-lookup"]').first()).toBeVisible();
    await expect(page.locator('a[href="/en/tools/whois"]').first()).toBeVisible();
    await expect(page.locator('a[href="/en/tools/registrar"]').first()).toBeVisible();
    await expect(page.locator('a[href="/en/tools/domain-expiration"]').first()).toBeVisible();
    await expect(page.locator('a[href="/en/tools/domain-tools/monitoring"]').first()).toBeVisible();
  });

  test("the locale switch targets the current page even after client-side navigation", async ({ page }) => {
    await page.goto("/en");

    // Navegação client-side (App Router) — o layout raiz NÃO re-renderiza; o
    // switch precisa acompanhar a rota mesmo assim (bug: mandava pra home).
    await page.getByRole("banner").getByRole("link", { name: "Tools", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/tools$/);

    const ptLink = page.getByRole("group", { name: "Switch language" }).getByRole("link", { name: "Portuguese" });
    await expect(ptLink).toHaveAttribute("href", "/pt/tools");

    await ptLink.click();
    await expect(page).toHaveURL(/\/pt\/tools$/);
    await expect(page.getByRole("heading", { level: 1, name: "Ferramentas para devs" })).toBeVisible();
  });

  test("the header exposes a global sign-in that preserves the current page as returnTo", async ({ page }) => {
    await page.goto("/en/tools/dns-lookup");

    const signIn = page.getByRole("banner").getByRole("link", { name: "Sign in" });
    await expect(signIn).toBeVisible();
    expect(await signIn.getAttribute("href")).toContain(encodeURIComponent("/en/tools/dns-lookup"));
  });

  test("the category switcher preserves the current domain across shareable tools", async ({ page }) => {
    await page.goto("/en/tools/dns-lookup/google.com");

    await page
      .locator('nav[aria-label="Tools in this category"] a[href="/en/tools/whois/google.com"]')
      .click();

    // Navegação client-side só troca a URL quando o RSC resolve — e o RSC roda
    // o lookup WHOIS real (rede externa, latência variável). Timeout folgado.
    await expect(page).toHaveURL(/\/en\/tools\/whois\/google\.com$/, { timeout: 30_000 });
  });
});

test.describe("public tool routes", () => {
  test("the empty tool route shows the form without a result", async ({ page }) => {
    await page.goto("/en/tools/dns-lookup");

    await expect(page.locator("#dns-lookup-domain")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Results for/ })).toHaveCount(0);
  });

  test("submitting the form navigates to the canonical shareable URL and shows the result", async ({ page }) => {
    await page.goto("/en/tools/dns-lookup");

    await page.locator("#dns-lookup-domain").fill("example.com");
    await page.getByRole("button", { name: "Lookup DNS" }).click();

    await expect(page).toHaveURL(/\/en\/tools\/dns-lookup\/example\.com$/);
    await expect(page.getByRole("heading", { name: /Results for example\.com/ })).toBeVisible({ timeout: 30_000 });
  });

  test("opening a result URL directly runs the lookup server-side", async ({ page }) => {
    await page.goto("/en/tools/dns-lookup/google.com");

    await expect(page.getByRole("heading", { name: /Results for google\.com/ })).toBeVisible({ timeout: 30_000 });
  });

  test("re-submitting the same domain re-runs the lookup instead of hanging", async ({ page }) => {
    // Regressão: router.push pra MESMA URL é no-op — o spinner "Consultando..."
    // ficava preso pra sempre ao clicar com o domínio da URL atual.
    await page.goto("/en/tools/dns-lookup/example.com");
    await page.getByRole("heading", { name: /Results for example\.com/ }).waitFor({ timeout: 30_000 });

    await page.getByRole("button", { name: "Lookup DNS" }).click();

    await expect(page.getByRole("button", { name: "Lookup DNS" })).toBeEnabled({ timeout: 30_000 });
    await expect(page.getByRole("heading", { name: /Results for example\.com/ })).toBeVisible();
  });

  test("an invalid domain in the URL renders a safe error instead of crashing", async ({ page }) => {
    const response = await page.goto("/en/tools/dns-lookup/not_a_valid_domain");

    expect(response?.status()).toBeLessThan(500);
    await expect(
      page.getByRole("heading", { name: /doesn't look like a valid domain/i })
    ).toBeVisible({ timeout: 30_000 });
  });

  test("subdomains 301 to the registrable domain on registration-level tools", async ({ page }) => {
    await page.goto("/en/tools/whois/admin.google.com");

    await expect(page).toHaveURL(/\/en\/tools\/whois\/google\.com$/);
  });

  test("dns lookup keeps subdomains in the URL", async ({ page }) => {
    await page.goto("/en/tools/dns-lookup/admin.google.com");

    await expect(page).toHaveURL(/\/en\/tools\/dns-lookup\/admin\.google\.com$/);
    await expect(page.getByRole("heading", { name: /Results for admin\.google\.com/ })).toBeVisible({
      timeout: 30_000,
    });
  });

  test("legacy grouped tool routes 301 to the flat canonical routes", async ({ page }) => {
    await page.goto("/en/tools/domain-tools/dns-lookup/google.com");

    await expect(page).toHaveURL(/\/en\/tools\/dns-lookup\/google\.com$/);
  });

});

test.describe("hydration com fusos divergentes", () => {
  // Browser em BRT + server em UTC (playwright.config webServer TZ=UTC):
  // datas formatadas no SSR precisam bater com a hidratação (React #418).
  test.use({ timezoneId: "America/Sao_Paulo" });

  test("result page hydrates cleanly when server and browser timezones differ", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.goto("/en/tools/dns-lookup/google.com");
    await expect(page.getByRole("heading", { name: /Results for google\.com/ })).toBeVisible({ timeout: 30_000 });

    expect(errors.filter((text) => /hydrat|minified react error/i.test(text))).toEqual([]);
  });
});

test.describe("domain monitoring authentication boundary", () => {
  test("unauthenticated visitors are sent to the auth flow with a returnTo back to monitoring", async ({ page }) => {
    // Mantém o teste hermético mesmo quando GOOGLE_CLIENT_ID real está configurado no .env.
    await page.route("https://accounts.google.com/**", (route) =>
      route.fulfill({ status: 200, contentType: "text/html", body: "external sign-in" })
    );
    const loginRequest = page.waitForRequest((request) => request.url().includes("/api/auth/login"), {
      timeout: 30_000,
    });

    await page.goto("/en/tools/domain-tools/monitoring").catch(() => null);

    const request = await loginRequest;
    expect(request.url()).toContain(encodeURIComponent("/en/tools/domain-tools/monitoring"));
  });

  test("public lookup result URLs keep working without login", async ({ page }) => {
    await page.goto("/en/tools/whois/google.com");

    await expect(page).toHaveURL(/\/en\/tools\/whois\/google\.com$/);
    // O resultado pode vir OK ou degradado (timeout/rate limit do registry) — ambos são "funcionando sem login".
    await expect(
      page.getByText(/Results for google\.com|Timed out|Unavailable|Rate limited/).first()
    ).toBeVisible({ timeout: 45_000 });
  });
});
