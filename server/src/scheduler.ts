import { Message, MessageState, RetryAttempt } from './types';
import { PersistenceManager } from './persistence';
import { logMessageEvent, logSchedulerEvent, logError } from './utils/logger';
import { LockManager } from './utils/lock';

// Retry schedule in milliseconds: 0s, 0.5s, 2s, 4s, 8s, 16s
const RETRY_SCHEDULE = [0, 500, 2000, 4000, 8000, 16000];
const MAX_ATTEMPTS = 6;

// Provided interface - assume this exists and is thread-safe
export type SendFunction = (message: Message) => boolean;

export class Scheduler {
  private persistence: PersistenceManager;
  private sendFn: SendFunction;
  private stateMap: Map<string, MessageState> = new Map();
  private running: boolean = false;
  private onStateChange?: (state: MessageState) => void;
  private lockManager: LockManager = new LockManager();

  constructor(persistence: PersistenceManager, sendFn: SendFunction) {
    this.persistence = persistence;
    this.sendFn = sendFn;
  }

  setStateChangeCallback(callback: (state: MessageState) => void): void {
    this.onStateChange = callback;
  }

  async initialize(): Promise<void> {
    try {
      this.stateMap = await this.persistence.loadState();
      logSchedulerEvent('initialized', { messageCount: this.stateMap.size });
    } catch (error) {
      logError(error as Error, { context: 'scheduler.initialize' });
      throw error;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  start(): void {
    this.running = true;
    logSchedulerEvent('started');
  }

  stop(): void {
    this.running = false;
    logSchedulerEvent('stopped');
  }

  // Hook: called on message arrival
  async newMessage(m: Message): Promise<void> {
    if (!this.running) {
      logMessageEvent('rejected', m.id, { reason: 'scheduler_not_running' });
      return;
    }

    // Acquire lock to prevent concurrent processing
    const release = await this.lockManager.acquire(m.id);
    try {
      // Check if message already exists (idempotency)
      if (this.stateMap.has(m.id)) {
        logMessageEvent('duplicate', m.id, { reason: 'already_exists' });
        return;
      }

      const now = Date.now();
      const state: MessageState = {
        messageId: m.id,
        message: m,
        attemptCount: 0,
        nextScheduledRetryAt: now + RETRY_SCHEDULE[0], // First attempt immediately
        status: 'PROCESSING',
        retryHistory: [],
        lastUpdated: now,
      };

      logMessageEvent('received', m.id, {
        contentLength: m.content.length,
      });

      // Add to state map first to prevent duplicate processing
      this.stateMap.set(m.id, state);

      // First attempt immediately
      await this.attemptSend(state);

      await this.persistence.saveMessageState(state);
      this.notifyStateChange(state);
    } catch (error) {
      logError(error as Error, { messageId: m.id, context: 'newMessage' });
      throw error;
    } finally {
      release();
    }
  }

  // Hook: called every 500ms
  async wakeup(): Promise<void> {
    if (!this.running) {
      return;
    }

    const now = Date.now();
    const dueMessages: MessageState[] = [];

    // Collect messages that are due for retry
    // Use snapshot to avoid modification during iteration
    const states = Array.from(this.stateMap.values());
    for (const state of states) {
      if (
        state.status === 'PROCESSING' &&
        state.nextScheduledRetryAt !== null &&
        state.nextScheduledRetryAt <= now &&
        !this.lockManager.hasLock(state.messageId) // Skip if already being processed
      ) {
        dueMessages.push(state);
      }
    }

    // Process due messages (bounded work per tick)
    // Process in parallel but with locks to prevent double-sends
    await Promise.all(
      dueMessages.map(async (state) => {
        const release = await this.lockManager.acquire(state.messageId);
        try {
          // Double-check state is still valid after acquiring lock
          const currentState = this.stateMap.get(state.messageId);
          if (
            currentState &&
            currentState.status === 'PROCESSING' &&
            currentState.nextScheduledRetryAt !== null &&
            currentState.nextScheduledRetryAt <= now
          ) {
            await this.attemptSend(currentState);
          }
        } finally {
          release();
        }
      })
    );
  }

  private async attemptSend(state: MessageState): Promise<void> {
    const now = Date.now();
    state.attemptCount++;
    state.lastUpdated = now;

    const success = this.sendFn(state.message);
    const attempt: RetryAttempt = {
      attemptNumber: state.attemptCount,
      timestamp: now,
      success,
      scheduledAt: state.nextScheduledRetryAt || now,
    };

    state.retryHistory.push(attempt);

    logMessageEvent('attempt', state.messageId, {
      attemptNumber: state.attemptCount,
      success,
    });

    if (success) {
      state.status = 'SUCCESS';
      state.nextScheduledRetryAt = null;
      await this.persistence.markAsSuccess(state.messageId);
      this.stateMap.delete(state.messageId);
      logMessageEvent('success', state.messageId, {
        attemptCount: state.attemptCount,
      });
    } else if (state.attemptCount >= MAX_ATTEMPTS) {
      state.status = 'FAILED_MAX_RETRIES';
      state.nextScheduledRetryAt = null;
      await this.persistence.markAsFailed(state.messageId);
      this.stateMap.delete(state.messageId);
      logMessageEvent('failed', state.messageId, {
        attemptCount: state.attemptCount,
        reason: 'max_retries_reached',
      });
    } else {
      // Schedule next retry
      const nextDelay = RETRY_SCHEDULE[state.attemptCount];
      state.nextScheduledRetryAt = now + nextDelay;
      logMessageEvent('retry_scheduled', state.messageId, {
        attemptNumber: state.attemptCount + 1,
        nextRetryAt: new Date(state.nextScheduledRetryAt).toISOString(),
        delay: nextDelay,
      });
    }

    await this.persistence.saveMessageState(state);
    this.notifyStateChange(state);
  }

  private notifyStateChange(state: MessageState): void {
    if (this.onStateChange) {
      this.onStateChange(state);
    }
  }

  getMessageState(messageId: string): MessageState | undefined {
    return this.stateMap.get(messageId);
  }

  getAllStates(): MessageState[] {
    return Array.from(this.stateMap.values());
  }

  async getStateFromPersistence(messageId: string): Promise<MessageState | null> {
    return await this.persistence.getMessageState(messageId);
  }

  async getAllStatesFromPersistence(): Promise<MessageState[]> {
    return await this.persistence.getAllStates();
  }
}

// Mock implementation of send function for testing
// In production, this would be provided externally
export function mockSend(message: Message): boolean {
  // Simulate 80% success rate after 3 attempts
  const random = Math.random();
  return random > 0.2;
}

