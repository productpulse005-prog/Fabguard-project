import fs from 'fs';
import os from 'os';
import path from 'path';
import type { DatabaseState } from '../shared/types.ts';
import { createInitialSeedState } from './seedData.ts';

/**
 * Modular DataAdapter abstraction.
 * Designed so the local development JSON store can be swapped cleanly
 * for a Supabase/PostgreSQL adapter when database credentials are configured.
 */
export interface DataAdapter {
  readonly mode: 'local-development' | 'supabase-postgres';
  readState(): DatabaseState;
  writeState(nextState: DatabaseState): void;
  updateState<T>(mutator: (draft: DatabaseState) => T): T;
}

class LocalJsonDataAdapter implements DataAdapter {
  public readonly mode = 'local-development' as const;
  private readonly filePath: string;
  private cache: DatabaseState | null = null;

  constructor(dataDir = path.resolve(process.cwd(), '.data')) {
    let resolvedDir = dataDir;
    try {
      if (!fs.existsSync(resolvedDir)) {
        fs.mkdirSync(resolvedDir, { recursive: true });
      }
      fs.accessSync(resolvedDir, fs.constants.W_OK);
    } catch {
      resolvedDir = path.join(os.tmpdir(), 'fabguard-data');
      if (!fs.existsSync(resolvedDir)) {
        fs.mkdirSync(resolvedDir, { recursive: true });
      }
    }
    this.filePath = path.join(resolvedDir, 'fabguard-dev-db.json');
    this.ensureInitialized();
  }

  private ensureInitialized(): void {
    if (!fs.existsSync(this.filePath)) {
      const initial = createInitialSeedState();
      this.writeState(initial);
    }
  }

  public readState(): DatabaseState {
    if (this.cache) {
      return structuredClone(this.cache);
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      this.cache = parsed;
      return structuredClone(parsed);
    } catch {
      const initial = createInitialSeedState();
      this.writeState(initial);
      return structuredClone(initial);
    }
  }

  public writeState(nextState: DatabaseState): void {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
    this.cache = structuredClone(nextState);
  }

  public updateState<T>(mutator: (draft: DatabaseState) => T): T {
    const draft = this.readState();
    const result = mutator(draft);
    this.writeState(draft);
    return result;
  }
}

export function createDataAdapter(): DataAdapter {
  // Future extension hook:
  // If process.env.SUPABASE_URL and process.env.SUPABASE_SERVICE_ROLE_KEY are configured
  // with a Supabase client adapter, return SupabaseDataAdapter here.
  return new LocalJsonDataAdapter();
}
