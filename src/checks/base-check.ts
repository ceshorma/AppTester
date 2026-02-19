import { Finding, Evidence, TestConfig, CheckCategory, Severity } from '../types';
import { BrowserController } from '../browser-controller';
import { EvidenceCollector } from '../evidence-collector';

export interface CheckResult {
  findings: Finding[];
}

export abstract class BaseCheck {
  protected category: CheckCategory;
  protected browser: BrowserController;
  protected evidence: EvidenceCollector;
  protected config: TestConfig;

  constructor(
    category: CheckCategory,
    browser: BrowserController,
    evidence: EvidenceCollector,
    config: TestConfig,
  ) {
    this.category = category;
    this.browser = browser;
    this.evidence = evidence;
    this.config = config;
  }

  abstract run(): Promise<CheckResult>;

  protected finding(
    title: string,
    description: string,
    severity: Severity,
    options?: { screenshotId?: string; details?: string; recommendation?: string },
  ): Finding {
    return {
      category: this.category,
      title,
      description,
      severity,
      ...options,
    };
  }

  protected async capture(descriptor: string, label: string, fullPage = true): Promise<Evidence> {
    const filepath = this.evidence.generatePath(this.category, descriptor);
    await this.browser.takeScreenshot(filepath, fullPage);
    return this.evidence.register(filepath, label);
  }
}
