import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir:'./tests', testMatch:'**/*.spec.ts', workers:1, timeout:45000,
  reporter:'list',
  use:{
    baseURL:'http://localhost:3100',
    browserName:'chromium',
    launchOptions:{
      executablePath:process.env.CHROMIUM_EXECUTABLE || undefined,
      args:['--use-fake-device-for-media-stream'],
    },
    trace:'retain-on-failure',
  },
  webServer:{
    command:'PORT=3100 DATABASE_PATH=:memory: npm start',
    url:'http://localhost:3100/api/health',
    reuseExistingServer:false,
  },
})
