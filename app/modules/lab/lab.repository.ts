import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import type { ExperimentSpec, SubjectType } from '../../contracts/lab.types';
import { SEED_EXPERIMENTS } from './lab.seeds';

@Injectable()
export class LabRepository {
  private readonly dir = path.resolve(process.cwd(), 'data', 'experiments');
  private readonly store = new Map<string, ExperimentSpec>();

  constructor() {
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
    this.bootstrap();
  }

  private filePath(id: string): string {
    const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, '');
    return path.join(this.dir, `${safeId}.json`);
  }

  private bootstrap(): void {
    // Load existing persisted files
    try {
      const files = fs.readdirSync(this.dir).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        try {
          const raw = fs.readFileSync(path.join(this.dir, file), 'utf8');
          const parsed = JSON.parse(raw) as ExperimentSpec;
          if (parsed?.id && parsed?.template) {
            this.store.set(parsed.id, parsed);
          }
        } catch {
          // Skip corrupted entry
        }
      }
    } catch {
      // Ignore read errors
    }

    // Ensure flagship seeds exist
    for (const seed of SEED_EXPERIMENTS) {
      if (!this.store.has(seed.id)) {
        this.save(JSON.parse(JSON.stringify(seed)) as ExperimentSpec);
      }
    }
  }

  save(spec: ExperimentSpec): ExperimentSpec {
    this.store.set(spec.id, spec);
    try {
      fs.writeFileSync(this.filePath(spec.id), JSON.stringify(spec, null, 2), 'utf8');
    } catch {
      // Keep in-memory copy
    }
    return spec;
  }

  findById(id: string): ExperimentSpec | undefined {
    const found = this.store.get(id);
    if (found) return found;
    const fp = this.filePath(id);
    if (!fs.existsSync(fp)) return undefined;
    try {
      const parsed = JSON.parse(fs.readFileSync(fp, 'utf8')) as ExperimentSpec;
      this.store.set(parsed.id, parsed);
      return parsed;
    } catch {
      return undefined;
    }
  }

  list(filter?: { subject?: string; keyword?: string; featured?: boolean }): ExperimentSpec[] {
    let items = Array.from(this.store.values());
    if (filter?.subject && filter.subject !== 'all') {
      items = items.filter((item) => item.subject === (filter.subject as SubjectType));
    }
    if (filter?.keyword) {
      const kw = filter.keyword.trim().toLowerCase();
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(kw) ||
          item.subtitle.toLowerCase().includes(kw) ||
          item.prompt.toLowerCase().includes(kw),
      );
    }
    if (typeof filter?.featured === 'boolean') {
      items = items.filter((item) => Boolean(item.meta?.featured) === filter.featured);
    }
    return items.sort((a, b) => {
      const fa = a.meta?.featured ? 1 : 0;
      const fb = b.meta?.featured ? 1 : 0;
      if (fa !== fb) return fb - fa;
      return (b.meta?.createdAt || '').localeCompare(a.meta?.createdAt || '');
    });
  }

  incrementLike(id: string): ExperimentSpec | undefined {
    const item = this.findById(id);
    if (!item) return undefined;
    item.meta.likes = (item.meta.likes || 0) + 1;
    return this.save(item);
  }

  incrementPlay(id: string): ExperimentSpec | undefined {
    const item = this.findById(id);
    if (!item) return undefined;
    item.meta.plays = (item.meta.plays || 0) + 1;
    return this.save(item);
  }

  remove(id: string): boolean {
    const existed = this.store.delete(id);
    const fp = this.filePath(id);
    if (fs.existsSync(fp)) {
      try {
        fs.unlinkSync(fp);
      } catch {
        // Ignore
      }
    }
    return existed;
  }
}
