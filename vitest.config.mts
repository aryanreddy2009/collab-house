import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  resolve: { alias: { "@": at("./src"), "server-only": at("./tests/empty.ts") } },
  test: {
    include: ["tests/unit/**/*.test.ts"], globalSetup: "./tests/setup.ts", fileParallelism: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5433/collab_test", SITE_URL: "http://localhost:3000",
      AUTH_SECRET: "test-secret-that-is-only-used-in-tests", RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "secret", RAZORPAY_WEBHOOK_SECRET: "hook", RAZORPAY_PREMIUM_PLAN_ID: "plan_x",
    },
  },
});
