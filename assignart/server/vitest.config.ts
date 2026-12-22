import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'], testTimeout: 20_000, hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test', APP_SECRET: 'test-secret-test-secret-test-secret-1234', STORAGE_DIR: '.data/test-storage',
      RAZORPAY_KEY_ID: 'rzp_test_dummy', RAZORPAY_KEY_SECRET: 'dummy-key-secret', RAZORPAY_WEBHOOK_SECRET: 'dummy-webhook-secret',
      DATABASE_URL: '',
    },
  },
});
