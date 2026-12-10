const { Before, BeforeAll, AfterAll, After } = require("@cucumber/cucumber");
const { chromium } = require("playwright");
const { setDefaultTimeout } = require("@cucumber/cucumber");

setDefaultTimeout(10 * 1000);

BeforeAll(async function () {
  require("dotenv").config();
  // Browsers are expensive in Playwright so only create 1
  global.browser = process.env.GITHUB_ACTIONS
    ? await chromium.launch()
    : await chromium.launch({
        // Set headless to false to watch test runs
        headless: true,
        // Slow so we can see things happening
        //slowMo: 1500,
      });
});

AfterAll(async function () {
  await global.browser.close();
});

// Create a new test context and page per scenario
Before(async function (scenario) {
  this.context = await global.browser.newContext({});
  console.log(`SCENARIO: ${scenario.pickle.name}`);

  if (this.SCENARIO_ID_HEADER) {
    await this.context.setExtraHTTPHeaders({
      "x-scenario-id": this.SCENARIO_ID_HEADER,
    });
  }

  this.page = await this.context.newPage();

  if (process.env.BROWSER_DIAGNOSTICS) {
    const startedAt = Date.now();
    const log = (event, details = "") => {
      console.log(
        `[browser +${Date.now() - startedAt}ms] ${event}${details ? `: ${details}` : ""}`
      );
    };

    this.page.on("framenavigated", (frame) => {
      if (frame === this.page.mainFrame()) {
        log("main frame navigated", frame.url());
      }
    });
    this.page.on("domcontentloaded", () =>
      log("DOMContentLoaded", this.page.url())
    );
    this.page.on("load", () => log("load", this.page.url()));
    this.page.on("requestfailed", (request) =>
      log(
        "request failed",
        `${request.method()} ${request.url()} (${request.failure()?.errorText})`
      )
    );
    this.page.on("response", (response) => {
      if (response.status() >= 400) {
        log(
          "error response",
          `${response.status()} ${response.request().method()} ${response.url()}`
        );
      }
    });
    this.page.on("pageerror", (error) => log("page error", error.message));
  }
});

// Cleanup after each scenario
After(async function () {
  await this.page.close();
  await this.context.close();
});
