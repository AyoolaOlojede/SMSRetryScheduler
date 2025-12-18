/**
 * Simple in-memory lock mechanism to prevent concurrent access to message state
 * This ensures no double-sends or race conditions in the scheduler
 */
export class LockManager {
  private locks: Map<string, Promise<void>> = new Map();

  async acquire(key: string): Promise<() => void> {
    // Wait for any existing lock on this key
    while (this.locks.has(key)) {
      await this.locks.get(key);
    }

    // Create a new lock
    let release: () => void;
    const lockPromise = new Promise<void>((resolve) => {
      release = () => {
        this.locks.delete(key);
        resolve();
      };
    });

    this.locks.set(key, lockPromise);
    return release!;
  }

  hasLock(key: string): boolean {
    return this.locks.has(key);
  }
}



