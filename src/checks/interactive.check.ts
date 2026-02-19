import { CheckCategory, Severity } from '../types';
import { BrowserController } from '../browser-controller';
import { EvidenceCollector } from '../evidence-collector';
import { TestConfig } from '../types';
import { BaseCheck, CheckResult } from './base-check';
import { THRESHOLDS } from '../config';

export class InteractiveCheck extends BaseCheck {
  constructor(browser: BrowserController, evidence: EvidenceCollector, config: TestConfig) {
    super(CheckCategory.Interactive, browser, evidence, config);
  }

  async run(): Promise<CheckResult> {
    const findings = [];
    const page = this.browser.page;

    // Check buttons
    const buttons = await page.evaluate(() => {
      return Array.from(
        document.querySelectorAll('button, [role="button"], input[type="submit"], input[type="button"]'),
      ).map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          text: (el.textContent || '').trim(),
          ariaLabel: el.getAttribute('aria-label') || '',
          width: rect.width,
          height: rect.height,
          tagName: el.tagName.toLowerCase(),
          disabled: (el as HTMLButtonElement).disabled || false,
        };
      });
    });

    let unlabeledButtons = 0;
    let smallButtons = 0;

    for (const btn of buttons) {
      if (!btn.text && !btn.ariaLabel) {
        unlabeledButtons++;
      }
      if (btn.width > 0 && btn.height > 0 && (btn.width < THRESHOLDS.minTapTarget || btn.height < THRESHOLDS.minTapTarget)) {
        smallButtons++;
      }
    }

    if (unlabeledButtons > 0) {
      findings.push(this.finding(
        'Buttons Without Labels',
        `Found ${unlabeledButtons} button(s) with no text content and no aria-label`,
        Severity.Fail,
        { recommendation: 'Add text content or aria-label to all interactive buttons.' },
      ));
    } else if (buttons.length > 0) {
      findings.push(this.finding(
        'All Buttons Labeled',
        `${buttons.length} button(s) all have accessible labels`,
        Severity.Pass,
      ));
    }

    if (smallButtons > 0) {
      findings.push(this.finding(
        'Small Tap Targets',
        `Found ${smallButtons} button(s) smaller than ${THRESHOLDS.minTapTarget}x${THRESHOLDS.minTapTarget}px`,
        Severity.Warning,
        { recommendation: `Increase button size to at least ${THRESHOLDS.minTapTarget}x${THRESHOLDS.minTapTarget} CSS pixels for touch accessibility (WCAG 2.5.5).` },
      ));
    }

    // Check form inputs for labels
    const inputs = await page.evaluate(() => {
      return Array.from(
        document.querySelectorAll('input:not([type="hidden"]), textarea, select'),
      ).map((el) => {
        const input = el as HTMLInputElement;
        const id = input.id;
        const hasLabel = id ? !!document.querySelector(`label[for="${id}"]`) : false;
        const wrappedInLabel = !!el.closest('label');
        const ariaLabel = el.getAttribute('aria-label') || '';
        const ariaLabelledBy = el.getAttribute('aria-labelledby') || '';
        const placeholder = input.placeholder || '';
        return {
          type: input.type || el.tagName.toLowerCase(),
          name: input.name,
          hasLabel,
          wrappedInLabel,
          ariaLabel,
          ariaLabelledBy,
          placeholder,
        };
      });
    });

    let unlabeledInputs = 0;
    for (const input of inputs) {
      const hasAccessibleName = input.hasLabel || input.wrappedInLabel || input.ariaLabel || input.ariaLabelledBy;
      if (!hasAccessibleName) {
        unlabeledInputs++;
      }
    }

    if (unlabeledInputs > 0) {
      findings.push(this.finding(
        'Inputs Without Labels',
        `Found ${unlabeledInputs} form input(s) with no associated label`,
        Severity.Fail,
        { recommendation: 'Associate a <label> element via for/id or wrap the input in a <label>, or add aria-label.' },
      ));
    } else if (inputs.length > 0) {
      findings.push(this.finding(
        'All Inputs Labeled',
        `${inputs.length} form input(s) all have associated labels`,
        Severity.Pass,
      ));
    }

    // Summary of interactive elements
    findings.push(this.finding(
      'Interactive Elements Summary',
      `Found ${buttons.length} button(s) and ${inputs.length} form input(s) on the page`,
      Severity.Info,
    ));

    // Screenshot of forms if any exist
    const formCount = await page.locator('form').count();
    if (formCount > 0) {
      await this.capture('form-elements', 'Form elements on page');
    }

    return { findings };
  }
}
