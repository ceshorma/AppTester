import { CheckCategory, Severity } from '../types';
import { BrowserController } from '../browser-controller';
import { EvidenceCollector } from '../evidence-collector';
import { TestConfig } from '../types';
import { BaseCheck, CheckResult } from './base-check';
import { THRESHOLDS } from '../config';

export class ConsoleErrorsCheck extends BaseCheck {
  constructor(browser: BrowserController, evidence: EvidenceCollector, config: TestConfig) {
    super(CheckCategory.ConsoleErrors, browser, evidence, config);
  }

  async run(): Promise<CheckResult> {
    const findings = [];
    const messages = this.browser.getConsoleMessages();

    const errors = messages.filter((m) => m.type() === 'error');
    const warnings = messages.filter((m) => m.type() === 'warning');

    if (errors.length > 0) {
      const uniqueErrors = [...new Set(errors.map((e) => e.text()))];
      findings.push(this.finding(
        'Console Errors Detected',
        `${errors.length} console error(s) found (${uniqueErrors.length} unique)`,
        Severity.Fail,
        {
          details: uniqueErrors.slice(0, 10).join('\n'),
          recommendation: 'Investigate and fix JavaScript errors visible in the browser console.',
        },
      ));
    } else {
      findings.push(this.finding(
        'No Console Errors',
        'No JavaScript errors detected in the console',
        Severity.Pass,
      ));
    }

    if (warnings.length > THRESHOLDS.maxConsoleWarnings) {
      const uniqueWarnings = [...new Set(warnings.map((w) => w.text()))];
      findings.push(this.finding(
        'Excessive Console Warnings',
        `${warnings.length} console warning(s) detected (threshold: ${THRESHOLDS.maxConsoleWarnings})`,
        Severity.Warning,
        { details: uniqueWarnings.slice(0, 5).join('\n') },
      ));
    } else {
      findings.push(this.finding(
        'Console Warnings OK',
        `${warnings.length} console warning(s) detected (within threshold)`,
        Severity.Pass,
      ));
    }

    return { findings };
  }
}
