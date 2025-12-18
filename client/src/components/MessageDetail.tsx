import { MessageState } from '../types';

interface MessageDetailProps {
  message: MessageState;
  onClose: () => void;
}

export default function MessageDetail({ message, onClose }: MessageDetailProps) {
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}min`;
  };

  const getNextRetryCountdown = () => {
    if (!message.nextScheduledRetryAt || message.status !== 'PROCESSING') {
      return null;
    }
    const now = Date.now();
    const remaining = message.nextScheduledRetryAt - now;
    if (remaining <= 0) return 'Due now';
    return formatDuration(remaining);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SUCCESS':
        return 'text-green-600 bg-green-100';
      case 'FAILED_MAX_RETRIES':
        return 'text-red-600 bg-red-100';
      case 'PROCESSING':
        return 'text-blue-600 bg-blue-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border dark:border-gray-700 w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white dark:bg-gray-800">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">Message Details</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <span className="text-2xl">&times;</span>
          </button>
        </div>

        <div className="space-y-4">
          {/* Message Information */}
          <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
            <div className="space-y-2">
              <div>
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Message ID:</span>
                <span className="ml-2 text-sm font-mono text-gray-900 dark:text-white">{message.messageId}</span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Status:</span>
                <span className={`ml-2 px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(message.status)}`}>
                  {message.status}
                </span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Content:</span>
                <p className="mt-1 text-sm text-gray-900 dark:text-white">{message.message.content}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Created:</span>
                <span className="ml-2 text-sm text-gray-900 dark:text-white">{formatDate(message.message.createdAt)}</span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Last Updated:</span>
                <span className="ml-2 text-sm text-gray-900 dark:text-white">{formatDate(message.lastUpdated)}</span>
              </div>
              {message.status === 'PROCESSING' && message.nextScheduledRetryAt && (
                <div>
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">Next Retry:</span>
                  <span className="ml-2 text-sm text-blue-600 font-medium">
                    {getNextRetryCountdown() || 'Scheduled'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Retry Timeline */}
          <div>
            <h4 className="text-md font-medium text-gray-900 dark:text-white mb-3">Retry Timeline</h4>
            <div className="space-y-3">
              {message.retryHistory.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">No retry attempts yet</p>
              ) : (
                message.retryHistory.map((attempt, index) => {
                  const prevAttempt = index > 0 ? message.retryHistory[index - 1] : null;
                  const timeSincePrev = prevAttempt ? attempt.timestamp - prevAttempt.timestamp : 0;

                  return (
                    <div key={attempt.attemptNumber} className="flex items-start space-x-4">
                      <div className="flex-shrink-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center ${
                            attempt.success
                              ? 'bg-green-100 text-green-600'
                              : 'bg-red-100 text-red-600'
                          }`}
                        >
                          {attempt.attemptNumber}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium text-gray-900 dark:text-white">
                              Attempt #{attempt.attemptNumber}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{formatDate(attempt.timestamp)}</p>
                          </div>
                          <div className="flex items-center space-x-2">
                            {attempt.success ? (
                              <span className="text-xs font-medium text-green-600">✓ Success</span>
                            ) : (
                              <span className="text-xs font-medium text-red-600">✗ Failed</span>
                            )}
                          </div>
                        </div>
                        {prevAttempt && (
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                            Time since previous: {formatDuration(timeSincePrev)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Progress Bar */}
          {message.status === 'PROCESSING' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Progress</span>
                <span className="text-sm text-gray-500 dark:text-gray-400">{message.attemptCount} / 6 attempts</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full"
                  style={{ width: `${(message.attemptCount / 6) * 100}%` }}
                ></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

