export interface Message {
  id: string;
  content: string;
  createdAt: number;
}

export interface MessageState {
  messageId: string;
  message: Message;
  attemptCount: number;
  nextScheduledRetryAt: number | null;
  status: 'PROCESSING' | 'SUCCESS' | 'FAILED_MAX_RETRIES';
  retryHistory: RetryAttempt[];
  lastUpdated: number;
}

export interface RetryAttempt {
  attemptNumber: number;
  timestamp: number;
  success: boolean;
  scheduledAt: number;
}

export interface Config {
  incomingPath: string;
  successPath: string;
  failedPath: string;
}

export interface SystemStatus {
  running: boolean;
  totalMessages: number;
  processingCount: number;
  successCount: number;
  failedCount: number;
}

export interface Metrics {
  totalProcessed: number;
  currentlyProcessing: number;
  successRateLastHour: number;
  successRateLast24h: number;
  averageRetryCount: number;
  throughputMessagesPerMin: number;
}



