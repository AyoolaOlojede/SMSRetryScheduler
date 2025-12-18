import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { PrometheusExporter } from '@opentelemetry/exporter-prometheus';
import { logger } from './logger';

let sdk: NodeSDK | null = null;
let prometheusExporter: PrometheusExporter | null = null;

export function initializeTracing() {
  if (sdk) {
    logger.warn('Tracing already initialized');
    return;
  }

  try {
    const resource = new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: 'sms-retry-scheduler',
      [SemanticResourceAttributes.SERVICE_VERSION]: '1.0.0',
    });

    // Initialize Prometheus metrics exporter (standalone server)
    prometheusExporter = new PrometheusExporter({
      port: 9464,
      endpoint: '/metrics',
    }, () => {
      logger.info('Prometheus metrics server started on port 9464');
    });

    // Initialize OpenTelemetry SDK for tracing
    sdk = new NodeSDK({
      resource,
      instrumentations: [
        getNodeAutoInstrumentations({
          // Disable fs instrumentation to reduce noise
          '@opentelemetry/instrumentation-fs': {
            enabled: false,
          },
        }),
      ],
    });

    sdk.start();
    logger.info('OpenTelemetry tracing initialized');
  } catch (error) {
    logger.error('Failed to initialize OpenTelemetry', { error });
  }
}

export function shutdownTracing() {
  return new Promise<void>((resolve) => {
    if (sdk) {
      sdk.shutdown().then(() => {
        logger.info('OpenTelemetry tracing shut down');
        resolve();
      }).catch((error) => {
        logger.error('Error shutting down tracing', { error });
        resolve();
      });
    } else {
      resolve();
    }

    // PrometheusExporter doesn't need explicit shutdown, but we can clean up the reference
    if (prometheusExporter) {
      prometheusExporter = null;
      logger.info('Prometheus exporter stopped');
    }
  });
}

