/**
 * Gestures utility class providing reusable touch gesture operations for mobile automation.
 * Uses the Appium W3C Actions API (pointer actions) instead of the deprecated
 * touchAction/touchPerform APIs.
 *
 * Requirements: 9.5 (tap gestures), 9.6 (swipe gestures)
 */
export class Gestures {
  private driver: WebdriverIO.Browser;

  constructor(driver: WebdriverIO.Browser) {
    this.driver = driver;
  }

  /**
   * Perform a tap gesture at the specified screen coordinates.
   * Uses the W3C Pointer Actions API with pointerType: 'touch'.
   *
   * @param x - The X coordinate to tap
   * @param y - The Y coordinate to tap
   */
  async tap(x: number, y: number): Promise<void> {
    await this.driver
      .action('pointer', {
        type: 'pointer',
        id: 'finger1',
        parameters: { pointerType: 'touch' },
      })
      .move({ duration: 0, x, y })
      .down({ button: 0 })
      .pause(100)
      .up({ button: 0 })
      .perform();
  }

  /**
   * Perform a tap on the center of a WebdriverIO element.
   * Calculates the center coordinates from the element's location and size.
   *
   * @param element - The WebdriverIO element to tap
   */
  async tapElement(element: WebdriverIO.Element): Promise<void> {
    const location = await element.getLocation();
    const size = await element.getSize();
    const centerX = Math.round(location.x + size.width / 2);
    const centerY = Math.round(location.y + size.height / 2);
    await this.tap(centerX, centerY);
  }

  /**
   * Perform a vertical swipe gesture using the W3C Pointer Actions API.
   * Coordinates are expressed as percentages of the screen height/width.
   *
   * @param startPercent - Starting Y position as a percentage of screen height (0-100)
   * @param endPercent   - Ending Y position as a percentage of screen height (0-100)
   * @param duration     - Duration of the swipe gesture in milliseconds (default: 1000)
   */
  async swipeVertical(
    startPercent: number,
    endPercent: number,
    duration: number = 1000,
  ): Promise<void> {
    const { height, width } = await this.driver.getWindowSize();
    const startY = Math.round(height * (startPercent / 100));
    const endY = Math.round(height * (endPercent / 100));
    const x = Math.round(width / 2);

    await this.driver
      .action('pointer', {
        type: 'pointer',
        id: 'finger1',
        parameters: { pointerType: 'touch' },
      })
      .move({ duration: 0, x, y: startY })
      .down({ button: 0 })
      .move({ duration, x, y: endY })
      .up({ button: 0 })
      .perform();
  }

  /**
   * Scroll down the screen until the element matching the given selector is visible,
   * then return it. Throws if the element is not found within the maximum scroll count.
   *
   * @param selector  - WebdriverIO selector string for the target element
   * @param maxScrolls - Maximum number of swipe attempts before throwing (default: 10)
   * @returns The displayed WebdriverIO element
   * @throws Error when the element is not found after maxScrolls swipes
   */
  async scrollToElement(
    selector: string,
    maxScrolls: number = 10,
  ): Promise<WebdriverIO.Element> {
    for (let i = 0; i < maxScrolls; i++) {
      try {
        const element = await this.driver.$(selector);
        if (await element.isDisplayed()) {
          return element;
        }
      } catch {
        // Element not found yet, continue scrolling
      }
      await this.swipeVertical(80, 20);
    }
    throw new Error(
      `Element "${selector}" not found after ${maxScrolls} scrolls`,
    );
  }
}
