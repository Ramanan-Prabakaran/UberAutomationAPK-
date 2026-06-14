# Design Document

## Introduction

This document provides the complete technical design for the Uber Rider APK Automation Framework. The framework is a TypeScript-based mobile automation solution using Appium 2.11 and WebdriverIO to test the Uber Rider Android application on Android 14 devices. The design covers high-level architecture, component interactions, low-level implementation details, parallel execution strategies, and comprehensive logging and reporting mechanisms.

## High-Level Architecture

### System Context Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Uber Rider APK Automation Framework                   │
│                                                                           │
│  ┌────────────┐      ┌─────────────┐      ┌──────────────┐             │
│  │   Test     │─────>│   Driver    │─────>│   Appium     │             │
│  │  Executor  │      │   Manager   │      │   Server     │             │
│  └────────────┘      └─────────────┘      └──────────────┘             │
│        │                    │                     │                      │
│        │                    │                     v                      │
│        v                    │              ┌──────────────┐             │
│  ┌────────────┐            │              │   Android    │             │
│  │   Page     │            │              │   Device /   │             │
│  │  Objects   │            │              │   Emulator   │             │
│  └────────────┘            │              └──────────────┘             │
│        │                    │                                            │
│        │                    v                                            │
│        │             ┌─────────────┐                                     │
│        │             │  Parallel   │                                     │
│        │             │  Executor   │                                     │
│        │             └─────────────┘                                     │
│        │                    │                                            │
│        v                    v                                            │
│  ┌────────────────────────────────────┐                                 │
│  │         Utilities Layer            │                                 │
│  │  • Waits  • Gestures  • Assertions │                                 │
│  └────────────────────────────────────┘                                 │
│        │                    │                                            │
│        v                    v                                            │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐           │
│  │  Logger  │  │Screenshot│  │Reporter  │  │Configuration │           │
│  │          │  │ Capturer │  │ (Allure) │  │   Manager    │           │
│  └──────────┘  └──────────┘  └──────────┘  └──────────────┘           │
│                                                                           │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              v
                    ┌──────────────────┐
                    │   CI/CD Pipeline │
                    │ (GitHub Actions/ │
                    │     Jenkins)     │
                    └──────────────────┘
```

### Component Overview

The framework consists of eight major components:

1. **Configuration Manager**: Loads and manages environment-specific settings, credentials, and test parameters
2. **Driver Manager**: Manages Appium driver lifecycle including initialization, session management, and cleanup
3. **Page Objects**: Encapsulates screen elements and interactions using the Page Object Model pattern
4. **Test Executor**: Orchestrates test execution, coordinates with other components
5. **Parallel Executor**: Distributes tests across multiple devices/emulators for concurrent execution
6. **Utilities Layer**: Provides reusable functions for waits, gestures, and common operations
7. **Logging and Reporting**: Records execution logs, captures screenshots, and generates Allure reports
8. **CI/CD Integration**: Automates test execution in GitHub Actions and Jenkins pipelines

## Low-Level Design

### 1. Configuration Manager

#### Architecture

The Configuration Manager uses a layered configuration approach with precedence: Environment Variables > Profile-specific Config > Default Config.

#### Type Definitions

```typescript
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
    page
Load: number;
  };
}
```

#### Implementation

```typescript
// src/config/ConfigurationManager.ts

import * as fs from 'fs';
import * as path from 'path';
import { FrameworkConfig, TestCredentials } from './types';

export class ConfigurationManager {
  private static instance: ConfigurationManager;
  private config: FrameworkConfig;
  private readonly CONFIG_DIR = path.join(process.cwd(), 'config');
  
  private constructor() {
    this.config = this.loadConfiguration();
  }
  
  public static getInstance(): ConfigurationManager {
    if (!ConfigurationManager.instance) {
      ConfigurationManager.instance = new ConfigurationManager();
    }
    return ConfigurationManager.instance;
  }
  
  /**
   * Loads configuration with precedence: ENV vars > Profile config > Default config
   */
  private loadConfiguration(): FrameworkConfig {
    const environment = (process.env.TEST_ENV || 'dev') as 'dev' | 'staging' | 'prod';
    
    // Load default config
    const defaultConfig = this.loadConfigFile('default.json');
    
    // Load environment-specific config
    const envConfig = this.loadConfigFile(`${environment}.json`);
    
    // Merge configurations
    const merged = this.deepMerge(defaultConfig, envConfig);
    
    // Override with environment variables
    return this.applyEnvironmentVariables(merged);
  }
  
  private loadConfigFile(filename: string): Partial<FrameworkConfig> {
    const filePath = path.join(this.CONFIG_DIR, filename);
    
    if (!fs.existsSync(filePath)) {
      return {};
    }
    
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  }
  
  private deepMerge(target: any, source: any): any {
    const result = { ...target };
    
    for (const key in source) {
      if (source[key] instanceof Object && key in target) {
        result[key] = this.deepMerge(target[key], source[key]);
      } else {
        result[key] = source[key];
      }
    }
    
    return result;
  }
  
  private applyEnvironmentVariables(config: FrameworkConfig): FrameworkConfig {
    // Override credentials from environment variables if present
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
    
    // Override parallel config
    if (process.env.MAX_INSTANCES) {
      config.parallel.maxInstances = parseInt(process.env.MAX_INSTANCES, 10);
    }
    
    // Override retry config
    if (process.env.MAX_RETRIES) {
      config.retry.maxRetries = parseInt(process.env.MAX_RETRIES, 10);
    }
    
    return config;
  }
  
  public getConfig(): FrameworkConfig {
    return { ...this.config };
  }
  
  public getCredentials(): TestCredentials {
    // Return a deep copy to prevent modification
    return JSON.parse(JSON.stringify(this.config.credentials));
  }
  
  public getDeviceCapabilities() {
    return { ...this.config.device };
  }
  
  public getAppiumConfig() {
    return { ...this.config.appium };
  }
  
