// src/driver/DriverManager.ts

import { remote, RemoteOptions } from 'webdriverio';
import { ConfigurationManager } from '../config/ConfigurationManager';
import { TestSession, DriverOptions } from './types';
import { DeviceCapabilities } from '../config/types';

/**
 * Manages Appium driver lifecycle: session creation, port pool management,
 * health checks, and cleanup for both single and parallel test execution.
 *
 * Uses the singleton pattern so all components share the same session registry.
 *
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 4.8, 8.7
 */
export class DriverManager {
  private static instance: DriverManager;

  /** Active and recently terminated sessions keyed by sessionId */
  private sessions: Map<string, TestSession> = new Map();

  /** Available Appium ports not currently in use */
  private portPool: Set<number> = new Set();

  /** Base port for the first Appium server instance */
  private readonly BASE_PORT = 4723;

  private readonly config = ConfigurationManager.getInstance();

  /**
   * Placeholder logger interface.  Once Logger (Task 5.1) is available, swap
   * this object for `Logger.getInstance()`.  All call-sites use the same four
   * methods (info / debug / warn / error) so the swap is a one-liner.
   */
  private readonly logger = {
    info:  (msg: string) => console.log(`[INFO]  [DriverManager] ${msg}`),
    debug: (msg: string) => console.log(`[DEBUG] [DriverManager] ${msg}`),
    warn:  (msg: string) => console.warn(`[WARN]  [DriverManager] ${msg}`),
    error: (msg: string) => console.error(`[ERROR] [DriverManager] ${msg}`),
  };

  private constructor() {
    this.initializePortPool();
  }

  // ---------------------------------------------------------------------------
  // Singleton
  // ---------------------------------------------------------------------------

  /**
   * Returns the single shared DriverManager instance.
   * Requirement 2.1
   */
  public static getInstance(): DriverManager {
    if (!DriverManager.instance) {
      DriverManager.instance = new DriverManager();
    }
    return DriverManager.instance;
  }

  // ---------------------------------------------------------------------------
  // Port pool management
  // ---------------------------------------------------------------------------

  /**
   * Populates the port pool with one port per configured parallel instance.
   * Ports are allocated sequentially starting from BASE_PORT (4723).
   * Requirement 2.2, 4.8
   */
  private initializePortPool(): void {
    const maxInstances = this.config.getConfig().parallel.maxInstances;
    for (let i = 0; i < maxInstances; i++) {
      this.portPool.add(this.BASE_PORT + i);
    }
    this.logger.info(
      `Port pool initialised with ${maxInstances} port(s): ` +
      `${Array.from(this.portPool).join(', ')}`
    );
  }

  /**
   * Removes and returns the first available port from the pool.
   * Throws if the pool is exhausted (all sessions are active).
   * Requirement 2.2, 4.8
   */
  private allocatePort(): number {
    if (this.portPool.size === 0) {
      throw new Error(
        'No available ports in the pool — maximum parallel session limit reached'
      );
    }
    const port = Array.from(this.portPool)[0];
    this.portPool.delete(port);
    this.logger.debug(`Port ${port} allocated (${this.portPool.size} remaining)`);
    return port;
  }

  /**
   * Returns a port to the pool so subsequent sessions can reuse it.
   * Requirement 2.2, 4.8
   */
  private releasePort(port: number): void {
    this.portPool.add(port);
    this.logger.debug(`Port ${port} released (${this.portPool.size} available)`);
  }

  // ---------------------------------------------------------------------------
  // Session lifecycle
  // ---------------------------------------------------------------------------

