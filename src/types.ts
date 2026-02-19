export enum Severity {
  Pass = 'pass',
  Warning = 'warning',
  Fail = 'fail',
  Info = 'info',
}

export enum CheckCategory {
  Performance = 'Performance',
  Responsive = 'Responsive Design',
  Navigation = 'Navigation',
  Interactive = 'Interactive Elements',
  Accessibility = 'Accessibility',
  ConsoleErrors = 'Console Errors',
  Visual = 'Visual Consistency',
}

export interface Finding {
  category: CheckCategory;
  title: string;
  description: string;
  severity: Severity;
  screenshotId?: string;
  details?: string;
  recommendation?: string;
}

export interface Evidence {
  id: string;
  filename: string;
  path: string;
  base64?: string;
  label: string;
  timestamp: Date;
}

export interface UsabilityReport {
  url: string;
  testedAt: Date;
  duration: number;
  findings: Finding[];
  evidence: Evidence[];
  summary: ReportSummary;
}

export interface ReportSummary {
  totalChecks: number;
  passed: number;
  warnings: number;
  failures: number;
  score: number;
}

export interface TestConfig {
  url: string;
  outputDir: string;
  screenshotDir: string;
  viewports: Viewport[];
  timeout: number;
  headless: boolean;
  browser: 'chromium' | 'firefox' | 'webkit';
}

export interface Viewport {
  name: string;
  width: number;
  height: number;
}