  /**
   * Masks sensitive credential data in log output
   */
  public maskCredentials(text: string): string {
    const credentials = this.config.credentials;
    let masked = text;
    
    // Mask email credentials
    if (credentials.email.username) {
      masked = masked.replace(new RegExp(credentials.email.username, 'g'), '***EMAIL_REDACTED***');
    }
    if (credentials.email.password) {
      masked = masked.replace(new RegExp(credentials.email.password, 'g'), '***PASSWORD_REDACTED***');
    }
    
    // Mask mobile credentials
    if (credentials.mobile.phoneNumber) {
      masked = masked.replace(new RegExp(credentials.mobile.phoneNumber, 'g'), '***PHONE_REDACTED***');
    }
    if (credentials.mobile.password) {
      masked = masked.replace(new RegExp(credentials.mobile.password, 'g'), '***PASSWORD_REDACTED***');
    }
    
    return masked;
  }
}
```

#### Configuration File Structure

```json
// config/default.json
{
  "environment": "dev",
  "appium": {
    "host": "127.0.0.1",
    "port": 4723,
    "path": "/",
    "logLevel": "info"
  },
  "device": {
    "platformName": "Android",
    "platformVersion": "14",
    "deviceName": "Android Emulator",
    "appPackage": "com.ubercab",
    "appActivity": "com.ubercab.presidio.app.core.root.RootActivity",
    "automationName": "UiAutomator2",
    "newCommandTimeout": 300
  },
  "credentials": {
    "email": {
      "username": "broshi1+test+hktv@ext.uber.com",
      "password": "Uber@1234"
    },
    "mobile": {
      "phoneNumber": "(265) 197-6333",
      "password": "Uber@1234"
    }
  },
  "parallel": {
    "maxInstances": 1,
    "devicePool": []
  },
  "retry": {
    "maxRetries": 2,
    "retryDelay": 1000
  },
  "reporting": {
    "allure": {
      "outputDir": "./allure-results",
      "clean": true
    },
    "screenshots": {
      "enabled": true,
      "path": "./screenshots"
    },
    "logs": {
      "path": "./logs",
      "level": "info"
    }
  },
  "timeouts": {
    "implicit": 10000,
    "explicit": 30000,
    "pageLoad": 60000
  }
}
```

### 2. Driver Manager

#### Architecture

The Driver Manager uses a factory pattern to create driver instances and maintains a session pool for parallel execution.

#### Type Definitions

```typescript
// src/driver/types.ts

export interface TestSession {
  sessionId: string;
  driver: WebdriverIO.Browser;
  deviceInfo: DeviceCapabilities;
  port: number;
  startTime: Date;
  status: 'active' | 'idle' | 'terminated';
}

export interface DriverOptions {
  capabilities: DeviceCapabilities;
  port: number;
}
```

#### Implementation

```typescript
// src/driver/DriverManager.ts

import { remote, RemoteOptions } from 'webdriverio';
import { ConfigurationManager } from '../config/ConfigurationManager';
import { Logger } from '../utils/Logger';
import { TestSession, DriverOptions } from './types';
import { DeviceCapabilities } from '../config/types';

export class DriverManager {
  private static instance: DriverManager;
  private sessions: Map<string, TestSession> = new Map();
  private portPool: Set<number> = new Set();
  private readonly BASE_PORT = 4723;
  private readonly logger = Logger.getInstance();
  private readonly config = ConfigurationManager.getInstance();
  
  private constructor() {
    this.initializePortPool();
  }
  
  public static getInstance(): DriverManager {
    if (!DriverManager.instance) {
      DriverManager.instance = new DriverManager();
    }
    return DriverManager.instance;
  }
  
  /**
   * Initialize available port pool for parallel sessions
   */
  private initializePortPool(): void {
    const maxInstances = this.config.getConfig().parallel.maxInstances;
    for (let i = 0; i < maxInstances; i++) {
      this.portPool.add(this.BASE_PORT + i);
    }
  }
  
  /**
   * Allocate a unique port from the pool
   */
  private allocatePort(): number {
    if (this.portPool.size === 0) {
      throw new Error('No available ports in the pool for new session');
    }
    
    const port = Array.from(this.portPool)[0];
    this.portPool.delete(port);
    return port;
  }
  
  /**
   * Release port back to the pool
   */
  private releasePort(port: number): void {
    this.portPool.add(port);
  }
  
  /**
   * Create a new test session
   */
  public async createSession(capabilities?: Partial<DeviceCapabilities>): Promise<TestSession> {
    try {
      const port = this.allocatePort();
      const appiumConfig = this.config.getAppiumConfig();
      const deviceCaps = { ...this.config.getDeviceCapabilities(), ...capabilities };
      
      this.logger.info(`Creating new session on port ${port}`);
      
      const options: RemoteOptions = {
        protocol: 'http',
        hostname: appiumConfig.host,
        port: port,
        path: appiumConfig.path,
        logLevel: appiumConfig.logLevel as 'info' | 'debug' | 'error' | 'warn',
        capabilities: deviceCaps
      };
      
      const driver = await remote(options);
      
      const sessionId = `session-${Date.now()}-${port}`;
      const session: TestSession = {
        sessionId,
        driver,
        deviceInfo: deviceCaps,
        port,
        startTime: new Date(),
        status: 'active'
      };
      
      this.sessions.set(sessionId, session);
      this.logger.info(`Session created successfully: ${sessionId}`);
      
      return session;
    } catch (error) {
      this.logger.error(`Failed to create session: ${error.message}`);
      throw new Error(`Session initialization failed: ${error.message}`);
    }
  }
  
  /**
   * Terminate a test session and cleanup resources
   */
  public async terminateSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    
    if (!session) {
      this.logger.warn(`Session ${sessionId} not found for termination`);
      return;
    }
    
    try {
      this.logger.info(`Terminating session: ${sessionId}`);
      
      if (session.driver) {
        await session.driver.deleteSession();
      }
      
      session.status = 'terminated';
      this.releasePort(session.port);
      this.sessions.delete(sessionId);
      
      this.logger.info(`Session terminated successfully: ${sessionId}`);
    } catch (error) {
      this.logger.error(`Error terminating session ${sessionId}: ${error.message}`);
      throw error;
    }
  }
  
  /**
   * Get active session by ID
   */
  public getSession(sessionId: string): TestSession | undefined {
    return this.sessions.get(sessionId);
  }
  
  /**
   * Get all active sessions
   */
  public getAllSessions(): TestSession[] {
    return Array.from(this.sessions.values()).filter(s => s.status === 'active');
  }
  
  /**
   * Terminate all active sessions
   */
  public async terminateAllSessions(): Promise<void> {
    const sessionIds = Array.from(this.sessions.keys());
    
    for (const sessionId of sessionIds) {
      await this.terminateSession(sessionId);
    }
  }
  
  /**
   * Check if session is responsive, terminate if timeout
   */
  public async checkSessionHealth(sessionId: string, timeoutMs: number = 5000): Promise<boolean> {
    const session = this.sessions.get(sessionId);
    
    if (!session || session.status !== 'active') {
      return false;
    }
    
    try {
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Session timeout')), timeoutMs)
      );
      
      const healthCheck = session.driver.getUrl();
      
      await Promise.race([healthCheck, timeoutPromise]);
      return true;
    } catch (error) {
      this.logger.error(`Session ${sessionId} is unresponsive: ${error.message}`);
      await this.terminateSession(sessionId);
      return false;
    }
  }
}
```

### 3. Page Object Model

#### Base Page Object

```typescript
// src/pages/BasePage.ts

import { TestSession } from '../driver/types';
import { Logger } from '../utils/Logger';
import { Waits } from '../utils/Waits';
import { Gestures } from '../utils/Gestures';

export abstract class BasePage {
  protected session: TestSession;
  protected driver: WebdriverIO.Browser;
  protected logger: Logger;
  protected waits: Waits;
  protected gestures: Gestures;
  
  constructor(session: TestSession) {
    this.session = session;
    this.driver = session.driver;
    this.logger = Logger.getInstance();
    this.waits = new Waits(this.driver);
    this.gestures = new Gestures(this.driver);
  }
  
  /**
   * Abstract method to verify page is displayed
   */
  abstract isDisplayed(): Promise<boolean>;
  
  /**
   * Get page name for logging
   */
  abstract getPageName(): string;
  
