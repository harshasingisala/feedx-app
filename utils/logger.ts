/**
 * Enterprise Logger for FeedX
 * 
 * Provides a standardized way to log across the application.
 * In a production environment, these should connect to Crashlytics, Sentry, or DataDog.
 */

export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
}

class Logger {
  private isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';

  debug(message: string, context?: any) {
    if (this.isDev) {
      console.debug(`[${LogLevel.DEBUG}] ${message}`, context || '');
    }
  }

  info(message: string, context?: any) {
    if (this.isDev) {
      console.info(`[${LogLevel.INFO}] ${message}`, context || '');
    }
  }

  warn(message: string, context?: any) {
    if (this.isDev) {
      console.warn(`[${LogLevel.WARN}] ${message}`, context || '');
    }
  }

  error(message: string, error?: any, context?: any) {
    if (this.isDev) {
      console.error(`[${LogLevel.ERROR}] ${message}`, error || '', context || '');
    } else {
      const code = error?.code || error?.status || '';
      console.error(`[${LogLevel.ERROR}] ${message}${code ? ` (${code})` : ''}`);
    }
  }
}

export const logger = new Logger();
