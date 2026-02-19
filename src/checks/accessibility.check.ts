import AxeBuilder from '@axe-core/playwright';
import { CheckCategory, Severity } from '../types';
import { BrowserController } from '../browser-controller';
import { EvidenceCollector } from '../evidence-collector';
import { TestConfig } from '../types';
import { BaseCheck, CheckResult } from './base-check';

export class AccessibilityCheck extends BaseCheck {
  constructor(browser: BrowserController, evidence: EvidenceCollector, config: TestConfig) {
    super(CheckCategory.Accessibility, browser, evidence, config);
  }

  async run(): Promise<CheckResult> {
    const findings = [];
    const page = this.browser.page;

    // Part 1: axe-core automated scan
    try {
      const axeResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      for (const violation of axeResults.violations) {
        const severity = this.mapAxeImpact(violation.impact);
        findings.push(this.finding(
          violation.id,
          violation.description,
          severity,
          {
            details: `Affected elements: ${violation.nodes.length}. Help: ${violation.helpUrl}`,
            recommendation: violation.help,
          },
        ));
      }

      if (axeResults.violations.length === 0) {
        findings.push(this.finding(
          'axe-core Scan Passed',
          'No WCAG 2.1 AA violations detected by automated scan',
          Severity.Pass,
        ));
      } else {
        findings.push(this.finding(
          'axe-core Violations Found',
          `Automated scan detected ${axeResults.violations.length} accessibility violation(s)`,
          Severity.Info,
        ));
      }
    } catch {
      findings.push(this.finding(
        'axe-core Scan Skipped',
        'Could not run axe-core accessibility scan',
        Severity.Warning,
      ));
    }

    // Part 2: Manual checks

    // Check <html lang>
    const htmlLang = await page.evaluate(() => document.documentElement.lang);
    if (!htmlLang) {
      findings.push(this.finding(
        'Missing Language Attribute',
        'The <html> element has no lang attribute',
        Severity.Fail,
        { recommendation: 'Add lang="en" (or the appropriate language code) to the <html> element.' },
      ));
    } else {
      findings.push(this.finding(
        'Language Attribute Present',
        `The <html> element has lang="${htmlLang}"`,
        Severity.Pass,
      ));
    }

    // Check <title>
    const title = await page.title();
    if (!title) {
      findings.push(this.finding(
        'Missing Page Title',
        'The page has no <title> element or it is empty',
        Severity.Fail,
        { recommendation: 'Add a descriptive <title> element to the <head>.' },
      ));
    } else {
      findings.push(this.finding(
        'Page Title Present',
        `Page title: "${title}"`,
        Severity.Pass,
      ));
    }

    // Check heading hierarchy
    const headings = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).map((h) => ({
        level: parseInt(h.tagName[1]),
        text: (h.textContent || '').trim().substring(0, 80),
      }));
    });

    const h1Count = headings.filter((h) => h.level === 1).length;
    if (h1Count === 0) {
      findings.push(this.finding(
        'No H1 Heading',
        'Page has no <h1> element',
        Severity.Warning,
        { recommendation: 'Add a single <h1> heading that describes the page content.' },
      ));
    } else if (h1Count > 1) {
      findings.push(this.finding(
        'Multiple H1 Headings',
        `Found ${h1Count} <h1> elements. Best practice is to have exactly one.`,
        Severity.Warning,
        { recommendation: 'Use a single <h1> for the main page heading. Use <h2>-<h6> for subsections.' },
      ));
    } else {
      findings.push(this.finding(
        'H1 Heading Present',
        `Page has a single <h1>: "${headings.find((h) => h.level === 1)?.text}"`,
        Severity.Pass,
      ));
    }

    // Check for skipped heading levels
    for (let i = 1; i < headings.length; i++) {
      if (headings[i].level - headings[i - 1].level > 1) {
        findings.push(this.finding(
          'Skipped Heading Level',
          `Heading jumps from <h${headings[i - 1].level}> to <h${headings[i].level}>`,
          Severity.Warning,
          { recommendation: 'Maintain sequential heading hierarchy without skipping levels.' },
        ));
        break;
      }
    }

    // Check images for alt text
    const images = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('img')).map((img) => ({
        src: img.src.substring(0, 100),
        hasAlt: img.hasAttribute('alt'),
        role: img.getAttribute('role'),
      }));
    });

    const missingAlt = images.filter((img) => !img.hasAlt && img.role !== 'presentation');
    if (missingAlt.length > 0) {
      findings.push(this.finding(
        'Images Missing Alt Text',
        `${missingAlt.length} image(s) have no alt attribute`,
        Severity.Fail,
        {
          details: missingAlt.map((i) => i.src).join('\n'),
          recommendation: 'Add descriptive alt text to all images, or role="presentation" for decorative images.',
        },
      ));
    } else if (images.length > 0) {
      findings.push(this.finding(
        'All Images Have Alt Text',
        `${images.length} image(s) all have alt attributes`,
        Severity.Pass,
      ));
    }

    await this.capture('accessibility-state', 'Page state during accessibility scan');
    return { findings };
  }

  private mapAxeImpact(impact: string | null | undefined): Severity {
    switch (impact) {
      case 'critical':
      case 'serious':
        return Severity.Fail;
      case 'moderate':
        return Severity.Warning;
      case 'minor':
        return Severity.Info;
      default:
        return Severity.Warning;
    }
  }
}
