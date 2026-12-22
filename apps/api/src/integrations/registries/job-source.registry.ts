import type { IJobSource } from '../interfaces/index.js';

export class JobSourceRegistry {
  private readonly sources = new Map<string, IJobSource>();

  register(source: IJobSource): void {
    this.sources.set(source.sourceName, source);
  }

  get(sourceName: string): IJobSource | undefined {
    return this.sources.get(sourceName);
  }

  listAll(): readonly IJobSource[] {
    return Array.from(this.sources.values());
  }
}
