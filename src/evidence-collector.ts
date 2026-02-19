import { Evidence } from './types';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export class EvidenceCollector {
  private evidence: Evidence[] = [];
  private screenshotDir: string;

  constructor(screenshotDir: string) {
    this.screenshotDir = screenshotDir;
    fs.mkdirSync(screenshotDir, { recursive: true });
  }

  generatePath(category: string, descriptor: string): string {
    const slug = `${category}-${descriptor}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    return path.join(this.screenshotDir, `${slug}.png`);
  }

  register(filepath: string, label: string): Evidence {
    const id = crypto.randomUUID();
    const entry: Evidence = {
      id,
      filename: path.basename(filepath),
      path: filepath,
      label,
      timestamp: new Date(),
    };
    this.evidence.push(entry);
    return entry;
  }

  loadAllAsBase64(): Evidence[] {
    return this.evidence.map((e) => ({
      ...e,
      base64: fs.existsSync(e.path)
        ? fs.readFileSync(e.path).toString('base64')
        : undefined,
    }));
  }

  getAll(): Evidence[] {
    return [...this.evidence];
  }
}