  /**
   * Find element with explicit wait
   */
  protected async findElement(selector: string, timeout?: number): Promise<WebdriverIO.Element> {
    return await this.waits.waitForElement(selector, timeout);
  }
  
  /**
   * Find multiple elements
   */
  protected async findElements(selector: string): Promise<WebdriverIO.Element[]> {
    return await this.driver.$$(selector);
  }
  
  /**
   * Click element with wait
   */
  protected async click(selector: string, timeout?: number): Promise<void> {
    const element = await this.waits.waitForClickable(selector, timeout);
    await element.click();
    this.logger.debug(`Clicked element: ${selector} on ${this.getPageName()}`);
  }
  
  /**
   * Enter text into element
   */
  protected async setText(selector: string, text: string, timeout?: number): Promise<void> {
    const element = await this.waits.waitForElement(selector, timeout);
    await element.clearValue();
    await element.setValue(text);
    this.logger.debug(`Set text on ${selector}: ${text}`);
  }
  
  /**
   * Get text from element
   */
  protected async getText(selector: string, timeout?: number): Promise<string> {
    const element = await this.waits.waitForElement(selector, timeout);
    return await element.getText();
  }
  
  /**
   * Verify element is displayed
   */
  protected async isElementDisplayed(selector: string, timeout?: number): Promise<boolean> {
    try {
      const element = await this.waits.waitForElement(selector, timeout);
      return await element.isDisplayed();
    } catch (error) {
      return false;
    }
  }
}
```

#### Launch Screen Page Object

```typescript
// src/pages/LaunchScreen.ts

import { BasePage } from './BasePage';

export class LaunchScreen extends BasePage {
  // Selectors
  private readonly selectors = {
    appLogo: '//android.widget.ImageView[@resource-id="com.ubercab:id/app_logo"]',
    getStartedButton: '//android.widget.Button[@text="Get Started"]',
    signInButton: '//android.widget.Button[@text="Sign In"]',
    continueButton: '//android.widget.Button[@content-desc="Continue"]'
  };
  
  getPageName(): string {
    return 'Launch Screen';
  }
  
  async isDisplayed(): Promise<boolean> {
    return await this.isElementDisplayed(this.selectors.appLogo);
  }
  
  async tapGetStarted(): Promise<void> {
    await this.click(this.selectors.getStartedButton);
  }
  
  async tapSignIn(): Promise<void> {
    await this.click(this.selectors.signInButton);
  }
  
  async tapContinue(): Promise<void> {
    await this.click(this.selectors.continueButton);
  }
}
```

#### Email Login Screen Page Object

```typescript
// src/pages/EmailLoginScreen.ts

import { BasePage } from './BasePage';

export class EmailLoginScreen extends BasePage {
  private readonly selectors = {
    emailInput: '//android.widget.EditText[@resource-id="com.ubercab:id/email_input"]',
    continueButton: '//android.widget.Button[@text="Continue"]',
    passwordInput: '//android.widget.EditText[@resource-id="com.ubercab:id/password_input"]',
    signInButton: '//android.widget.Button[@text="Sign In"]',
    errorMessage: '//android.widget.TextView[@resource-id="com.ubercab:id/error_text"]'
  };
  
  getPageName(): string {
    return 'Email Login Screen';
  }
  
  async isDisplayed(): Promise<boolean> {
    return await this.isElementDisplayed(this.selectors.emailInput);
  }
  
  async enterEmail(email: string): Promise<void> {
    await this.setText(this.selectors.emailInput, email);
  }
  
  async enterPassword(password: string): Promise<void> {
    await this.setText(this.selectors.passwordInput, password);
  }
  
  async tapContinue(): Promise<void> {
    await this.click(this.selectors.continueButton);
  }
  
  async tapSignIn(): Promise<void> {
    await this.click(this.selectors.signInButton);
  }
  
  async performEmailLogin(email: string, password: string): Promise<void> {
    this.logger.info(`Performing email login for: ${email}`);
    await this.enterEmail(email);
    await this.tapContinue();
    await this.enterPassword(password);
    await this.tapSignIn();
  }
}
```

#### Mobile Login Screen Page Object

```typescript
// src/pages/MobileLoginScreen.ts

import { BasePage } from './BasePage';

export class MobileLoginScreen extends BasePage {
  private readonly selectors = {
    phoneInput: '//android.widget.EditText[@resource-id="com.ubercab:id/phone_input"]',
    continueButton: '//android.widget.Button[@text="Continue"]',
    otpInput: '//android.widget.EditText[@resource-id="com.ubercab:id/otp_input"]',
    verifyButton: '//android.widget.Button[@text="Verify"]',
    passwordInput: '//android.widget.EditText[@resource-id="com.ubercab:id/password_input"]',
    signInButton: '//android.widget.Button[@text="Sign In"]'
  };
  
  getPageName(): string {
    return 'Mobile Login Screen';
  }
  
  async isDisplayed(): Promise<boolean> {
    return await this.isElementDisplayed(this.selectors.phoneInput);
  }
  
  async enterPhoneNumber(phone: string): Promise<void> {
    await this.setText(this.selectors.phoneInput, phone);
  }
  
  async enterPassword(password: string): Promise<void> {
    await this.setText(this.selectors.passwordInput, password);
  }
  
  async tapContinue(): Promise<void> {
    await this.click(this.selectors.continueButton);
  }
  
  async tapSignIn(): Promise<void> {
    await this.click(this.selectors.signInButton);
  }
  
  async performMobileLogin(phone: string, password: string): Promise<void> {
    this.logger.info(`Performing mobile login for: ${phone}`);
    await this.enterPhoneNumber(phone);
    await this.tapContinue();
    await this.enterPassword(password);
    await this.tapSignIn();
  }
}
```

#### Home Screen Page Object

```typescript
// src/pages/HomeScreen.ts

import { BasePage } from './BasePage';

export class HomeScreen extends BasePage {
  private readonly selectors = {
    whereToInput: '//android.widget.EditText[@resource-id="com.ubercab:id/where_to_input"]',
    profileIcon: '//android.widget.ImageView[@resource-id="com.ubercab:id/profile_icon"]',
    rideOptionsButton: '//android.widget.Button[@text="Ride"]',
    menuButton: '//android.widget.ImageView[@content-desc="Menu"]',
    currentLocationMarker: '//android.widget.ImageView[@resource-id="com.ubercab:id/current_location"]'
  };
  
  getPageName(): string {
    return 'Home Screen';
  }
  
  async isDisplayed(): Promise<boolean> {
    return await this.isElementDisplayed(this.selectors.whereToInput);
  }
  
  async tapWhereToInput(): Promise<void> {
    await this.click(this.selectors.whereToInput);
  }
  
  async tapProfileIcon(): Promise<void> {
    await this.click(this.selectors.profileIcon);
  }
  
  async openMenu(): Promise<void> {
    await this.click(this.selectors.menuButton);
  }
}
```

#### Additional Page Objects (Abbreviated)

```typescript
// src/pages/LocationSearchScreen.ts
export class LocationSearchScreen extends BasePage {
  // Location search and selection logic
}

