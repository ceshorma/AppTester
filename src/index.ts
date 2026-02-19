#!/usr/bin/env node

import { Command } from 'commander';
import path from 'path';
import { buildConfig } from './config';
import { BrowserController } from './browser-controller';
import { EvidenceCollector } from './evidence-collector';
import { runAllChecks } from './checks';
import { ReportGenerator } from './report-generator';
import { UsabilityReport, ReportSummary, Severity, Finding } from './types';

function calculateScore(findings: Finding[]): number {
  const failures = findings.filter((f) => f.severity === Severity.Fail).length;
  const warnings = findings.filter((f) => f.severity === Severity.Warning).length;
  return Math.max(0, Math.min(100, 100 - failures * 10 - warnings * 3));
}

const program = new Command();
program
  .name('app-tester')
  .description('Web usability testing agent — tests pages like a real user')
  .version('1.0.0')
  .argument('<url>', 'URL of the web page to test')
  .option('-o, --output <dir>', 'Output directory for report and screenshots', 'output')
  .option('--no-headless', 'Run browser in headed mode (visible)')
  .option('-b, --browser <type>', 'Browser engine: chromium, firefox, webkit', 'chromium')
  .option('-t, --timeout <ms>', 'Page load timeout in milliseconds', '30000')
  .action(async (url: string, opts: { output: string; headless: boolean; browser: string; timeout: string }) => {
    console.log('\n=== AppTester - Web Usability Testing Agent ===\n');
    console.log(`Target: ${url}\n`);

    // Validate URL
    try {
      new URL(url);
    } catch {
      console.error('Error: Invalid URL. Please provide a full URL (e.g., https://example.com)');
      process.exit(1);
    }

    const config = buildConfig({
      url,
      outputDir: path.resolve(opts.output),
      headless: opts.headless,
      browser: opts.browser as 'chromium' | 'firefox' | 'webkit',
      timeout: parseInt(opts.timeout, 10),
    });

    const browser = new BrowserController();
    const evidence = new EvidenceCollector(config.screenshotDir);
    const startTime = Date.now();

    try {
      // Step 1: Launch browser
      console.log('Launching browser...');
      await browser.launch(config);

      // Step 2: Navigate to URL
      console.log(`Navigating to ${url}...`);
      await browser.navigateTo(config.url, config.timeout);
      console.log('Page loaded.\n');

      // Step 3: Run all usability checks
      console.log('Running usability checks:\n');
      const findings = await runAllChecks(browser, evidence, config);

      // Step 4: Calculate summary
      const duration = Date.now() - startTime;
      const summary: ReportSummary = {
        totalChecks: findings.length,
        passed: findings.filter((f) => f.severity === Severity.Pass).length,
        warnings: findings.filter((f) => f.severity === Severity.Warning).length,
        failures: findings.filter((f) => f.severity === Severity.Fail).length,
        score: calculateScore(findings),
      };

      // Step 5: Generate report
      const report: UsabilityReport = {
        url,
        testedAt: new Date(),
        duration,
        findings,
        evidence: evidence.getAll(),
        summary,
      };

      const generator = new ReportGenerator();
      const evidenceWithBase64 = evidence.loadAllAsBase64();
      const html = generator.generate(report, evidenceWithBase64);
      const reportPath = path.join(config.outputDir, 'report.html');
      generator.saveToFile(html, reportPath);

      // Step 6: Print summary
      console.log('\n' + '='.repeat(50));
      console.log('  RESULTS');
      console.log('='.repeat(50));
      console.log(`  Score:    ${summary.score}/100`);
      console.log(`  Passed:   ${summary.passed}`);
      console.log(`  Warnings: ${summary.warnings}`);
      console.log(`  Failures: ${summary.failures}`);
      console.log(`  Total:    ${summary.totalChecks} checks`);
      console.log('='.repeat(50));
      console.log(`\n  Report saved to: ${reportPath}`);
      console.log(`  Screenshots in:  ${config.screenshotDir}\n`);
    } catch (err) {
      console.error('\nFatal error:', (err as Error).message);
      process.exit(1);
    } finally {
      await browser.close();
    }
  });

program.parse();
