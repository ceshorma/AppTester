import { TestConfig, Viewport } from './types';
import path from 'path';

export const DEFAULT_VIEWPORTS: Viewport[] = [
  { name: 'mobile', width: 375, height: 667 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

export function buildConfig(overrides: Partial<TestConfig>): TestConfig {
  const outputDir = overrides.outputDir || path.resolve(process.cwd(), 'output');
  return {
    url: overrides.url || '',
    outputDir,
    screenshotDir: path.join(outputDir, 'screenshots'),
    viewports: overrides.viewports || DEFAULT_VIEWPORTS,
    timeout: overrides.timeout || 30000,
    headless: overrides.headless !== undefined ? overrides.headless : true,
    browser: overrides.browser || 'chromium',
  };
}

export const THRESHOLDS = {
  pageLoadWarn: 3000,
  pageLoadFail: 8000,
  fcpWarn: 2000,
  fcpFail: 4000,
  maxConsoleWarnings: 3,
  minTapTarget: 44,
  maxFontFamilies: 4,
  maxInternalLinksToCheck: 20,
};
