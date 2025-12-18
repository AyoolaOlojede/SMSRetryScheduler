import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { configApi } from '../api/client';
import { Config as ConfigType } from '../types';

export default function Config() {
  const { config, setConfig, setLoading, setError } = useStore();
  const [formData, setFormData] = useState<ConfigType>({
    incomingPath: '',
    successPath: '',
    failedPath: '',
  });
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    loadConfig();
  }, []);

  useEffect(() => {
    if (config) {
      setFormData(config);
      setIsDirty(false);
    }
  }, [config]);

  const loadConfig = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await configApi.get();
      setConfig(data);
    } catch (error: any) {
      setError(error.message || 'Failed to load configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field: keyof ConfigType, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await configApi.update(formData);
      setConfig(data.config);
      setIsDirty(false);
      alert('Configuration saved successfully!');
    } catch (error: any) {
      setError(error.message || 'Failed to save configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    if (config) {
      setFormData(config);
      setIsDirty(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Configuration</h2>

      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Storage Paths</h3>

        {config && (
          <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Current Configuration</h4>
            <div className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
              <div>
                <span className="font-medium">Incoming:</span> {config.incomingPath}
              </div>
              <div>
                <span className="font-medium">Success:</span> {config.successPath}
              </div>
              <div>
                <span className="font-medium">Failed:</span> {config.failedPath}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="incomingPath" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Incoming Messages Path
            </label>
            <input
              type="text"
              id="incomingPath"
              value={formData.incomingPath}
              onChange={(e) => handleChange('incomingPath', e.target.value)}
              className="mt-1 block w-full border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              placeholder="/path/to/incoming"
              required
            />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Directory for incoming message state files</p>
          </div>

          <div>
            <label htmlFor="successPath" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Success Messages Path
            </label>
            <input
              type="text"
              id="successPath"
              value={formData.successPath}
              onChange={(e) => handleChange('successPath', e.target.value)}
              className="mt-1 block w-full border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              placeholder="/path/to/success"
              required
            />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Directory for successfully sent messages</p>
          </div>

          <div>
            <label htmlFor="failedPath" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Failed Messages Path
            </label>
            <input
              type="text"
              id="failedPath"
              value={formData.failedPath}
              onChange={(e) => handleChange('failedPath', e.target.value)}
              className="mt-1 block w-full border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              placeholder="/path/to/failed"
              required
            />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Directory for failed messages (max retries reached)</p>
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            {isDirty && (
              <button
                type="button"
                onClick={handleReset}
                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                Reset
              </button>
            )}
            <button
              type="submit"
              disabled={!isDirty}
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Save Configuration
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

