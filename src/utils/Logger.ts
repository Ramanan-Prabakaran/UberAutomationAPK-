// src/utils/Logger.ts

import * as winston from 'winston';
import * as path from 'path';
import * as fs from 'fs';
import { ConfigurationManager } from '../config/ConfigurationManager';

/**
 * Singleton Logger class built on winston.
 *
 * Transports:
 *   - error.log  – error-level messages only
 *   - combined.log – all messages at configured level
 *   - console    – coloured output at configured level
 *
 * All messages are sanitised through ConfigurationManager.maskCredentials
 * before being written, ensuring no sensitive credential data leaks into logs.
 *
 * Requirements: 7.1, 7.2, 7.3, 7.4, 11.5
 */
export class Logger {
  private static instance: Logger;
  private readonly logger: winston.Logger;
  private readonly config = ConfigurationManager.getInstance();

  private constructor() {
    const { path: logsPath, level: logLevel } =
      this.config.getConfig().reporting.logs;

    // Ensure the logs directory exists before creating file transports
    if (!fs.existsSync(logsPath)) {
      fs.mkdirSync(logsPath, { recursive: true });
    }

    // Shared base format: timestamp + error stack unpacking
    const baseFormat = winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.errors({ stack: true })
    );

    // File transport format: plain text with optional stack trace
    const fileFormat = winston.format.combine(
      baseFormat,
      winston.format.printf(({ level, message, timestamp, stack }) => {
        const masked = this.config.maskCredentials(String(message));
        const prefix = `${timestamp} [${level.toUpperCase()}]: ${masked}`;
        return stack ? `${prefix}\n${stack}` : prefix;
      })
    );

    // Console transport format: colourised level + masked message
    const consoleFormat = winston.format.combine(
      baseFormat,
      winston.format.colorize(),
      winston.format.printf(({ level, message, timestamp }) => {
        const masked = this.config.maskCredentials(String(message));
        return `${timestamp} ${level}: ${masked}`;
      })
    );

    this.logger = winston.createLogger({
      level: logLevel,
      transports: [
        // Error-only file (Requirement 7.2)
        new winston.transports.File({
          filename: path.join(logsPath, 'error.log'),
          level: 'error',
          format: fileFormat
        }),
        // Combined file for all log levels (Requirement 7.3)
        new winston.transports.File({
          filename: path.join(logsPath, 'combined.log'),
          format: fileFormat
        }),
        // Console transport for real-time visibility (Requirement 7.4)
        new winston.transports.Console({
          format: consoleFormat
        })
      ]
    });
  }

  /**
   * Returns the singleton Logger instance, creating it on first call.
   */
  public static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  // ---------------------------------------------------------------------------
  // Public logging methods (Requirement 7.1)
  // ---------------------------------------------------------------------------

  /** Log an informational message. */
  public info(message: string): void {
    this.logger.info(message);
  }

  /** Log a debug-level message. */
  public debug(message: string): void {
    this.logger.debug(message);
  }

  /** Log a warning message. */
  public warn(message: string): void {
    this.logger.warn(message);
  }

  /**
   * Log an error message.
   * When an Error object is supplied its stack trace is included in the output.
   */
  public error(message: string, error?: Error): void {
    if (error) {
      this.logger.error(message, { stack: error.stack });
    } else {
      this.logger.error(message);
    }
  }
}
