import config from "./playwright.config.js";
export default {
  ...config,
  testMatch: "**/google.flow.js",
  metadata: { googleFlow: true },
};
