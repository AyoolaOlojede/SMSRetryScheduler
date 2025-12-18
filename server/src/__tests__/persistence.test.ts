import { PersistenceManager } from '../persistence';
import { MessageState, Message } from '../types';
import * as fs from 'fs-extra';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

describe('PersistenceManager', () => {
  let persistence: PersistenceManager;
  let testDataDir: string;

  beforeEach(() => {
    testDataDir = path.join(__dirname, '../../test-data', uuidv4());
    const config = {
      incomingPath: path.join(testDataDir, 'incoming'),
      successPath: path.join(testDataDir, 'success'),
      failedPath: path.join(testDataDir, 'failed'),
    };
    persistence = new PersistenceManager(config);
  });

  afterEach(async () => {
    if (await fs.pathExists(testDataDir)) {
      await fs.remove(testDataDir);
    }
  });

  describe('saveMessageState and loadState', () => {
    it('should save and load message state', async () => {
      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      const state: MessageState = {
        messageId: message.id,
        message,
        attemptCount: 1,
        nextScheduledRetryAt: Date.now() + 500,
        status: 'PROCESSING',
        retryHistory: [],
        lastUpdated: Date.now(),
      };

      await persistence.saveMessageState(state);
      const loadedState = await persistence.getMessageState(message.id);

      expect(loadedState).toBeDefined();
      expect(loadedState?.messageId).toBe(message.id);
      expect(loadedState?.attemptCount).toBe(1);
    });

    it('should persist across instances', async () => {
      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      const state: MessageState = {
        messageId: message.id,
        message,
        attemptCount: 2,
        nextScheduledRetryAt: null,
        status: 'SUCCESS',
        retryHistory: [],
        lastUpdated: Date.now(),
      };

      await persistence.saveMessageState(state);

      // Create new instance
      const newPersistence = new PersistenceManager({
        incomingPath: path.join(testDataDir, 'incoming'),
        successPath: path.join(testDataDir, 'success'),
        failedPath: path.join(testDataDir, 'failed'),
      });

      const loadedState = await newPersistence.getMessageState(message.id);
      expect(loadedState).toBeDefined();
      expect(loadedState?.status).toBe('SUCCESS');
    });
  });

  describe('markAsSuccess and markAsFailed', () => {
    it('should mark message as success', async () => {
      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      const state: MessageState = {
        messageId: message.id,
        message,
        attemptCount: 1,
        nextScheduledRetryAt: null,
        status: 'SUCCESS',
        retryHistory: [],
        lastUpdated: Date.now(),
      };

      await persistence.saveMessageState(state);
      await persistence.markAsSuccess(message.id);

      const successFile = path.join(testDataDir, 'success', `${message.id}.json`);
      expect(await fs.pathExists(successFile)).toBe(true);
    });

    it('should mark message as failed', async () => {
      const message: Message = {
        id: uuidv4(),
        content: 'Test message',
        createdAt: Date.now(),
      };

      const state: MessageState = {
        messageId: message.id,
        message,
        attemptCount: 6,
        nextScheduledRetryAt: null,
        status: 'FAILED_MAX_RETRIES',
        retryHistory: [],
        lastUpdated: Date.now(),
      };

      await persistence.saveMessageState(state);
      await persistence.markAsFailed(message.id);

      const failedFile = path.join(testDataDir, 'failed', `${message.id}.json`);
      expect(await fs.pathExists(failedFile)).toBe(true);
    });
  });

  describe('getAllStates', () => {
    it('should return all saved states', async () => {
      const messages: Message[] = [
        { id: uuidv4(), content: 'Message 1', createdAt: Date.now() },
        { id: uuidv4(), content: 'Message 2', createdAt: Date.now() },
      ];

      for (const message of messages) {
        const state: MessageState = {
          messageId: message.id,
          message,
          attemptCount: 1,
          nextScheduledRetryAt: Date.now() + 500,
          status: 'PROCESSING',
          retryHistory: [],
          lastUpdated: Date.now(),
        };
        await persistence.saveMessageState(state);
      }

      const allStates = await persistence.getAllStates();
      expect(allStates.length).toBe(2);
    });
  });
});



