import { chromium, firefox, webkit, Browser, BrowserContext, Page, ConsoleMessage } from 'playwright';
import { TestConfig } from './types';
import path from 'path';
import fs from 'fs';

export class BrowserController {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private _page: Page | null = null;
  private consoleMessages: ConsoleMessage[] = [];

  get page(): Page {
    if (!this._page) {
      throw new Error('Browser not launched. Call launch() first.');
    }
    return this._page;
  }

  async launch(config: TestConfig): Promise<void> {
    const engines = { chromium, firefox, webkit } as const;
    const launcher = engines[config.browser];

    // Try default Playwright path first, fall back to cached browser
    const launchOptions: Parameters<typeof chromium.launch>[0] = {
      headless: config.headless,
    };

    const cachedChrome = path.join(
      process.env.HOME || '/root',
      '.cache/ms-playwright/chromium-1194/chrome-linux/chrome'
    );

    try {
      this.browser = await launcher.launch(launchOptions);
    } catch {
      if (config.browser === 'chromium' && fs.existsSync(cachedChrome)) {
        this.browser = await launcher.launch({
          ...launchOptions,
          executablePath: cachedChrome,
        });
      } else {
        throw new Error(
          `Could not launch ${config.browser}. Run: npx playwright install ${config.browser}`
        );
      }
    }

    this.context = await this.browser.newContext();
    this._page = await this.context.newPage();
    this._page.on('console', (msg) => this.consoleMessages.push(msg));
  }

  async navigateTo(url: string, timeout: number): Promise<void> {
    await this.page.goto(url, { waitUntil: 'load', timeout });
  }

  async setViewport(width: number, height: number): Promise<void> {
    await this.page.setViewportSize({ width, height });
  }

  async takeScreenshot(filepath: string, fullPage: boolean = true): Promise<Buffer> {
    return this.page.screenshot({ path: filepath, fullPage, type: 'png' });
  }

  async takeElementScreenshot(selector: string, filepath: string): Promise<Buffer | null> {
    const element = this.page.locator(selector);
    if ((await element.count()) === 0) return null;
    return element.first().screenshot({ path: filepath, type: 'png' });
  }

  getConsoleMessages(): ConsoleMessage[] {
    return [...this.consoleMessages];
  }

  async close(): Promise<void> {
    await this.browser?.close();
    this.browser = null;
    this.context = null;
    this._page = null;
  }
}
