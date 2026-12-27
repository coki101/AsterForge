import { expect, test } from "@playwright/test";

test("AsterForge dashboard renders runtime telemetry [asterforge-smoke]", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/app/home");
  await expect(page.getByRole("heading", { name: "Live operations" })).toBeVisible();
  await expect(
    page.locator(".af-ops-health-label").filter({ hasText: "AGENT SERVER" }),
  ).toBeVisible();
  await expect(
    page.locator(".af-ops-health-label").filter({ hasText: "WORKSPACE" }),
  ).toBeVisible();

  await test.info().attach("asterforge-dashboard", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
  expect(pageErrors).toEqual([]);
});

test(
  "Neural Chat sends a message and receives a local reply without Ollama [asterforge-smoke]",
  async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto("/app/neural-chat");
    const createConversation = page.locator(
      ".af-ws-chat-sidebar-head button",
    );
    await expect(createConversation).toBeVisible();
    await createConversation.click();

    const composer = page.getByPlaceholder("Write a message…");
    await expect(composer).toBeVisible();
    await composer.fill("Hola, ¿puedes ayudarme a organizar un proyecto?");
    const sendButton = page.getByRole("button", { name: /Send/ });
    await expect(sendButton).toBeEnabled();
    await sendButton.click();

    const assistantMessage = page.locator(".af-ws-message--assistant").last();
    await expect(assistantMessage).toBeVisible();
    await expect(assistantMessage).toContainText("objetivo principal");
    await expect(page.getByText(/Local response ready/)).toBeVisible();

    await test.info().attach("asterforge-neural-chat", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
    expect(pageErrors).toEqual([]);
  },
);
