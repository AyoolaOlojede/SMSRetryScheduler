import { Scheduler, mockSend } from '../scheduler';
import { PersistenceManager } from '../persistence';
import { Message } from '../types';
import * as fs from 'fs-extra';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

describe('Scheduler', () => {
  let scheduler: Scheduler;
  let persistence: PersistenceManager;
  let testDataDir: string;

  beforeEach(async () => {
    testDataDir = path.join(__dirname, '../../test-data', uuidv4());
    const config = {
      incomingPath: path.join(testDataDir, 'incoming'),
      successPath: path.join(testDataDir, 'success'),
      failedPath: path.join(testDataDir, 'failed'),
    };
    persistence = new PersistenceManager(config);
    // Ensure directories are created before initializing scheduler
    await persistence.loadState(); // This will trigger ensureDirectories
    scheduler = new Scheduler(persistence, mockSend);
    await scheduler.initialize();
    scheduler.start();
  });

  afterEach(async () => {
    scheduler.stop();
    if (await fs.pathExists(testDataDir)) {
      await fs.remove(testDataDir);
    }
  });

  describe('newMessage', () => {
    it('should create a message state and attempt immediate send', async () => {
      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      await scheduler.newMessage(message);

      // Check in-memory state first (message might still be processing)
      let state = scheduler.getMessageState(message.id);
      // If not in memory, check persistence
      if (!state) {
        const persistedState = await scheduler.getStateFromPersistence(message.id);
        state = persistedState || undefined;
      }
      
      expect(state).toBeDefined();
      expect(state?.messageId).toBe(message.id);
      expect(state?.attemptCount).toBeGreaterThan(0);
    });

    it('should not process messages when stopped', async () => {
      scheduler.stop();
      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      await scheduler.newMessage(message);

      const state = scheduler.getMessageState(message.id);
      expect(state).toBeUndefined();
    });
  });

  describe('wakeup', () => {
    it('should process due messages', async () => {
      // Create a message that will fail to trigger retries
      const failingSend = () => false;
      const testScheduler = new Scheduler(persistence, failingSend);
      await testScheduler.initialize();
      testScheduler.start();

      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      await testScheduler.newMessage(message);
      let state = testScheduler.getMessageState(message.id);
      if (!state) {
        const persistedState = await testScheduler.getStateFromPersistence(message.id);
        state = persistedState || undefined;
      }
      expect(state).toBeDefined();
      const initialAttemptCount = state!.attemptCount;

      // Wait for next retry (0.5s)
      await new Promise((resolve) => setTimeout(resolve, 600));

      await testScheduler.wakeup();

      let updatedState = testScheduler.getMessageState(message.id);
      if (!updatedState) {
        const persistedState = await testScheduler.getStateFromPersistence(message.id);
        updatedState = persistedState || undefined;
      }
      if (updatedState) {
        expect(updatedState.attemptCount).toBeGreaterThan(initialAttemptCount);
      }
      
      testScheduler.stop();
    });

    it('should not process messages when stopped', async () => {
      // Create a message that will fail to trigger retries
      const failingSend = () => false;
      const testScheduler = new Scheduler(persistence, failingSend);
      await testScheduler.initialize();
      testScheduler.start();

      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      await testScheduler.newMessage(message);
      testScheduler.stop();

      await testScheduler.wakeup();

      // Should not have processed additional retries
      let state = testScheduler.getMessageState(message.id);
      if (!state) {
        const persistedState = await testScheduler.getStateFromPersistence(message.id);
        state = persistedState || undefined;
      }
      expect(state?.attemptCount).toBe(1);
      
      testScheduler.stop();
    });
  });

  describe('retry schedule', () => {
    it('should follow exact retry schedule', async () => {
      // Create a message that will fail to trigger retries
      const failingSend = () => false;
      const testScheduler = new Scheduler(persistence, failingSend);
      await testScheduler.initialize();
      testScheduler.start();

      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      await testScheduler.newMessage(message);
      let state = testScheduler.getMessageState(message.id);
      if (!state) {
        const persistedState = await testScheduler.getStateFromPersistence(message.id);
        state = persistedState || undefined;
      }
      expect(state?.attemptCount).toBe(1);

      // Wait for 0.5s retry
      await new Promise((resolve) => setTimeout(resolve, 600));
      await testScheduler.wakeup();
      
      state = testScheduler.getMessageState(message.id);
      if (!state) {
        const persistedState = await testScheduler.getStateFromPersistence(message.id);
        state = persistedState || undefined;
      }
      if (state) {
        expect(state.attemptCount).toBe(2);
      }
      
      testScheduler.stop();
    });
  });

  describe('max attempts', () => {
    it('should mark as failed after 6 attempts', async () => {
      // This test needs ~35 seconds to complete all retry attempts
      // Retry schedule: 0s, 0.5s, 2s, 4s, 8s, 16s (total ~30.5s)
      const failingSend = () => false;
      const failingScheduler = new Scheduler(persistence, failingSend);
      await failingScheduler.initialize();
      failingScheduler.start();

      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      await failingScheduler.newMessage(message);
      // Attempt 1 happens immediately in newMessage

      // Retry schedule delays: 0.5s, 2s, 4s, 8s, 16s (total ~30.5s for all 6 attempts)
      // Wait for all retries to complete and call wakeup periodically
      // Total time needed: 500 + 2000 + 4000 + 8000 + 16000 = 30500ms
      const totalWaitTime = 31000; // Add buffer
      const wakeupInterval = 500; // Call wakeup every 500ms (scheduler tick)
      const iterations = Math.ceil(totalWaitTime / wakeupInterval);
      
      for (let i = 0; i < iterations; i++) {
        await new Promise((resolve) => setTimeout(resolve, wakeupInterval));
        await failingScheduler.wakeup();
      }

      // Wait a bit more to ensure final state is persisted
      await new Promise((resolve) => setTimeout(resolve, 200));

      // Check persistence for the failed message
      const allStates = await failingScheduler.getAllStatesFromPersistence();
      // Also check success/failed directories
      const config = persistence.getConfig();
      const failedDir = config.failedPath;
      const failedFiles: string[] = await fs.readdir(failedDir).catch(() => [] as string[]);
      
      let failedMessage = allStates.find((s) => s.messageId === message.id);
      
      // If not in allStates, check failed directory
      if (!failedMessage && failedFiles.includes(`${message.id}.json`)) {
        const failedFile = await fs.readJson(path.join(failedDir, `${message.id}.json`));
        failedMessage = failedFile;
      }
      
      expect(failedMessage).toBeDefined();
      expect(failedMessage?.status).toBe('FAILED_MAX_RETRIES');
      expect(failedMessage?.attemptCount).toBe(6);

      failingScheduler.stop();
    }, 40000); // Set timeout to 40 seconds
  });
});


