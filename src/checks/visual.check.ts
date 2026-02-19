import { CheckCategory, Severity } from '../types';
import { BrowserController } from '../browser-controller';
import { EvidenceCollector } from '../evidence-collector';
import { TestConfig } from '../types';
import { BaseCheck, CheckResult } from './base-check';
import { THRESHOLDS } from '../config';

export class VisualCheck extends BaseCheck {
  constructor(browser: BrowserController, evidence: EvidenceCollector, config: TestConfig) {
    super(CheckCategory.Visual, browser, evidence, config);
  }

  async run(): Promise<CheckResult> {
    const findings = [];
    const page = this.browser.page;

    // Font family consistency
    const fonts = await page.evaluate(() => {
      const elements = document.querySelectorAll('body *');
      const fontSet = new Set<string>();
      elements.forEach((el) => {
        const computed = getComputedStyle(el);
        const family = computed.fontFamily.split(',')[0].trim().replace(/['"]/g, '');
        if (family) fontSet.add(family);
      });
      return Array.from(fontSet);
    });

    if (fonts.length > THRESHOLDS.maxFontFamilies) {
      findings.push(this.finding(
        'Too Many Font Families',
        `Page uses ${fonts.length} distinct font families`,
        Severity.Warning,
        {
          details: fonts.join(', '),
          recommendation: 'Limit to 2-3 font families for visual consistency and better performance.',
        },
      ));
    } else {
      findings.push(this.finding(
        'Font Consistency',
        `Page uses ${fonts.length} font family/families: ${fonts.join(', ')}`,
        Severity.Pass,
      ));
    }

    // Favicon check
    const hasFavicon = await page.evaluate(() => {
      return !!document.querySelector('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]');
    });

    if (!hasFavicon) {
      findings.push(this.finding(
        'Missing Favicon',
        'No favicon link found in the page head',
        Severity.Warning,
        { recommendation: 'Add a <link rel="icon" href="/favicon.ico"> to the <head> for browser tab identification.' },
      ));
    } else {
      findings.push(this.finding(
        'Favicon Present',
        'Page has a favicon defined',
        Severity.Pass,
      ));
    }

    // Check for broken images
    const brokenImages = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('img')).filter((img) => {
        return img.complete && img.naturalWidth === 0 && img.src;
      }).map((img) => img.src.substring(0, 100));
    });

    if (brokenImages.length > 0) {
      findings.push(this.finding(
        'Broken Images Detected',
        `${brokenImages.length} image(s) failed to load`,
        Severity.Fail,
        {
          details: brokenImages.join('\n'),
          recommendation: 'Fix image paths or provide fallback images.',
        },
      ));
    } else {
      findings.push(this.finding(
        'All Images Loaded',
        'No broken images detected on the page',
        Severity.Pass,
      ));
    }

    // Check for basic text readability (body text size)
    const textData = await page.evaluate(() => {
      const body = document.body;
      const style = getComputedStyle(body);
      const fontSize = parseFloat(style.fontSize);
      return { fontSize };
    });

    if (textData.fontSize < 14) {
      findings.push(this.finding(
        'Small Base Font Size',
        `Body font size is ${textData.fontSize}px (recommended minimum: 14px)`,
        Severity.Warning,
        { recommendation: 'Use a base font size of at least 16px for readability.' },
      ));
    } else {
      findings.push(this.finding(
        'Good Base Font Size',
        `Body font size is ${textData.fontSize}px`,
        Severity.Pass,
      ));
    }

    // Full-page screenshot for visual reference
    await this.capture('full-page-visual', 'Full page visual state', true);

    return { findings };
  }
}
