import * as path from 'path';
import * as fs from 'fs-extra';

export interface ServerConfig {
  port: number;
  logLevel: string;
  storage: {
    incomingPath: string;
    successPath: string;
    failedPath: string;
  };
  websocket: {
    enabled: boolean;
    corsOrigin: string;
  };
  scheduler: {
    wakeupInterval: number; // Must remain 500ms
  };
}

const defaultConfig: ServerConfig = {
  port: parseInt(process.env.PORT || '3000', 10),
  logLevel: process.env.LOG_LEVEL || 'info',
  storage: {
    incomingPath: process.env.STORAGE_INCOMING_PATH || path.join(process.cwd(), 'data', 'incoming'),
    successPath: process.env.STORAGE_SUCCESS_PATH || path.join(process.cwd(), 'data', 'success'),
    failedPath: process.env.STORAGE_FAILED_PATH || path.join(process.cwd(), 'data', 'failed'),
  },
  websocket: {
    enabled: process.env.WEBSOCKET_ENABLED !== 'false',
    corsOrigin: process.env.WEBSOCKET_CORS_ORIGIN || '*',
  },
  scheduler: {
    wakeupInterval: 500, // Fixed at 500ms as per requirements
  },
};

let config: ServerConfig = { ...defaultConfig };

/**
 * Load configuration from file if it exists
 */
export async function loadConfig(): Promise<ServerConfig> {
  const configPath = process.env.CONFIG_FILE || path.join(process.cwd(), 'config.json');
  
  if (await fs.pathExists(configPath)) {
    try {
      const fileConfig = await fs.readJson(configPath);
      config = {
        ...defaultConfig,
        ...fileConfig,
        storage: {
          ...defaultConfig.storage,
          ...(fileConfig.storage || {}),
        },
        websocket: {
          ...defaultConfig.websocket,
          ...(fileConfig.websocket || {}),
        },
        scheduler: {
          ...defaultConfig.scheduler,
          ...(fileConfig.scheduler || {}),
        },
      };
      
      // Ensure wakeupInterval is always 500ms
      config.scheduler.wakeupInterval = 500;
      
      console.log(`Configuration loaded from ${configPath}`);
    } catch (error) {
      console.warn(`Failed to load config from ${configPath}, using defaults:`, error);
    }
  }
  
  return config;
}

/**
 * Get current configuration
 */
export function getConfig(): ServerConfig {
  return { ...config };
}

/**
 * Update configuration (for runtime updates)
 */
export function updateConfig(newConfig: Partial<ServerConfig>): void {
  config = {
    ...config,
    ...newConfig,
    storage: {
      ...config.storage,
      ...(newConfig.storage || {}),
    },
    websocket: {
      ...config.websocket,
      ...(newConfig.websocket || {}),
    },
    scheduler: {
      ...config.scheduler,
      ...(newConfig.scheduler || {}),
    },
  };
  
  // Ensure wakeupInterval is always 500ms
  config.scheduler.wakeupInterval = 500;
}

export default config;



