import { expect, type Page, test } from "@playwright/test";
import axe from "axe-core";
import { adminLogin, doctorPassword } from "./accounts";

const book = "Book an appointment";

async function signUp(page: Page) {
  await page.getByLabel("Full Name").fill("Test Patient");
  await page.getByLabel("Email").fill(`${crypto.randomUUID()}@example.com`);
  await page.getByLabel("Password").fill("password1");
  await page.getByRole("button", { name: "Create Account" }).click();
}

async function staffLogin(
  page: Page,
  role: "admin" | "doctor",
  email: string,
  password: string,
) {
  await page.goto(`/staff/login?role=${role}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await page.waitForURL(`/${role}`);
}

/** Demo doctors are docN@example.com, in this order. */
async function openDoctor(page: Page, name: string) {
  await page.goto("/doctors");
  await page.getByRole("link", { name }).click();
  await page.waitForURL(/appointment/);
}

const days = (page: Page) =>
  page.locator("section").first().locator("button[aria-pressed]");

test("a visitor signs up while booking, then cancels and logs out", async ({
  page,
}) => {
  await openDoctor(page, "Dr. Richard James");
  await page.getByRole("button", { name: book }).click();
  await page.waitForURL(/login/);
  await signUp(page);
  await page.waitForURL(/appointment/);
  await days(page).nth(1).click();
  await page.getByRole("button", { name: "10:30 am" }).click();
  await page.getByRole("button", { name: book }).click();
  await page.waitForURL("/my-appointments");
  await expect(page.getByText(/10:30 am/)).toBeVisible();

  await page.getByRole("button", { name: /Pay Online/ }).click();
  await expect(
    page.getByText("Online payment is not set up yet"),
  ).toBeVisible();

  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Cancel appointment" }).click();
  await expect(
    page.getByRole("main").getByText("Appointment cancelled"),
  ).toBeVisible();

  await page.getByLabel("My account").focus();
  await page.getByRole("button", { name: "Logout" }).click();
  await page.goto("/my-profile");
  await page.waitForURL(/login/);
});

test("a patient edits their profile", async ({ page }) => {
  await page.goto("/login?next=/my-profile");
  await signUp(page);
  await expect(page.getByText("Please confirm your email")).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Phone:").fill("+8801711223344");
  await page.getByLabel("Birthday:").fill("2000-01-04");
  await page.getByRole("button", { name: "Save Information" }).click();
  await expect(page.getByText("4 Jan 2000")).toBeVisible();
});

test("a doctor changes hours and takes a day off", async ({
  page,
  browser,
}) => {
  await staffLogin(page, "doctor", "doc2@example.com", doctorPassword);
  await page.goto("/doctor/profile");
  await page.getByLabel("Opens at").selectOption("12:00");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  // Two days ahead is inside the booking week in every time zone
  const date = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("Day off", { exact: true }).fill(date);
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(1);

  const visitor = await browser.newPage();
  await openDoctor(visitor, "Dr. Emily Larson");
  await expect(
    days(visitor).filter({ hasText: String(Number(date.slice(8))) }),
  ).toBeDisabled();
  await days(visitor).last().click();
  await expect(visitor.getByRole("button", { name: "12:00 pm" })).toBeVisible();
  await expect(visitor.getByText("11:30 am")).toHaveCount(0);
});

test("the admin edits and removes a doctor", async ({ page }) => {
  await staffLogin(page, "admin", adminLogin.email, adminLogin.password);
  await page.goto("/admin/doctors");
  const card = (name: string) =>
    page
      .locator("div.rounded-xl")
      .filter({ has: page.getByText(name, { exact: true }) });
  await card("Dr. Sarah Patel").getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Doctor Name").fill("Dr. Sarah Khan");
  await page.getByRole("button", { name: "Save" }).click();
  await page.waitForURL("/admin/doctors");
  page.on("dialog", (dialog) => dialog.accept());
  await card("Dr. Sarah Khan").getByRole("button", { name: "Remove" }).click();
  await expect(card("Dr. Sarah Khan")).toHaveCount(0);
});

test("panels are closed to others", async ({ page }) => {
  await page.goto("/admin");
  await page.waitForURL("/staff/login?role=admin");
  await staffLogin(page, "doctor", "doc4@example.com", doctorPassword);
  await page.goto("/admin");
  await page.waitForURL("/staff/login?role=admin");
});

test("password links", async ({ page }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText(/If that account exists/)).toBeVisible();
  await page.goto("/reset-password?token=wrong");
  await page.getByLabel("New password").fill("password2");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText(/link has expired/)).toBeVisible();
});

test("wrong addresses give 404 and pages can't be framed", async ({
  request,
}) => {
  for (const path of ["/doctors/Nope", "/doctors/%E0", "/appointment/abc"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  const { "x-frame-options": frame } = (await request.get("/")).headers();
  expect(frame).toBe("DENY");
});

for (const path of [
  "/",
  "/doctors",
  "/about",
  "/contact",
  "/login",
  "/forgot-password",
  "/staff/login",
  "doctor",
]) {
  test(`accessibility and phone width: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    if (path === "doctor") await openDoctor(page, "Dr. Zoe Kelly");
    else await page.goto(path);
    await page.waitForLoadState("networkidle");
    const tooWide = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(tooWide).toBe(false);
    await page.evaluate(axe.source);
    const problems = await page.evaluate(async () => {
      const { violations } = await (
        window as unknown as { axe: typeof axe }
      ).axe.run();
      return violations.map(
        (v) =>
          `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(" ;; ")}`,
      );
    });
    expect(problems).toEqual([]);
  });
}
