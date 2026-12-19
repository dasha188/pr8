import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests',use:{baseURL:'http://127.0.0.1:4173',browserName:'chromium',launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},trace:'retain-on-failure'},workers:1,webServer:{command:'npm run dev',url:'http://127.0.0.1:4173/api/meta',reuseExistingServer:false,timeout:15000}});
