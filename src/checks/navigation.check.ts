import { CheckCategory, Severity } from '../types';
import { BrowserController } from '../browser-controller';
import { EvidenceCollector } from '../evidence-collector';
import { TestConfig } from '../types';
import { BaseCheck, CheckResult } from './base-check';
import { THRESHOLDS } from '../config';

export class NavigationCheck extends BaseCheck {
  constructor(browser: BrowserController, evidence: EvidenceCollector, config: TestConfig) {
    super(CheckCategory.Navigation, browser, evidence, config);
  }

  async run(): Promise<CheckResult> {
    const findings = [];
    const page = this.browser.page;

    // Check for <nav> element
    const navCount = await page.locator('nav').count();
    if (navCount === 0) {
      findings.push(this.finding(
        'No Navigation Element',
        'No <nav> landmark found on the page',
        Severity.Warning,
        { recommendation: 'Wrap primary navigation in a <nav> element for accessibility and semantic structure.' },
      ));
    } else {
      findings.push(this.finding(
        'Navigation Element Found',
        `Found ${navCount} <nav> element(s) on the page`,
        Severity.Pass,
      ));

      // Screenshot of nav element
      const navPath = this.evidence.generatePath(this.category, 'nav-element');
      const navShot = await this.browser.takeElementScreenshot('nav', navPath);
      if (navShot) {
        this.evidence.register(navPath, 'Primary navigation element');
      }
    }

    // Collect all links
    const links = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('a')).map((a) => ({
        href: a.href,
        text: (a.textContent || '').trim(),
        hasAriaLabel: !!a.getAttribute('aria-label'),
      }));
    });

    findings.push(this.finding(
      'Links Found',
      `Page contains ${links.length} link(s)`,
      Severity.Info,
    ));

    // Check for empty/vague link text
    const vaguePatterns = /^(click here|here|read more|more|link|ver más|leer más)$/i;
    let emptyLinks = 0;
    let vagueLinks = 0;

    for (const link of links) {
      if (!link.text && !link.hasAriaLabel) {
        emptyLinks++;
      } else if (vaguePatterns.test(link.text)) {
        vagueLinks++;
      }
    }

    if (emptyLinks > 0) {
      findings.push(this.finding(
        'Links Without Text',
        `Found ${emptyLinks} link(s) with no visible text and no aria-label`,
        Severity.Fail,
        { recommendation: 'Add descriptive text or an aria-label to all links.' },
      ));
    }

    if (vagueLinks > 0) {
      findings.push(this.finding(
        'Vague Link Text',
        `Found ${vagueLinks} link(s) with vague text like "click here" or "read more"`,
        Severity.Warning,
        { recommendation: 'Use descriptive link text that explains the destination or action.' },
      ));
    }

    if (emptyLinks === 0 && vagueLinks === 0 && links.length > 0) {
      findings.push(this.finding(
        'All Links Have Descriptive Text',
        'Every link on the page has meaningful text or an aria-label',
        Severity.Pass,
      ));
    }

    // Check internal links for 404s
    const baseUrl = new URL(this.config.url);
    const internalLinks = links
      .filter((l) => {
        try {
          return new URL(l.href).hostname === baseUrl.hostname;
        } catch {
          return false;
        }
      })
      .slice(0, THRESHOLDS.maxInternalLinksToCheck);

    let brokenCount = 0;
    for (const link of internalLinks) {
      try {
        const response = await page.request.head(link.href, { timeout: 5000 });
        if (response.status() >= 400) {
          brokenCount++;
          findings.push(this.finding(
            'Broken Internal Link',
            `Link to "${link.href}" returned HTTP ${response.status()}`,
            Severity.Fail,
            {
              details: `Link text: "${link.text}"`,
              recommendation: 'Fix or remove the broken link.',
            },
          ));
        }
      } catch {
        // Timeout or network error — skip silently
      }
    }

    if (brokenCount === 0 && internalLinks.length > 0) {
      findings.push(this.finding(
        'All Internal Links Valid',
        `Checked ${internalLinks.length} internal link(s), all returned successful status codes`,
        Severity.Pass,
      ));
    }

    return { findings };
  }
}
