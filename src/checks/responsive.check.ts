import { CheckCategory, Severity } from '../types';
import { BrowserController } from '../browser-controller';
import { EvidenceCollector } from '../evidence-collector';
import { TestConfig } from '../types';
import { BaseCheck, CheckResult } from './base-check';

export class ResponsiveCheck extends BaseCheck {
  constructor(browser: BrowserController, evidence: EvidenceCollector, config: TestConfig) {
    super(CheckCategory.Responsive, browser, evidence, config);
  }

  async run(): Promise<CheckResult> {
    const findings = [];
    const page = this.browser.page;

    for (const vp of this.config.viewports) {
      await this.browser.setViewport(vp.width, vp.height);
      await page.waitForTimeout(500);

      const shot = await this.capture(
        `viewport-${vp.name}-${vp.width}x${vp.height}`,
        `Page at ${vp.name} (${vp.width}x${vp.height})`,
      );

      const hasHorizontalOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });

      if (hasHorizontalOverflow) {
        findings.push(this.finding(
          `Horizontal Overflow at ${vp.name}`,
          `Content overflows horizontally at ${vp.width}px viewport width`,
          Severity.Fail,
          {
            screenshotId: shot.id,
            recommendation: 'Check for elements with fixed widths exceeding the viewport. Use max-width: 100% and overflow-x: hidden where appropriate.',
          },
        ));
      } else {
        findings.push(this.finding(
          `No Overflow at ${vp.name}`,
          `Page fits correctly within ${vp.width}px viewport`,
          Severity.Pass,
          { screenshotId: shot.id },
        ));
      }

      if (vp.name === 'mobile') {
        const hasViewportMeta = await page.evaluate(() => {
          return !!document.querySelector('meta[name="viewport"]');
        });
        if (!hasViewportMeta) {
          findings.push(this.finding(
            'Missing Viewport Meta Tag',
            'No <meta name="viewport"> found — mobile rendering will not be optimized',
            Severity.Fail,
            { recommendation: 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> to the <head>.' },
          ));
        } else {
          findings.push(this.finding(
            'Viewport Meta Tag Present',
            'Page has a proper viewport meta tag for mobile rendering',
            Severity.Pass,
          ));
        }
      }
    }

    // Reset to desktop viewport
    const desktop = this.config.viewports.find((v) => v.name === 'desktop') || this.config.viewports[this.config.viewports.length - 1];
    await this.browser.setViewport(desktop.width, desktop.height);

    return { findings };
  }
}