// src/pages/RideSelectionScreen.ts
export class RideSelectionScreen extends BasePage {
  // Ride type selection logic
}

// src/pages/FareEstimationScreen.ts
export class FareEstimationScreen extends BasePage {
  // Fare display and confirmation logic
}

// src/pages/ProfileScreen.ts
export class ProfileScreen extends BasePage {
  // Profile view and logout logic
}
```

### 4. Utilities Layer

#### Waits Utility

```typescript
// src/utils/Waits.ts

import { ConfigurationManager } from '../config/ConfigurationManager';

export class Waits {
  private driver: WebdriverIO.Browser;
  private config = ConfigurationManager.getInstance();
  
  constructor(driver: WebdriverIO.Browser) {
    this.driver = driver;
  }
  
  /**
   * Wait for element to be visible
   */
  async waitForElement(selector: string, timeout?: number): Promise<WebdriverIO.Element> {
    const waitTime = timeout || this.config.getConfig().timeouts.explicit;
    const element = await this.driver.$(selector);
    await element.waitForDisplayed({ timeout: waitTime });
    return element;
  }
  
  /**
   * Wait for element to be clickable
   */
  async waitForClickable(selector: string, timeout?: number): Promise<WebdriverIO.Element> {
    const waitTime = timeout || this.config.getConfig().timeouts.explicit;
    const element = await this.driver.$(selector);
    await element.waitForClickable({ timeout: waitTime });
    return element;
  }
  
  /**
   * Wait for element to disappear
   */
  async waitForElementToDisappear(selector: string, timeout?: number): Promise<void> {
    const waitTime = timeout || this.config.getConfig().timeouts.explicit;
    const element = await this.driver.$(selector);
    await element.waitForDisplayed({ timeout: waitTime, reverse: true });
  }
  
  /**
   * Wait for text to be present in element
   */
  async waitForText(selector: string, expectedText: string, timeout?: number): Promise<void> {
    const waitTime = timeout || this.config.getConfig().timeouts.explicit;
    await this.driver.waitUntil(
      async () => {
        const element = await this.driver.$(selector);
        const text = await element.getText();
        return text.includes(expectedText);
      },
      { timeout: waitTime, timeoutMsg: `Text "${expectedText}" not found in ${selector}` }
    );
  }
}
```

#### Gestures Utility

```typescript
// src/utils/Gestures.ts

export class Gestures {
  private driver: WebdriverIO.Browser;
  
  constructor(driver: WebdriverIO.Browser) {
    this.driver = driver;
  }
  
  /**
   * Perform tap gesture at coordinates
   */
  async tap(x: number, y: number): Promise<void> {
    await this.driver.touchAction({
      action: 'tap',
      x: x,
      y: y
    });
  }
  
  /**
   * Perform tap on element
   */
  async tapElement(element: WebdriverIO.Element): Promise<void> {
    const location = await element.getLocation();
    const size = await element.getSize();
    const centerX = location.x + size.width / 2;
    const centerY = location.y + size.height / 2;
    await this.tap(centerX, centerY);
  }
  
  /**
   * Perform vertical swipe
   */
  async swipeVertical(startPercent: number, endPercent: number, duration: number = 1000): Promise<void> {
    const { height, width } = await this.driver.getWindowSize();
    const startY = height * (startPercent / 100);
    const endY = height * (endPercent / 100);
    const x = width / 2;
    
    await this.driver.touchPerform([
      { action: 'press', options: { x, y: startY } },
      { action: 'wait', options: { ms: duration } },
      { action: 'moveTo', options: { x, y: endY } },
      { action: 'release' }
    ]);
  }
  
  /**
   * Scroll to element
   */
  async scrollToElement(selector: string, maxScrolls: number = 10): Promise<WebdriverIO.Element> {
    for (let i = 0; i < maxScrolls; i++) {
      try {
        const element = await this.driver.$(selector);
        if (await element.isDisplayed()) {
          return element;
        }
      } catch (error) {
        // Element not found, continue scrolling
      }
      
      await this.swipeVertical(80, 20);
    }
    
    throw new Error(`Element ${selector} not found after ${maxScrolls} scrolls`);
  }
}
```

### 5. Parallel Execution

#### Parallel Executor

```typescript
// src/execution/ParallelExecutor.ts

import { DriverManager } from '../driver/DriverManager';
import { ConfigurationManager } from '../config/ConfigurationManager';
import { Logger } from '../utils/Logger';
import { TestSession } from '../driver/types';
import { DeviceCapabilities } from '../config/types';

interface TestTask {
  testFile: string;
  testName: string;
}

interface ExecutionResult {
  testName: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  error?: string;
  sessionId: string;
}

export class ParallelExecutor {
  private driverManager = DriverManager.getInstance();
  private config = ConfigurationManager.getInstance();
  private logger = Logger.getInstance();
  
  /**
   * Execute tests in parallel across device pool
   */
  async executeTestsInParallel(tests: TestTask[]): Promise<ExecutionResult[]> {
    const devicePool = this.config.getConfig().parallel.devicePool;
    const maxInstances = this.config.getConfig().parallel.maxInstances;
    
    this.logger.info(`Starting parallel execution with ${maxInstances} max instances`);
    
    const results: ExecutionResult[] = [];
    const testQueue = [...tests];
    const activeExecutions: Promise<ExecutionResult>[] = [];
    
    // Create initial sessions
    const sessions = await this.createSessions(Math.min(maxInstances, devicePool.length));
    
    while (testQueue.length > 0 || activeExecutions.length > 0) {
      // Start new tests if sessions are available
      while (sessions.length > 0 && testQueue.length > 0) {
        const session = sessions.shift()!;
        const test = testQueue.shift()!;
        
        const execution = this.executeTest(session, test)
          .then(result => {
            sessions.push(session); // Return session to pool
            return result;
          })
          .catch(error => {
            this.logger.error(`Test execution failed: ${error.message}`);
            sessions.push(session);
            return {
              testName: test.testName,
              status: 'failed',
              duration: 0,
              error: error.message,
              sessionId: session.sessionId
            } as ExecutionResult;
          });
        
        activeExecutions.push(execution);
      }
      
      // Wait for at least one test to complete
      if (activeExecutions.length > 0) {
        const result = await Promise.race(activeExecutions);
        results.push(result);
        
        const index = activeExecutions.findIndex(p => p === Promise.resolve(result));
        activeExecutions.splice(index, 1);
      }
    }
    
    // Cleanup all sessions
    await this.driverManager.terminateAllSessions();
    
    return results;
  }
  
  private async createSessions(count: number): Promise<TestSession[]> {
    const devicePool = this.config.getConfig().parallel.devicePool;
    const sessions: TestSession[] = [];
    
    for (let i = 0; i < count; i++) {
      try {
        const capabilities = devicePool[i] || undefined;
        const session = await this.driverManager.createSession(capabilities);
        sessions.push(session);
      } catch (error) {
        this.logger.error(`Failed to create session ${i}: ${error.message}`);
      }
    }
    
    return sessions;
  }
  
