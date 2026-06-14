// src/utils/Waits.ts

import { ConfigurationManager } from '../config/ConfigurationManager';

/**
 * Utility class providing explicit wait strategies for mobile automation.
 * All wait timeouts default to the explicit timeout from ConfigurationManager
 * unless overridden by the caller.
 *
 * Requirements: 9.1, 9.2
 */
export class Waits {
  private driver: WebdriverIO.Browser;
  private config = ConfigurationManager.getInstance();

  constructor(driver: WebdriverIO.Browser) {
    this.driver = driver;
  }

  /**
   * Wait for an element to be visible on screen.
   * Returns the element once it is displayed.
   * (Requirement 9.1)
   */
  async waitForElement(selector: string, timeout?: number): Promise<WebdriverIO.Element> {
    const waitTime = timeout || this.config.getConfig().timeouts.explicit;
    const element = await this.driver.$(selector);
    await element.waitForDisplayed({ timeout: waitTime });
    return element;
  }

  /**
   * Wait for an element to be both visible and interactable.
   * Returns the element once it is clickable.
   * (Requirement 9.1)
   */
  async waitForClickable(selector: string, timeout?: number): Promise<WebdriverIO.Element> {
    const waitTime = timeout || this.config.getConfig().timeouts.explicit;
    const element = await this.driver.$(selector);
    await element.waitForClickable({ timeout: waitTime });
    return element;
  }

  /**
   * Wait for an element to disappear from the screen.
   * Uses the reverse flag on waitForDisplayed to detect element removal.
   * (Requirement 9.1)
   */
  async waitForElementToDisappear(selector: string, timeout?: number): Promise<void> {
    const waitTime = timeout || this.config.getConfig().timeouts.explicit;
    const element = await this.driver.$(selector);
    await element.waitForDisplayed({ timeout: waitTime, reverse: true });
  }

  /**
   * Wait until the specified text is present in the element identified by selector.
   * Uses waitUntil with a polling condition that checks element text.
   * (Requirement 9.2)
   */
  async waitForText(selector: string, expectedText: string, timeout?: number): Promise<void> {
    const waitTime = timeout || this.config.getConfig().timeouts.explicit;
    await this.driver.waitUntil(
      async () => {
        const element = await this.driver.$(selector);
        const text = await element.getText();
        return text.includes(expectedText);
      },
      {
        timeout: waitTime,
        timeoutMsg: `Text "${expectedText}" not found in ${selector} after ${waitTime}ms`,
      }
    );
  }
}
