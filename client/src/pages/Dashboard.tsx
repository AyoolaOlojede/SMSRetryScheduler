import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { controlApi, messageApi } from '../api/client';
import { MessageState } from '../types';
import MetricsChart from '../components/MetricsChart';

export default function Dashboard() {
  const { systemStatus, metrics, messages, setSystemStatus, setMessages } = useStore();
  const [activityFeed, setActivityFeed] = useState<MessageState[]>([]);

  useEffect(() => {
    // Load messages on mount
    const loadMessages = async () => {
      try {
        const data = await messageApi.getAll();
        setMessages(data.messages);
      } catch (error) {
        console.error('Error loading messages:', error);
      }
    };
    loadMessages();
  }, [setMessages]);

  useEffect(() => {
    // Update activity feed with recent messages
    const recentMessages = messages
      .filter((m) => m.status !== 'PROCESSING' || m.retryHistory.length > 0)
      .sort((a, b) => b.lastUpdated - a.lastUpdated)
      .slice(0, 20);
    setActivityFeed(recentMessages);
  }, [messages]);

  const handleStart = async () => {
    try {
      await controlApi.start();
      const status = await controlApi.getStatus();
      setSystemStatus(status);
    } catch (error) {
      console.error('Error starting:', error);
    }
  };

  const handleStop = async () => {
    try {
      await controlApi.stop();
      const status = await controlApi.getStatus();
      setSystemStatus(status);
    } catch (error) {
      console.error('Error stopping:', error);
    }
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SUCCESS':
        return 'text-green-600 bg-green-100 dark:bg-green-900 dark:text-green-200';
      case 'FAILED_MAX_RETRIES':
        return 'text-red-600 bg-red-100 dark:bg-red-900 dark:text-red-200';
      case 'PROCESSING':
        return 'text-blue-600 bg-blue-100 dark:bg-blue-900 dark:text-blue-200';
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-700 dark:text-gray-200';
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h2>

      {/* Metrics Charts */}
      {messages.length > 0 && <MetricsChart messages={messages} />}

      {/* System Status Card */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">System Status</h3>
            <p className="text-sm text-gray-500 mt-1">
              {systemStatus?.running ? (
                <span className="text-green-600 font-medium">Running</span>
              ) : (
                <span className="text-red-600 font-medium">Stopped</span>
              )}
            </p>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={handleStart}
              disabled={systemStatus?.running}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Start
            </button>
            <button
              onClick={handleStop}
              disabled={!systemStatus?.running}
              className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Stop
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="text-2xl font-bold text-gray-900 dark:text-white">{metrics?.totalProcessed || 0}</div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">Total Processed</dt>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{metrics?.currentlyProcessing || 0}</div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">Currently Processing</dt>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {metrics?.successRateLast24h ? `${(metrics.successRateLast24h * 100).toFixed(1)}%` : '0%'}
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">Success Rate (24h)</dt>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {metrics?.averageRetryCount?.toFixed(2) || '0.00'}
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">Avg Retry Count</dt>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{metrics?.throughputMessagesPerMin || 0}</div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">Throughput (msg/min)</dt>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                  {metrics?.successRateLastHour ? `${(metrics.successRateLastHour * 100).toFixed(1)}%` : '0%'}
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">Success Rate (1h)</dt>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Activity Feed */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">Live Activity Feed</h3>
        </div>
        <div className="divide-y divide-gray-200 dark:divide-gray-700 max-h-96 overflow-y-auto">
          {activityFeed.length === 0 ? (
            <div className="px-6 py-4 text-center text-gray-500 dark:text-gray-400">No activity yet</div>
          ) : (
            activityFeed.map((message) => (
              <div key={message.messageId} className="px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                      {message.message.content.substring(0, 50)}
                      {message.message.content.length > 50 ? '...' : ''}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      ID: {message.messageId.substring(0, 8)}... • Attempts: {message.attemptCount}
                    </p>
                  </div>
                  <div className="ml-4 flex items-center space-x-2">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(message.status)}`}>
                      {message.status}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">{formatTime(message.lastUpdated)}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

