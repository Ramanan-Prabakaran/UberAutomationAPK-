// src/config/ConfigurationManager.ts

import * as fs from 'fs';
import * as path from 'path';
import { FrameworkConfig, TestCredentials, DeviceCapabilities, AppiumConfig } from './types';

/**
 * Manages framework configuration with layered precedence:
 * Environment Variables > Profile-specific Config > Default Config
 *
 * Requirements: 1.6, 1.7, 11.1, 11.2, 11.5
 */
export class ConfigurationManager {
  private static instance: ConfigurationManager;
  private config: FrameworkConfig;
  private readonly CONFIG_DIR = path.join(process.cwd(), 'config');

  private constructor() {
    this.config = this.loadConfiguration();
  }

  /**
   * Returns the singleton instance of ConfigurationManager.
   */
  public static getInstance(): ConfigurationManager {
    if (!ConfigurationManager.instance) {
      ConfigurationManager.instance = new ConfigurationManager();
    }
    return ConfigurationManager.instance;
  }

  /**
   * Loads configuration with precedence: ENV vars > Profile config > Default config
   * (Requirement 1.7)
   */
  private loadConfiguration(): FrameworkConfig {
    const environment = (process.env.TEST_ENV || 'dev') as 'dev' | 'staging' | 'prod';

    // Load default config as the base
    const defaultConfig = this.loadConfigFile('default.json');

    // Load environment-specific config and merge on top
    const envConfig = this.loadConfigFile(`${environment}.json`);
    const merged = this.deepMerge(defaultConfig, envConfig);

    // Override with environment variables (highest precedence)
    return this.applyEnvironmentVariables(merged as FrameworkConfig);
  }

  /**
   * Reads and parses a JSON configuration file from the config directory.
   * Returns an empty object if the file does not exist.
   * (Requirement 1.6)
   */
  private loadConfigFile(filename: string): Partial<FrameworkConfig> {
    const filePath = path.join(this.CONFIG_DIR, filename);

    if (!fs.existsSync(filePath)) {
      return {};
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content) as Partial<FrameworkConfig>;
  }

  /**
   * Recursively merges source into target.
   * Arrays are replaced wholesale; plain objects are merged deeply.
   */
  private deepMerge(target: any, source: any): any {
    const result = { ...target };

    for (const key in source) {
      if (
        source[key] instanceof Object &&
        !Array.isArray(source[key]) &&
        key in target &&
        target[key] instanceof Object &&
        !Array.isArray(target[key])
      ) {
        result[key] = this.deepMerge(target[key], source[key]);
      } else {
        result[key] = source[key];
      }
    }

    return result;
  }

  /**
   * Overrides configuration values with environment variables when present.
   * (Requirements 11.1, 11.2)
   */
  private applyEnvironmentVariables(config: FrameworkConfig): FrameworkConfig {
    // Credential overrides
    if (process.env.TEST_EMAIL_USERNAME) {
      config.credentials.email.username = process.env.TEST_EMAIL_USERNAME;
    }
    if (process.env.TEST_EMAIL_PASSWORD) {
      config.credentials.email.password = process.env.TEST_EMAIL_PASSWORD;
    }
    if (process.env.TEST_MOBILE_NUMBER) {
      config.credentials.mobile.phoneNumber = process.env.TEST_MOBILE_NUMBER;
    }
    if (process.env.TEST_MOBILE_PASSWORD) {
      config.credentials.mobile.password = process.env.TEST_MOBILE_PASSWORD;
    }

    // Parallel execution overrides
    if (process.env.MAX_INSTANCES) {
      config.parallel.maxInstances = parseInt(process.env.MAX_INSTANCES, 10);
    }

    // Retry overrides
    if (process.env.MAX_RETRIES) {
      config.retry.maxRetries = parseInt(process.env.MAX_RETRIES, 10);
    }

    return config;
  }

  // ---------------------------------------------------------------------------
  // Public accessors
  // ---------------------------------------------------------------------------

  /**
   * Returns a shallow copy of the full framework configuration.
   */
  public getConfig(): FrameworkConfig {
    return { ...this.config };
  }

  /**
   * Returns a deep copy of the credentials to prevent external mutation.
   * (Requirements 11.1, 11.2)
   */
  public getCredentials(): TestCredentials {
    return JSON.parse(JSON.stringify(this.config.credentials)) as TestCredentials;
  }

  /**
   * Returns a shallow copy of the device capabilities.
   */
  public getDeviceCapabilities(): DeviceCapabilities {
    return { ...this.config.device };
  }

  /**
   * Returns a shallow copy of the Appium server configuration.
   */
  public getAppiumConfig(): AppiumConfig {
    return { ...this.config.appium };
  }

  // ---------------------------------------------------------------------------
  // Credential masking
  // ---------------------------------------------------------------------------

  /**
   * Replaces any credential values found in `text` with redacted placeholders.
   * Prevents sensitive data from appearing in log output.
   * (Requirement 11.5)
   */
  public maskCredentials(text: string): string {
    const credentials = this.config.credentials;
    let masked = text;

    // Mask email credentials
    if (credentials.email.username) {
      const escapedUsername = credentials.email.username.replace(/[+@.]/g, '\\$&');
      masked = masked.replace(
        new RegExp(escapedUsername, 'g'),
        '***EMAIL_REDACTED***'
      );
    }
    if (credentials.email.password) {
      const escapedEmailPassword = credentials.email.password.replace(/[+@.]/g, '\\$&');
      masked = masked.replace(
        new RegExp(escapedEmailPassword, 'g'),
        '***PASSWORD_REDACTED***'
      );
    }

    // Mask mobile credentials
    if (credentials.mobile.phoneNumber) {
      const escapedPhone = credentials.mobile.phoneNumber.replace(/[()\-\s]/g, '\\$&');
      masked = masked.replace(
        new RegExp(escapedPhone, 'g'),
        '***PHONE_REDACTED***'
      );
    }
    if (credentials.mobile.password) {
      const escapedMobilePassword = credentials.mobile.password.replace(/[+@.]/g, '\\$&');
      masked = masked.replace(
        new RegExp(escapedMobilePassword, 'g'),
        '***PASSWORD_REDACTED***'
      );
    }

    return masked;
  }
}
