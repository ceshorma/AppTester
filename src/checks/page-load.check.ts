import { CheckCategory, Severity } from '../types';
import { BrowserController } from '../browser-controller';
import { EvidenceCollector } from '../evidence-collector';
import { TestConfig } from '../types';
import { BaseCheck, CheckResult } from './base-check';
import { THRESHOLDS } from '../config';

export class PageLoadCheck extends BaseCheck {
  constructor(browser: BrowserController, evidence: EvidenceCollector, config: TestConfig) {
    super(CheckCategory.Performance, browser, evidence, config);
  }

  async run(): Promise<CheckResult> {
    const findings = [];
    const page = this.browser.page;

    const shot = await this.capture('initial-load', 'Page after initial load');

    const navTiming = await page.evaluate(() => {
      const entries = performance.getEntriesByType('navigation');
      if (entries.length === 0) return null;
      const entry = entries[0] as PerformanceNavigationTiming;
      return {
        loadTime: entry.loadEventEnd - entry.startTime,
        domInteractive: entry.domInteractive - entry.startTime,
        domContentLoaded: entry.domContentLoadedEventEnd - entry.startTime,
        ttfb: entry.responseStart - entry.startTime,
        resourceCount: performance.getEntriesByType('resource').length,
      };
    });

    if (navTiming) {
      if (navTiming.loadTime > THRESHOLDS.pageLoadFail) {
        findings.push(this.finding(
          'Slow Page Load',
          `Page took ${navTiming.loadTime.toFixed(0)}ms to load (threshold: ${THRESHOLDS.pageLoadFail}ms)`,
          Severity.Fail,
          {
            screenshotId: shot.id,
            details: `TTFB: ${navTiming.ttfb.toFixed(0)}ms | DOM Interactive: ${navTiming.domInteractive.toFixed(0)}ms | Resources: ${navTiming.resourceCount}`,
            recommendation: 'Optimize images, reduce JavaScript bundles, enable caching.',
          },
        ));
      } else if (navTiming.loadTime > THRESHOLDS.pageLoadWarn) {
        findings.push(this.finding(
          'Moderate Page Load Time',
          `Page took ${navTiming.loadTime.toFixed(0)}ms to load (threshold: ${THRESHOLDS.pageLoadWarn}ms)`,
          Severity.Warning,
          {
            screenshotId: shot.id,
            details: `TTFB: ${navTiming.ttfb.toFixed(0)}ms | DOM Interactive: ${navTiming.domInteractive.toFixed(0)}ms | Resources: ${navTiming.resourceCount}`,
            recommendation: 'Consider optimizing render-blocking resources.',
          },
        ));
      } else {
        findings.push(this.finding(
          'Good Page Load Time',
          `Page loaded in ${navTiming.loadTime.toFixed(0)}ms`,
          Severity.Pass,
          {
            screenshotId: shot.id,
            details: `TTFB: ${navTiming.ttfb.toFixed(0)}ms | DOM Interactive: ${navTiming.domInteractive.toFixed(0)}ms | Resources: ${navTiming.resourceCount}`,
          },
        ));
      }
    }

    const paintEntries = await page.evaluate(() => {
      return performance.getEntriesByType('paint').map((e) => ({
        name: e.name,
        startTime: e.startTime,
      }));
    });

    const fcp = paintEntries.find((e) => e.name === 'first-contentful-paint');
    if (fcp) {
      if (fcp.startTime > THRESHOLDS.fcpFail) {
        findings.push(this.finding(
          'Slow First Contentful Paint',
          `FCP at ${fcp.startTime.toFixed(0)}ms (threshold: ${THRESHOLDS.fcpFail}ms)`,
          Severity.Fail,
          { recommendation: 'Reduce render-blocking resources and optimize critical rendering path.' },
        ));
      } else if (fcp.startTime > THRESHOLDS.fcpWarn) {
        findings.push(this.finding(
          'Moderate First Contentful Paint',
          `FCP at ${fcp.startTime.toFixed(0)}ms (threshold: ${THRESHOLDS.fcpWarn}ms)`,
          Severity.Warning,
        ));
      } else {
        findings.push(this.finding(
          'Good First Contentful Paint',
          `FCP at ${fcp.startTime.toFixed(0)}ms`,
          Severity.Pass,
        ));
      }
    }

    return { findings };
  }
}