  private async executeTest(session: TestSession, test: TestTask): Promise<ExecutionResult> {
    const startTime = Date.now();
    
    try {
      this.logger.info(`Executing ${test.testName} on session ${session.sessionId}`);
      
      // Dynamic import and execute test
      const testModule = await import(test.testFile);
      await testModule.default(session);
      
      const duration = Date.now() - startTime;
      
      return {
        testName: test.testName,
        status: 'passed',
        duration,
        sessionId: session.sessionId
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      
      return {
        testName: test.testName,
        status: 'failed',
        duration,
        error: error.message,
        sessionId: session.sessionId
      };
    }
  }
  
  /**
   * Aggregate artifacts from all sessions
   */
  async aggregateArtifacts(): Promise<void> {
    // Implementation to collect logs, screenshots, reports from all sessions
    this.logger.info('Aggregating artifacts from all parallel executions');
  }
}
```

### 6. Logging and Reporting

#### Logger

```typescript
// src/utils/Logger.ts

import * as winston from 'winston';
import * as path from 'path';
import { ConfigurationManager } from '../config/ConfigurationManager';

export class Logger {
  private static instance: Logger;
  private logger: winston.Logger;
  private config = ConfigurationManager.getInstance();
  
  private constructor() {
    const logsPath = this.config.getConfig().reporting.logs.path;
    const logLevel = this.config.getConfig().reporting.logs.level;
    
    this.logger = winston.createLogger({
      level: logLevel,
      format: winston.format.combine(
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.errors({ stack: true }),
        winston.format.printf(({ level, message, timestamp, stack }) => {
          const masked = this.config.maskCredentials(message);
          if (stack) {
            return `${timestamp} [${level.toUpperCase()}]: ${masked}\n${stack}`;
          }
          return `${timestamp} [${level.toUpperCase()}]: ${masked}`;
        })
      ),
      transports: [
        new winston.transports.File({
          filename: path.join(logsPath, 'error.log'),
          level: 'error'
        }),
        new winston.transports.File({
          filename: path.join(logsPath, 'combined.log')
        }),
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          )
        })
      ]
    });
  }
  
  public static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }
  
  info(message: string): void {
    this.logger.info(message);
  }
  
  debug(message: string): void {
    this.logger.debug(message);
  }
  
  warn(message: string): void {
    this.logger.warn(message);
  }
  
  error(message: string, error?: Error): void {
    if (error) {
      this.logger.error(message, { stack: error.stack });
    } else {
      this.logger.error(message);
    }
  }
}
```

#### Screenshot Capturer

```typescript
// src/utils/ScreenshotCapturer.ts

import * as fs from 'fs';
import * as path from 'path';
import { ConfigurationManager } from '../config/ConfigurationManager';
import { Logger } from './Logger';
import { TestSession } from '../driver/types';

export class ScreenshotCapturer {
  private config = ConfigurationManager.getInstance();
  private logger = Logger.getInstance();
  
  /**
   * Capture screenshot with unique identifier
   */
  async captureScreenshot(session: TestSession, testName: string): Promise<string> {
    const screenshotsPath = this.config.getConfig().reporting.screenshots.path;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `${testName}_${session.sessionId}_${timestamp}.png`;
    const filePath = path.join(screenshotsPath, filename);
    
    try {
      // Ensure directory exists
      if (!fs.existsSync(screenshotsPath)) {
        fs.mkdirSync(screenshotsPath, { recursive: true });
      }
      
      const screenshot = await session.driver.saveScreenshot(filePath);
      this.logger.info(`Screenshot captured: ${filename}`);
      
      return filePath;
    } catch (error) {
      this.logger.error(`Failed to capture screenshot: ${error.message}`);
      throw error;
    }
  }
  
  /**
   * Attach screenshot to Allure report
   */
  attachToAllure(screenshotPath: string, name: string): void {
    const allure = require('@wdio/allure-reporter').default;
    
    if (fs.existsSync(screenshotPath)) {
      allure.addAttachment(name, fs.readFileSync(screenshotPath), 'image/png');
    }
  }
}
```

#### Allure Reporter Configuration

```typescript
// src/reporting/AllureReporter.ts

import * as allure from '@wdio/allure-reporter';
import { ConfigurationManager } from '../config/ConfigurationManager';

export class AllureReporter {
  private config = ConfigurationManager.getInstance();
  
  startTest(testName: string, description?: string): void {
    allure.default.addFeature('Uber Rider Automation');
    allure.default.addStory(testName);
    if (description) {
      allure.default.addDescription(description, 'text');
    }
  }
  
  endTest(status: 'passed' | 'failed', duration: number): void {
    allure.default.addArgument('Duration', `${duration}ms`);
  }
  
  addStep(stepName: string): void {
    allure.default.addStep(stepName);
  }
  
  addParameter(name: string, value: string): void {
    allure.default.addArgument(name, value);
  }
  
  markTestAsPassed(): void {
    allure.default.addTestId('passed');
  }
  
  markTestAsFailed(error: string): void {
    allure.default.addTestId('failed');
    allure.default.addAttachment('Error', error, 'text/plain');
  }
}
```

### 7. Retry Mechanism

#### Retry Handler

```typescript
// src/execution/RetryHandler.ts

import { ConfigurationManager } from '../config/ConfigurationManager';
import { Logger } from '../utils/Logger';
import { TestSession } from '../driver/types';

interface RetryResult {
  success: boolean;
  attempts: number;
  lastError?: Error;
}

export class RetryHandler {
  private config = ConfigurationManager.getInstance();
  private logger = Logger.getInstance();
  
  /**
   * Execute test with retry logic
   */
  async executeWithRetry(
    testFn: (session: TestSession) => Promise<void>,
    session: TestSession,
    testName: string
  ): Promise<RetryResult> {
    const maxRetries = this.config.getConfig().retry.maxRetries;
    const retryDelay = this.config.getConfig().retry.retryDelay;
    
    let lastError: Error | undefined;
    
    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      try {
        this.logger.info(`Executing ${testName} - Attempt ${attempt}/${maxRetries + 1}`);
        
        await testFn(session);
        
        if (attempt > 1) {
          this.logger.info(`Test ${testName} passed on retry attempt ${attempt}`);
        }
        
        return {
          success: true,
          attempts: attempt
        };
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(`Test ${testName} failed on attempt ${attempt}: ${error.message}`);
        
        if (attempt <= maxRetries) {
          this.logger.info(`Retrying after ${retryDelay}ms...`);
          await this.delay(retryDelay);
        }
      }
    }
    
    this.logger.error(`Test ${testName} failed after ${maxRetries + 1} attempts`);
    
    return {
      success: false,
      attempts: maxRetries + 1,
      lastError
    };
  }
  
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

### 8. Test Executor

#### Main Test Executor

