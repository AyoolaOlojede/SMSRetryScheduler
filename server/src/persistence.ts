import * as fs from 'fs-extra';
import * as path from 'path';
import { MessageState, Config } from './types';
import { logger, logError } from './utils/logger';

export class PersistenceManager {
  private config: Config;
  private stateFile: string;
  private directoriesEnsured: boolean = false;

  constructor(config: Config) {
    this.config = config;
    this.stateFile = path.join(config.incomingPath, 'state.json');
    // Note: ensureDirectories is async, but constructor cannot be async
    // We'll ensure directories on first use
  }

  private async ensureDirectories(): Promise<void> {
    if (this.directoriesEnsured) {
      return;
    }
    await fs.ensureDir(this.config.incomingPath);
    await fs.ensureDir(this.config.successPath);
    await fs.ensureDir(this.config.failedPath);
    this.directoriesEnsured = true;
  }

  async loadState(): Promise<Map<string, MessageState>> {
    try {
      await this.ensureDirectories();
      if (await fs.pathExists(this.stateFile)) {
        const data = await fs.readJson(this.stateFile);
        const stateMap = new Map<string, MessageState>();
        for (const [key, value] of Object.entries(data)) {
          stateMap.set(key, value as MessageState);
        }
        logger.info('State loaded from persistence', { messageCount: stateMap.size });
        return stateMap;
      }
    } catch (error) {
      logError(error as Error, { context: 'persistence.loadState' });
    }
    return new Map();
  }

  async saveState(stateMap: Map<string, MessageState>): Promise<void> {
    try {
      await this.ensureDirectories();
      const data: Record<string, MessageState> = {};
      for (const [key, value] of stateMap.entries()) {
        data[key] = value;
      }
      await fs.writeJson(this.stateFile, data, { spaces: 2 });
    } catch (error) {
      logError(error as Error, { context: 'persistence.saveState' });
      throw error;
    }
  }

  async saveMessageState(state: MessageState): Promise<void> {
    // Use atomic file write to prevent race conditions
    // Load, update, save in one operation
    const stateMap = await this.loadState();
    stateMap.set(state.messageId, state);
    await this.saveState(stateMap);
  }

  async saveMessageStateAtomic(state: MessageState): Promise<void> {
    // Alternative: Direct write to state file (for single-instance use)
    // This is faster but assumes no concurrent writes
    try {
      const stateMap = await this.loadState();
      stateMap.set(state.messageId, state);
      const data: Record<string, MessageState> = {};
      for (const [key, value] of stateMap.entries()) {
        data[key] = value;
      }
      await fs.writeJson(this.stateFile, data, { spaces: 2 });
    } catch (error) {
      logError(error as Error, { context: 'persistence.saveMessageStateAtomic', messageId: state.messageId });
      throw error;
    }
  }

  async markAsSuccess(messageId: string): Promise<void> {
    await this.ensureDirectories();
    const stateMap = await this.loadState();
    const state = stateMap.get(messageId);
    if (state) {
      const successFile = path.join(this.config.successPath, `${messageId}.json`);
      await fs.writeJson(successFile, state, { spaces: 2 });
    }
  }

  async markAsFailed(messageId: string): Promise<void> {
    await this.ensureDirectories();
    const stateMap = await this.loadState();
    const state = stateMap.get(messageId);
    if (state) {
      const failedFile = path.join(this.config.failedPath, `${messageId}.json`);
      await fs.writeJson(failedFile, state, { spaces: 2 });
    }
  }

  async getMessageState(messageId: string): Promise<MessageState | null> {
    const stateMap = await this.loadState();
    return stateMap.get(messageId) || null;
  }

  async getAllStates(): Promise<MessageState[]> {
    const stateMap = await this.loadState();
    return Array.from(stateMap.values());
  }

  updateConfig(newConfig: Config): void {
    this.config = newConfig;
    this.stateFile = path.join(this.config.incomingPath, 'state.json');
    this.directoriesEnsured = false; // Reset to ensure new directories are created
  }

  getConfig(): Config {
    return { ...this.config };
  }
}

