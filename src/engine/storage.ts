export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface Envelope<T> {
  version: number;
  data: T;
}

/**
 * Reusable schema-versioned local storage helper with safe fallback
 * for private browsing, quota errors, or non-DOM test environments.
 */
export class SafeStorage<T extends Record<string, unknown>> {
  private key: string;
  private version: number;
  private defaults: T;
  private backend: StorageLike | null;

  constructor(key: string, version: number, defaults: T, backend?: StorageLike | null) {
    this.key = key;
    this.version = version;
    this.defaults = defaults;
    if (backend !== undefined) {
      this.backend = backend;
    } else if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
      this.backend = window.localStorage;
    } else {
      this.backend = null;
    }
  }

  load(): T {
    if (!this.backend) {
      return structuredClone(this.defaults);
    }
    try {
      const raw = this.backend.getItem(this.key);
      if (!raw) return structuredClone(this.defaults);
      const parsed = JSON.parse(raw) as Partial<Envelope<T>>;
      if (!parsed || typeof parsed !== 'object' || parsed.version !== this.version || !parsed.data) {
        return structuredClone(this.defaults);
      }
      return { ...structuredClone(this.defaults), ...parsed.data };
    } catch {
      return structuredClone(this.defaults);
    }
  }

  save(data: T): boolean {
    if (!this.backend) return false;
    try {
      const envelope: Envelope<T> = { version: this.version, data };
      this.backend.setItem(this.key, JSON.stringify(envelope));
      return true;
    } catch {
      return false;
    }
  }

  reset(): T {
    if (this.backend) {
      try {
        this.backend.removeItem(this.key);
      } catch {
        // ignore
      }
    }
    return structuredClone(this.defaults);
  }
}