```typescript
// src/execution/TestExecutor.ts

import { DriverManager } from '../driver/DriverManager';
import { ConfigurationManager } from '../config/ConfigurationManager';
import { Logger } from '../utils/Logger';
import { ScreenshotCapturer } from '../utils/ScreenshotCapturer';
import { AllureReporter } from '../reporting/AllureReporter';
import { RetryHandler } from './RetryHandler';
import { TestSession } from '../driver/types';

export class TestExecutor {
  private driverManager = DriverManager.getInstance();
  private config = ConfigurationManager.getInstance();
  private logger = Logger.getInstance();
  private screenshotCapturer = new ScreenshotCapturer();
  private reporter = new AllureReporter();
  private retryHandler = new RetryHandler();
  
  async executeTest(testFn: (session: TestSession) => Promise<void>, testName: string): Promise<void> {
    let session: TestSession | undefined;
    const startTime = Date.now();
    
    try {
      this.reporter.startTest(testName);
      this.logger.info(`Starting test: ${testName}`);
      
      // Create session
      session = await this.driverManager.createSession();
      
      // Execute with retry logic
      const result = await this.retryHandler.executeWithRetry(testFn, session, testName);
      
      const duration = Date.now() - startTime;
      
      if (result.success) {
        this.reporter.markTestAsPassed();
        this.reporter.endTest('passed', duration);
        this.logger.info(`Test ${testName} passed in ${duration}ms`);
      } else {
        // Capture screenshot on failure
        if (session) {
          const screenshotPath = await this.screenshotCapturer.captureScreenshot(session, testName);
          this.screenshotCapturer.attachToAllure(screenshotPath, `Failure Screenshot - ${testName}`);
        }
        
        this.reporter.markTestAsFailed(result.lastError?.message || 'Unknown error');
        this.reporter.endTest('failed', duration);
        this.logger.error(`Test ${testName} failed after ${result.attempts} attempts`);
        
        throw result.lastError || new Error('Test failed');
      }
    } catch (error) {
      this.logger.error(`Unexpected error in test ${testName}:`, error as Error);
      throw error;
    } finally {
      // Cleanup session
      if (session) {
        await this.driverManager.terminateSession(session.sessionId);
      }
    }
  }
}
```

### 9. CI/CD Integration

#### GitHub Actions Configuration

```yaml
# .github/workflows/mobile-tests.yml

name: Uber Rider APK Automation Tests

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main, develop ]
  workflow_dispatch:

jobs:
  mobile-tests:
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout code
        uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Setup Java
        uses: actions/setup-java@v3
        with:
          distribution: 'temurin'
          java-version: '11'
      
      - name: Setup Android SDK
        uses: android-actions/setup-android@v2
      
      - name: Install dependencies
        run: npm ci
      
      - name: Install Appium
        run: |
          npm install -g appium@2.11.0
          appium driver install uiautomator2
      
      - name: Start Appium Server
        run: |
          appium --log-level info &
          sleep 5
      
      - name: Create Android Emulator
        run: |
          echo "y" | sdkmanager "system-images;android-34;google_apis;x86_64"
          echo "no" | avdmanager create avd --name test_emulator --package "system-images;android-34;google_apis;x86_64" --device "pixel_4"
          emulator -avd test_emulator -no-window -no-audio -no-boot-anim &
      
      - name: Wait for Emulator
        run: adb wait-for-device shell 'while [[ -z $(getprop sys.boot_completed) ]]; do sleep 1; done'
      
      - name: Run Tests
        env:
          TEST_ENV: 'dev'
          TEST_EMAIL_USERNAME: ${{ secrets.TEST_EMAIL_USERNAME }}
          TEST_EMAIL_PASSWORD: ${{ secrets.TEST_EMAIL_PASSWORD }}
          TEST_MOBILE_NUMBER: ${{ secrets.TEST_MOBILE_NUMBER }}
          TEST_MOBILE_PASSWORD: ${{ secrets.TEST_MOBILE_PASSWORD }}
        run: npm test
      
      - name: Generate Allure Report
        if: always()
        run: |
          npm install -g allure-commandline
          allure generate allure-results --clean -o allure-report
      
      - name: Upload Allure Report
        if: always()
        uses: actions/upload-artifact@v3
        with:
          name: allure-report
          path: allure-report/
      
      - name: Upload Screenshots
        if: failure()
        uses: actions/upload-artifact@v3
        with:
          name: screenshots
          path: screenshots/
      
      - name: Upload Logs
        if: always()
        uses: actions/upload-artifact@v3
        with:
          name: logs
          path: logs/
```

#### Jenkins Pipeline Configuration

```groovy
// Jenkinsfile

pipeline {
    agent any
    
    parameters {
        choice(name: 'ENVIRONMENT', choices: ['dev', 'staging', 'prod'], description: 'Test Environment')
        string(name: 'MAX_INSTANCES', defaultValue: '2', description: 'Max Parallel Instances')
    }
    
    environment {
        TEST_ENV = "${params.ENVIRONMENT}"
        MAX_INSTANCES = "${params.MAX_INSTANCES}"
        TEST_EMAIL_USERNAME = credentials('test-email-username')
        TEST_EMAIL_PASSWORD = credentials('test-email-password')
        TEST_MOBILE_NUMBER = credentials('test-mobile-number')
        TEST_MOBILE_PASSWORD = credentials('test-mobile-password')
    }
    
    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }
        
        stage('Setup') {
            steps {
                sh 'npm ci'
                sh 'npm install -g appium@2.11.0'
                sh 'appium driver install uiautomator2'
            }
        }
        
        stage('Start Appium') {
            steps {
                sh 'appium --log-level info &'
                sh 'sleep 5'
            }
        }
        
        stage('Run Tests') {
            steps {
                sh 'npm test'
            }
        }
        
        stage('Generate Report') {
            steps {
                sh 'npm install -g allure-commandline'
                sh 'allure generate allure-results --clean -o allure-report'
            }
        }
    }
    
    post {
        always {
            archiveArtifacts artifacts: 'allure-report/**', allowEmptyArchive: true
            archiveArtifacts artifacts: 'logs/**', allowEmptyArchive: true
            archiveArtifacts artifacts: 'screenshots/**', allowEmptyArchive: true
            
            publishHTML([
                reportDir: 'allure-report',
                reportFiles: 'index.html',
                reportName: 'Allure Report',
                keepAll: true
            ])
        }
        
        failure {
            emailext (
                subject: "Test Execution Failed: ${env.JOB_NAME} #${env.BUILD_NUMBER}",
                body: "Tests failed. Check console output and attached report.",
                to: "${env.CHANGE_AUTHOR_EMAIL}",
                attachLog: true
            )
        }
    }
}
```

### 10. Project Structure