  /**
   * Creates a new WebdriverIO remote session connected to a local Appium server.
   *
   * The caller may supply partial capability overrides; these are merged on top
   * of the capabilities defined in the framework configuration.
   *
   * Requirements: 2.3, 2.4
   */
  public async createSession(
    capabilities?: Partial<DeviceCapabilities>
  ): Promise<TestSession> {
    const port = this.allocatePort();

    try {
      const appiumConfig = this.config.getAppiumConfig();
      const deviceCaps: DeviceCapabilities = {
        ...this.config.getDeviceCapabilities(),
        ...capabilities,
      };

      this.logger.info(`Creating session on port ${port} for device: ${deviceCaps.deviceName}`);

      const options: RemoteOptions = {
        protocol: 'http',
        hostname: appiumConfig.host,
        port,
        path: appiumConfig.path,
        logLevel: appiumConfig.logLevel as 'info' | 'debug' | 'error' | 'warn',
        capabilities: deviceCaps as WebdriverIO.Capabilities,
      };

      const driver = await remote(options);

      const sessionId = `session-${Date.now()}-${port}`;
      const session: TestSession = {
        sessionId,
        driver,
        deviceInfo: deviceCaps,
        port,
        startTime: new Date(),
        status: 'active',
      };

      this.sessions.set(sessionId, session);
      this.logger.info(`Session created: ${sessionId}`);

      return session;
    } catch (error: any) {
      // Port was allocated but session creation failed — return it to the pool.
      this.releasePort(port);
      const message = error?.message ?? String(error);
      this.logger.error(`Failed to create session on port ${port}: ${message}`);
      throw new Error(`Session initialisation failed: ${message}`);
    }
  }

  /**
   * Terminates the specified session, deletes the Appium session, and returns
   * the port to the pool.
   *
   * Requirements: 2.5, 2.6
   */
  public async terminateSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);

    if (!session) {
      this.logger.warn(`terminateSession: session '${sessionId}' not found — skipping`);
      return;
    }

    try {
      this.logger.info(`Terminating session: ${sessionId}`);

      if (session.driver) {
        await session.driver.deleteSession();
      }
    } catch (error: any) {
      // Log but do not re-throw — we still want to release the port and remove
      // the session from the registry even if the driver call fails.
      const message = error?.message ?? String(error);
      this.logger.error(`Error while deleting driver session ${sessionId}: ${message}`);
    } finally {
      session.status = 'terminated';
      this.releasePort(session.port);
      this.sessions.delete(sessionId);
      this.logger.info(`Session terminated and resources released: ${sessionId}`);
    }
  }

  // ---------------------------------------------------------------------------
  // Session retrieval
  // ---------------------------------------------------------------------------

  /**
   * Returns the TestSession for the given ID, or undefined if not found.
   * Requirement 2.3
   */
  public getSession(sessionId: string): TestSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Returns all sessions whose status is 'active'.
   * Requirement 2.3
   */
  public getAllSessions(): TestSession[] {
    return Array.from(this.sessions.values()).filter(
      (s) => s.status === 'active'
    );
  }

  // ---------------------------------------------------------------------------
  // Bulk operations
  // ---------------------------------------------------------------------------

  /**
   * Terminates every currently tracked session sequentially.
   * Requirement 2.7
   */
  public async terminateAllSessions(): Promise<void> {
    const sessionIds = Array.from(this.sessions.keys());

    if (sessionIds.length === 0) {
      this.logger.info('terminateAllSessions: no sessions to terminate');
      return;
    }

    this.logger.info(`Terminating ${sessionIds.length} session(s)…`);

    for (const sessionId of sessionIds) {
      await this.terminateSession(sessionId);
    }

    this.logger.info('All sessions terminated');
  }

  // ---------------------------------------------------------------------------
  // Health checking
  // ---------------------------------------------------------------------------

  /**
   * Validates that a session is still responsive by issuing a lightweight
   * driver command within the given timeout.
   *
   * Returns true when the session responds in time; returns false (and
   * terminates the session) when it times out or is not active.
   *
   * Requirements: 8.7
   */
  public async checkSessionHealth(
    sessionId: string,
    timeoutMs: number = 5000
  ): Promise<boolean> {
    const session = this.sessions.get(sessionId);

    if (!session || session.status !== 'active') {
      this.logger.warn(
        `checkSessionHealth: session '${sessionId}' is not active — reporting unhealthy`
      );
      return false;
    }

    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error(`Session health check timed out after ${timeoutMs}ms`)),
          timeoutMs
        )
      );

      // getUrl() is a cheap command that works on mobile sessions too.
      const healthCheck = session.driver.getUrl();

      await Promise.race([healthCheck, timeoutPromise]);

      this.logger.debug(`Session ${sessionId} is healthy`);
      return true;
    } catch (error: any) {
      const message = error?.message ?? String(error);
      this.logger.error(`Session ${sessionId} is unresponsive: ${message}`);

      // Auto-terminate the dead session so its port can be reused.
      await this.terminateSession(sessionId);
      return false;
    }
  }
}
