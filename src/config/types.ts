// src/config/types.ts

export interface DeviceCapabilities {
  platformName: string;
  platformVersion: string;
  deviceName: string;
  app?: string;
  appPackage: string;
  appActivity: string;
  automationName: string;
  newCommandTimeout: number;
  udid?: string;
}

export interface AppiumConfig {
  host: string;
  port: number;
  path: string;
  logLevel: 'info' | 'debug' | 'error' | 'warn';
}

export interface TestCredentials {
  email: {
    username: string;
    password: string;
  };
  mobile: {
    phoneNumber: string;
    password: string;
  };
}

export interface ParallelConfig {
  maxInstances: number;
  devicePool: DeviceCapabilities[];
}

export interface RetryConfig {
  maxRetries: number;
  retryDelay: number; // milliseconds
}

export interface ReportingConfig {
  allure: {
    outputDir: string;
    clean: boolean;
  };
  screenshots: {
    enabled: boolean;
    path: string;
  };
  logs: {
    path: string;
    level: 'info' | 'debug' | 'error' | 'warn';
  };
}

export interface FrameworkConfig {
  environment: 'dev' | 'staging' | 'prod';
  appium: AppiumConfig;
  device: DeviceCapabilities;
  credentials: TestCredentials;
  parallel: ParallelConfig;
  retry: RetryConfig;
  reporting: ReportingConfig;
  timeouts: {
    implicit: number;
    explicit: number;
    pageLoad: number;
  };
}