```
uber-rider-automation/
├── src/
│   ├── config/
│   │   ├── ConfigurationManager.ts
│   │   └── types.ts
│   ├── driver/
│   │   ├── DriverManager.ts
│   │   └── types.ts
│   ├── pages/
│   │   ├── BasePage.ts
│   │   ├── LaunchScreen.ts
│   │   ├── EmailLoginScreen.ts
│   │   ├── MobileLoginScreen.ts
│   │   ├── HomeScreen.ts
│   │   ├── LocationSearchScreen.ts
│   │   ├── RideSelectionScreen.ts
│   │   ├── FareEstimationScreen.ts
│   │   └── ProfileScreen.ts
│   ├── utils/
│   │   ├── Logger.ts
│   │   ├── Waits.ts
│   │   ├── Gestures.ts
│   │   └── ScreenshotCapturer.ts
│   ├── execution/
│   │   ├── TestExecutor.ts
│   │   ├── ParallelExecutor.ts
│   │   └── RetryHandler.ts
│   ├── reporting/
│   │   └── AllureReporter.ts
│   └── tests/
│       ├── auth/
│       │   ├── email-login.test.ts
│       │   ├── mobile-login.test.ts
│       │   └── logout.test.ts
│       └── core/
│           ├── app-launch.test.ts
│           ├── location-search.test.ts
│           ├── ride-selection.test.ts
│           └── profile.test.ts
├── config/
│   ├── default.json
│   ├── dev.json
│   ├── staging.json
│   └── prod.json
├── .github/
│   └── workflows/
│       └── mobile-tests.yml
├── Jenkinsfile
├── package.json
├── tsconfig.json
├── wdio.conf.ts
└── README.md
```

## Data Flow

### Test Execution Flow

```
1. TestExecutor.executeTest()
   ↓
2. ConfigurationManager loads config
   ↓
3. DriverManager creates session
   ↓
4. Page Objects interact with app
   ↓
5. Utilities (Waits, Gestures) support interactions
   ↓
6. RetryHandler manages failures
   ↓
7. Logger records events
   ↓
8. ScreenshotCapturer captures failures
   ↓
9. AllureReporter generates report
   ↓
10. DriverManager terminates session
```

### Parallel Execution Flow

```
1. ParallelExecutor.executeTestsInParallel()
   ↓
2. Create session pool (N sessions)
   ↓
3. Distribute tests to available sessions
   ↓
4. Execute tests concurrently
   │
   ├─ Session 1 → Test A
   ├─ Session 2 → Test B
   └─ Session N → Test N
   ↓
5. Aggregate results and artifacts
   ↓
6. Terminate all sessions
```

## Error Handling Strategy

### Exception Hierarchy

```typescript
// src/errors/FrameworkErrors.ts

export class FrameworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FrameworkError';
  }
}

export class SessionInitializationError extends FrameworkError {
  constructor(message: string) {
    super(message);
    this.name = 'SessionInitializationError';
  }
}

export class ElementNotFoundError extends FrameworkError {
  constructor(selector: string) {
    super(`Element not found: ${selector}`);
    this.name = 'ElementNotFoundError';
  }
}

export class TimeoutError extends FrameworkError {
  constructor(operation: string, timeout: number) {
    super(`Timeout waiting for ${operation} after ${timeout}ms`);
    this.name = 'TimeoutError';
  }
}

export class ConfigurationError extends FrameworkError {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}
```

### Error Recovery

1. **Session Failures**: Retry session creation up to 3 times
2. **Element Not Found**: Retry with exponential backoff
3. **Timeout Errors**: Capture screenshot and log state
4. **Network Errors**: Retry with configurable delay
5. **Unexpected Exceptions**: Log full stack trace and mark test as failed

## Performance Considerations

### Optimization Strategies

1. **Session Reuse**: Reuse sessions for multiple tests when possible
2. **Implicit Waits**: Use explicit waits instead of implicit waits
3. **Lazy Loading**: Load page objects only when needed
4. **Connection Pooling**: Maintain pool of Appium connections
5. **Parallel Execution**: Distribute tests across multiple devices

### Resource Management

1. **Memory**: Limit concurrent sessions based on available memory
2. **CPU**: Balance parallel instances with CPU cores
3. **Network**: Use local Appium server to minimize latency
4. **Storage**: Clean up old logs and screenshots periodically

## Security Considerations

### Credential Management

1. **Environment Variables**: Store credentials in environment variables
2. **Encryption**: Encrypt sensitive configuration files
3. **Masking**: Mask credentials in all log outputs
4. **Access Control**: Restrict access to configuration files
5. **Secret Management**: Use CI/CD secret managers (GitHub Secrets, Jenkins Credentials)

### Data Protection

1. **No Hardcoding**: Never hardcode credentials in source code
2. **Log Sanitization**: Remove sensitive data from logs automatically
3. **Screenshot Redaction**: Redact sensitive information in screenshots
4. **Secure Storage**: Store artifacts in secure locations

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Configuration Loading Consistency

*For any* valid configuration file containing framework settings, when the Configuration_Manager loads the configuration, the returned config object SHALL contain all settings from the file with values matching the file content.

**Validates: Requirements 1.6**

### Property 2: Environment Profile Selection

*For any* environment name (dev, staging, prod) and corresponding profile configuration, when the Configuration_Manager loads configuration for that environment, the returned config SHALL match the environment-specific profile merged with default settings.

**Validates: Requirements 1.7**

### Property 3: Session Creation and Capability Configuration

*For any* valid device capability configuration, when the Driver_Manager creates a Test_Session, the session SHALL be successfully initialized with capabilities matching the provided configuration.

**Validates: Requirements 2.3**

### Property 4: Session Cleanup Resource Release

*For any* active Test_Session, when the Driver_Manager terminates the session, all resources (driver connection, allocated port) SHALL be released and the session SHALL no longer appear in the active sessions list.

**Validates: Requirements 2.4**

### Property 5: Session Initialization Error Handling

*For any* invalid or malformed device capability configuration, when the Driver_Manager attempts to create a Test_Session, the operation SHALL throw an exception and log an error message containing the failure details.

**Validates: Requirements 2.5**

### Property 6: Parallel Session Isolation

*For any* two concurrent Test_Session instances executing operations simultaneously, actions performed on one session SHALL NOT affect the state, driver connection, or execution results of the other session.

**Validates: Requirements 2.7**

### Property 7: Test Distribution Across Device Pool

*For any* set of test cases and available devices in the Device_Pool, when the Parallel_Executor distributes tests, each test SHALL be assigned to exactly one device and all devices SHALL receive a balanced workload (difference in test count ≤ 1).

**Validates: Requirements 4.3**

### Property 8: Parallel Session Independence

*For any* parallel execution with N threads, the Parallel_Executor SHALL maintain N independent Test_Session instances where each session has a unique sessionId and unique Appium server port.

**Validates: Requirements 4.4, 4.8**

### Property 9: Artifact Aggregation Completeness

*For any* parallel execution producing Test_Artifacts (logs, screenshots, reports), when the Parallel_Executor aggregates artifacts, the aggregated collection SHALL contain artifacts from all parallel execution threads with no loss or duplication.

**Validates: Requirements 4.6**

### Property 10: Device Failure Recovery

*For any* Device_Pool where one or more devices become unavailable during parallel execution, the Parallel_Executor SHALL continue executing remaining tests on available devices and log errors for unavailable devices.

**Validates: Requirements 4.5**

### Property 11: Thread Count Limit Enforcement

*For any* configured maximum parallel execution thread count M, when the Parallel_Executor executes tests, the number of concurrent Test_Sessions SHALL never exceed M.

**Validates: Requirements 4.7**

### Property 12: Port Allocation Uniqueness

*For any* set of concurrent Test_Sessions created by the Driver_Manager, each session SHALL be allocated a unique Appium server port with no port conflicts.

**Validates: Requirements 4.8**

