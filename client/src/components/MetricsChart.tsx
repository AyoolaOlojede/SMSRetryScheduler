import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { MessageState } from '../types';
import { format, subHours } from 'date-fns';

interface MetricsChartProps {
  messages: MessageState[];
}

export default function MetricsChart({ messages }: MetricsChartProps) {
  // Prepare success rate over time data (last 24 hours, hourly buckets)
  const now = Date.now();
  const hourlyData = Array.from({ length: 24 }, (_, i) => {
    const hourStart = subHours(now, 23 - i).getTime();
    const hourEnd = hourStart + 60 * 60 * 1000;
    
    const hourMessages = messages.filter(
      (m) => m.lastUpdated >= hourStart && m.lastUpdated < hourEnd && m.status !== 'PROCESSING'
    );
    
    const successCount = hourMessages.filter((m) => m.status === 'SUCCESS').length;
    const successRate = hourMessages.length > 0 ? (successCount / hourMessages.length) * 100 : 0;
    
    return {
      time: format(hourStart, 'HH:mm'),
      successRate: Math.round(successRate * 10) / 10,
      total: hourMessages.length,
    };
  });

  // Prepare retry distribution data
  const retryDistribution = Array.from({ length: 6 }, (_, i) => {
    const attemptNum = i + 1;
    const count = messages.filter((m) => m.attemptCount === attemptNum && m.status !== 'PROCESSING').length;
    return {
      attempts: attemptNum,
      count,
    };
  });

  return (
    <div className="space-y-6">
      {/* Success Rate Over Time */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
          Success Rate Over Time (Last 24 Hours)
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={hourlyData}>
            <CartesianGrid strokeDasharray="3 3" className="dark:stroke-gray-700" />
            <XAxis dataKey="time" className="dark:text-gray-400" />
            <YAxis className="dark:text-gray-400" />
            <Tooltip
              contentStyle={{
                backgroundColor: 'white',
                border: '1px solid #e5e7eb',
                borderRadius: '0.5rem',
              }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="successRate"
              stroke="#3b82f6"
              strokeWidth={2}
              name="Success Rate (%)"
            />
            <Line
              type="monotone"
              dataKey="total"
              stroke="#10b981"
              strokeWidth={2}
              name="Total Messages"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Retry Distribution */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
          Retry Distribution
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={retryDistribution}>
            <CartesianGrid strokeDasharray="3 3" className="dark:stroke-gray-700" />
            <XAxis dataKey="attempts" className="dark:text-gray-400" />
            <YAxis className="dark:text-gray-400" />
            <Tooltip
              contentStyle={{
                backgroundColor: 'white',
                border: '1px solid #e5e7eb',
                borderRadius: '0.5rem',
              }}
            />
            <Legend />
            <Bar dataKey="count" fill="#8b5cf6" name="Messages" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}



