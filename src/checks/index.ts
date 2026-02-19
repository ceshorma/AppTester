import { Finding, Severity } from '../types';
import { BrowserController } from '../browser-controller';
import { EvidenceCollector } from '../evidence-collector';
import { TestConfig } from '../types';
import { PageLoadCheck } from './page-load.check';
import { ResponsiveCheck } from './responsive.check';
import { NavigationCheck } from './navigation.check';
import { InteractiveCheck } from './interactive.check';
import { AccessibilityCheck } from './accessibility.check';
import { ConsoleErrorsCheck } from './console-errors.check';
import { VisualCheck } from './visual.check';
import { BaseCheck } from './base-check';

export async function runAllChecks(
  browser: BrowserController,
  evidence: EvidenceCollector,
  config: TestConfig,
): Promise<Finding[]> {
  const checks: BaseCheck[] = [
    new PageLoadCheck(browser, evidence, config),
    new ResponsiveCheck(browser, evidence, config),
    new NavigationCheck(browser, evidence, config),
    new InteractiveCheck(browser, evidence, config),
    new AccessibilityCheck(browser, evidence, config),
    new ConsoleErrorsCheck(browser, evidence, config),
    new VisualCheck(browser, evidence, config),
  ];

  const allFindings: Finding[] = [];

  for (const check of checks) {
    const name = check.constructor.name;
    console.log(`  Running: ${name}...`);
    try {
      const result = await check.run();
      allFindings.push(...result.findings);
      console.log(`  Done: ${name} (${result.findings.length} findings)`);
    } catch (err) {
      console.log(`  Error in ${name}: ${(err as Error).message}`);
      allFindings.push({
        category: (check as any).category,
        title: `Check Failed: ${name}`,
        description: `An error occurred while running this check: ${(err as Error).message}`,
        severity: Severity.Warning,
      });
    }
  }

  return allFindings;
}