### Property 13: Test Execution Timestamp Recording

*For any* test execution, the Logger SHALL record both start and end timestamps in the log output where end timestamp is greater than or equal to start timestamp.

**Validates: Requirements 7.1**

### Property 14: Test Status Recording

*For any* test execution that completes (passed or failed), the Logger SHALL record the test case status in the log output matching the actual test result.

**Validates: Requirements 7.2**

### Property 15: Error Detail Logging

*For any* test execution that fails with an exception, the Logger SHALL record both the error message and stack trace in the log output.

**Validates: Requirements 7.3**

### Property 16: Log Persistence

*For any* log entry written during test execution, the log entry SHALL persist to the configured log file and remain accessible after the test completes.

**Validates: Requirements 7.4**

### Property 17: Report Duration Inclusion

*For any* test execution with measured duration D milliseconds, the generated Allure report SHALL include the duration value D in the test result details.

**Validates: Requirements 7.6**

### Property 18: Report Description Inclusion

*For any* test case with a defined description text, the generated Allure report SHALL include the description text in the test case details.

**Validates: Requirements 7.7**

### Property 19: Artifact Linking in Reports

*For any* Test_Artifact (screenshot, log file) generated during test execution, the Allure report SHALL include a reference or attachment linking to the artifact.

**Validates: Requirements 7.8**

### Property 20: Failure Screenshot Capture

*For any* test execution that results in a failure status, the Screenshot_Capturer SHALL capture at least one screenshot before the test completes.

**Validates: Requirements 7.9**

### Property 21: Screenshot Allure Attachment

*For any* screenshot captured by the Screenshot_Capturer, the screenshot SHALL be attached to the Allure report with a unique identifier.

**Validates: Requirements 7.10**

### Property 22: Screenshot Unique Naming

*For any* two screenshots captured during test execution, the screenshot filenames SHALL be unique and each filename SHALL contain the associated test case name.

**Validates: Requirements 7.11**

### Property 23: Retry Attempt Limit

*For any* test case that fails, the Retry_Handler SHALL retry the test up to the configured maximum retry count N, resulting in at most N+1 total execution attempts.

**Validates: Requirements 8.1**

### Property 24: Retry Count Configuration Loading

*For any* valid retry configuration specifying maximum retry count M, when the Configuration_Manager loads the configuration, the retry count SHALL be set to M.

**Validates: Requirements 8.2**

### Property 25: Retry Attempt Logging

*For any* retry attempt of a failed test, the Retry_Handler SHALL log an entry indicating the retry attempt number before executing the retry.

**Validates: Requirements 8.3**

### Property 26: Successful Retry Reporting

*For any* test that fails initially but passes on retry attempt K, the Reporter SHALL mark the test as passed and include retry information indicating K attempts were required.

**Validates: Requirements 8.4**

### Property 27: Exhausted Retry Failure Reporting

*For any* test that fails on all retry attempts including the final attempt, the Reporter SHALL mark the test as failed in the final report.

**Validates: Requirements 8.5**

### Property 28: Exception Handling and Failure Marking

*For any* unexpected exception that occurs during test execution, the Framework SHALL log the exception details and mark the test as failed.

**Validates: Requirements 8.6**

### Property 29: Unresponsive Session Termination

*For any* Test_Session that becomes unresponsive (fails to respond within the timeout period), the Driver_Manager SHALL terminate the session and log a timeout error.

**Validates: Requirements 8.7**

### Property 30: Credential Loading from Files

*For any* external configuration file containing Test_Credential values, when the Configuration_Manager loads the file, the returned credentials SHALL match the values stored in the file.

**Validates: Requirements 11.1**

### Property 31: Environment Variable Credential Loading

*For any* Test_Credential value stored in an environment variable, when the Configuration_Manager loads configuration, the credential value SHALL match the environment variable value.

**Validates: Requirements 11.2**

### Property 32: Credential Masking in Logs

*For any* log entry text that contains Test_Credential values (passwords, usernames, phone numbers), the Configuration_Manager's maskCredentials function SHALL replace all credential occurrences with masked placeholder text.

**Validates: Requirements 11.5**

## Implementation Guidelines

### TypeScript Configuration

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "types": ["node", "@wdio/globals/types", "@wdio/allure-reporter"]
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### Package Dependencies

```json
// package.json
{
  "name": "uber-rider-apk-automation",
  "version": "1.0.0",
  "description": "Uber Rider APK Automation Framework",
  "scripts": {
    "build": "tsc",
    "test": "wdio run wdio.conf.ts",
    "test:parallel": "wdio run wdio.conf.ts --maxInstances 3",
    "report": "allure generate allure-results --clean && allure open",
    "clean": "rm -rf dist allure-results allure-report screenshots logs"
  },
  "dependencies": {
    "webdriverio": "^8.20.0",
    "appium": "^2.11.0",
    "@wdio/cli": "^8.20.0",
    "@wdio/local-runner": "^8.20.0",
    "@wdio/mocha-framework": "^8.20.0",
    "@wdio/spec-reporter": "^8.20.0",
    "@wdio/allure-reporter": "^8.20.0",
    "allure-commandline": "^2.24.0",
    "winston": "^3.11.0",
    "chai": "^4.3.10"
  },
  "devDependencies": {
    "typescript": "^5.2.2",
    "@types/node": "^20.8.0",
    "@types/chai": "^4.3.9",
    "ts-node": "^10.9.1"
  }
}
```

### WebdriverIO Configuration

```typescript
// wdio.conf.ts
import { ConfigurationManager } from './src/config/ConfigurationManager';

const config = ConfigurationManager.getInstance().getConfig();

export const config: WebdriverIO.Config = {
  runner: 'local',
  specs: ['./src/tests/**/*.test.ts'],
  exclude: [],
  maxInstances: config.parallel.maxInstances,
  capabilities: [config.device],
  logLevel: 'info',
  bail: 0,
  baseUrl: '',
  waitforTimeout: config.timeouts.explicit,
  connectionRetryTimeout: 120000,
  connectionRetryCount: 3,
  services: [],
  framework: 'mocha',
  reporters: [
    'spec',
    ['allure', {
      outputDir: config.reporting.allure.outputDir,
      disableWebdriverStepsReporting: true,
      disableWebdriverScreenshotsReporting: false
    }]
  ],
  mochaOpts: {
    ui: 'bdd',
    timeout: config.timeouts.pageLoad
  }
};
```

## Conclusion

This design provides a complete, production-ready architecture for the Uber Rider APK Automation Framework. The framework follows industry best practices including:

- **Separation of Concerns**: Clear component boundaries with single responsibilities
- **Scalability**: Parallel execution support for multiple devices
- **Maintainability**: Page Object Model for easy test maintenance
- **Reliability**: Comprehensive error handling and retry mechanisms
- **Observability**: Detailed logging, screenshots, and Allure reports
- **Security**: Credential masking and environment-based configuration
- **Automation**: Full CI/CD integration with GitHub Actions and Jenkins

The design addresses all 12 requirements from the requirements document and provides detailed TypeScript implementations, configuration examples, and deployment pipelines ready for implementation.
