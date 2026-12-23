import { defineConfig } from "@playwright/test";
import { adminLogin, doctorPassword } from "./e2e/accounts";

// Own ports, build folder and database, so a running dev setup is left alone.
const web = "http://localhost:3200";
const api = "http://localhost:4200";
const testDatabase = process.env.TEST_DATABASE_URL;
if (!testDatabase) throw new Error("Set TEST_DATABASE_URL");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  timeout: 20_000,
  use: {
    baseURL: web,
    channel: process.env.CI ? undefined : "chrome",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npm run start:browser-tests",
      cwd: "../backend",
      url: `${api}/api/health`,
      env: {
        PORT: "4200",
        TEST_DATABASE_URL: testDatabase,
        SEED_PASSWORD: doctorPassword,
        ADMIN_EMAIL: adminLogin.email,
        ADMIN_PASSWORD: adminLogin.password,
        WEB_URL: web,
        RATE_LIMIT: "off",
        // Never the real services from .env
        SMTP_URL: "",
        STRIPE_SECRET_KEY: "",
        CLOUDINARY_NAME: "",
      },
    },
    {
      command: "npx next build && npx next start -p 3200",
      url: web,
      env: { API_URL: api, NEXT_DIST_DIR: ".next-browser-tests" },
    },
  ],
});
