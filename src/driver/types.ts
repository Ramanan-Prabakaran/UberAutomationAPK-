// src/driver/types.ts

import { DeviceCapabilities } from '../config/types';

/**
 * Represents an active Appium test session.
 * Each session is tied to a specific device/emulator and Appium port.
 * Requirements: 2.1, 2.3
 */
export interface TestSession {
  /** Unique identifier for this session */
  sessionId: string;
  /** The WebdriverIO browser/driver instance */
  driver: WebdriverIO.Browser;
  /** Device capabilities used to create this session */
  deviceInfo: DeviceCapabilities;
  /** The Appium server port this session is connected to */
  port: number;
  /** Timestamp when this session was created */
  startTime: Date;
  /** Current session status */
  status: 'active' | 'idle' | 'terminated';
}

/**
 * Options passed to the driver factory when creating a new session.
 */
export interface DriverOptions {
  /** Device capabilities for Appium session creation */
  capabilities: DeviceCapabilities;
  /** Appium server port to connect to */
  port: number;
}
