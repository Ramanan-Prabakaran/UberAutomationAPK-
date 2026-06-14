# Implementation Plan: Uber Rider APK Automation Framework

## Overview

This implementation plan breaks down the development of a complete TypeScript-based mobile automation framework for testing the Uber Rider Android application. The framework uses Appium 2.11, WebdriverIO, and includes parallel execution, comprehensive logging with Allure reporting, retry mechanisms, and CI/CD integration with GitHub Actions and Jenkins. Implementation follows a bottom-up approach: foundation layers first (configuration, driver management), then utilities and page objects, followed by execution orchestration, and finally CI/CD integration.

## Tasks

- [x] 1. Initialize project structure and install dependencies
  - Create project directory structure matching design specifications
  - Initialize npm project with package.json
  - Install TypeScript and configure tsconfig.json
  - Install core dependencies: webdriverio, appium, @wdio/cli, winston
  - Install testing dependencies: @wdio/mocha-framework, @wdio/allure-reporter, chai
  - Install development dependencies: @types/node, @types/chai, ts-node
  - Create .gitignore for node_modules, dist, logs, screenshots, allure-results
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Implement Configuration Management system
  - [x] 2.1 Create configuration type definitions
    - Define DeviceCapabilities interface for Android device configuration
    - Define AppiumConfig interface for server connection settings
    - Define TestCredentials interface for authentication credentials
    - Define ParallelConfig interface for parallel execution settings
    - Define RetryConfig interface for retry mechanism settings
    - Define ReportingConfig interface for logging and reporting paths
    - Define FrameworkConfig interface as main configuration container
    - _Requirements: 1.6, 1.7_
  
  - [x] 2.2 Implement ConfigurationManager class
    - Implement singleton pattern for ConfigurationManager
    - Implement loadConfiguration method with layered precedence (ENV > Profile > Default)
    - Implement loadConfigFile method to read JSON configuration files
    - Implement deepMerge method to merge configuration objects
    - Implement applyEnvironmentVariables method to override with ENV vars
    - Implement getConfig, getCredentials, getDeviceCapabilities, getAppiumConfig accessor methods
    - Implement maskCredentials method to sanitize sensitive data in logs
    - _Requirements: 1.6, 1.7, 11.1, 11.2, 11.5_
  
  - [x] 2.3 Create default configuration files
    - Create config/default.json with base framework settings
    - Create config/dev.json with development environment overrides
    - Create config/staging.json with staging environment overrides
    - Create config/prod.json with production environment overrides
    - Configure Appium settings: host 127.0.0.1, port 4723, path /
    - Configure Android 14 device capabilities with UiAutomator2
    - Configure test credentials: email broshi1+test+hktv@ext.uber.com, mobile (265) 197-6333
    - Configure parallel execution: maxInstances 1, empty devicePool
    - Configure retry settings: maxRetries 2, retryDelay 1000ms
    - Configure reporting paths: allure-results, screenshots, logs directories
    - Configure timeouts: implicit 10000ms, explicit 30000ms, pageLoad 60000ms
    - _Requirements: 1.6, 1.7, 11.3, 11.4_

- [x] 3. Implement Driver Management system
  - [x] 3.1 Create driver type definitions
    - Define TestSession interface with sessionId, driver, deviceInfo, port, startTime, status
    - Define DriverOptions interface for driver initialization parameters
    - _Requirements: 2.1, 2.3_
  
  - [x] 3.2 Implement DriverManager class
    - Implement singleton pattern for DriverManager
    - Implement port pool management: initializePortPool, allocatePort, releasePort methods
    - Implement createSession method with Appium driver initialization
    - Configure RemoteOptions with protocol, hostname, port, path, logLevel, capabilities
    - Implement terminateSession method to cleanup driver and release port
    - Implement getSession and getAllSessions methods for session retrieval
    - Implement terminateAllSessions method for bulk cleanup
    - Implement checkSessionHealth method for session responsiveness validation
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 4.8, 8.7_

- [ ] 4. Checkpoint - Verify foundation layers
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Implement utility layer components
  - [ ] 5.1 Implement Logger utility
    - Create singleton Logger class using winston library
    - Configure winston transports: error.log file, combined.log file, console
    - Implement log formatting with timestamp, level, message, stack trace
    - Integrate ConfigurationManager.maskCredentials for sensitive data sanitization
    - Implement info, debug, warn, error logging methods
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 11.5_
  
  - [ ] 5.2 Implement Waits utility
    - Create Waits class accepting WebdriverIO.Browser instance
    - Implement waitForElement method using waitForDisplayed
    - Implement waitForClickable method using waitForClickable
    - Implement waitForElementToDisappear method with reverse flag
    - Implement waitForText method using waitUntil with text comparison
    - Use ConfigurationManager timeout values for all wait operations
    - _Requirements: 9.1, 9.2_
  
  - [ ] 5.3 Implement Gestures utility
    - Create Gestures class accepting WebdriverIO.Browser instance
    - Implement tap method using touchAction with coordinates
    - Implement tapElement method to tap center of element
    - Implement swipeVertical method using touchPerform with press-wait-moveTo-release
    - Implement scrollToElement method combining swipeVertical with element detection
    - _Requirements: 9.5, 9.6_
  
  - [ ] 5.4 Implement ScreenshotCapturer utility
    - Create ScreenshotCapturer class with ConfigurationManager and Logger dependencies
    - Implement captureScreenshot method with unique filename generation (testName_sessionId_timestamp)
    - Ensure screenshot directory creation before saving
    - Implement attachToAllure method using @wdio/allure-reporter
    - _Requirements: 7.9, 7.10, 7.11_

- [ ] 6. Implement Page Object Model architecture
  - [ ] 6.1 Create BasePage abstract class
    - Define abstract class with session, driver, logger, waits, gestures properties
    - Define abstract isDisplayed and getPageName methods
    - Implement protected findElement method using waits.waitForElement
    - Implement protected findElements method using driver.$$
    - Implement protected click method with wait and logging
    - Implement protected setText method with clearValue and setValue
    - Implement protected getText method with wait
    - Implement protected isElementDisplayed method with try-catch
    - _Requirements: 3.1, 3.10, 3.11_
  
  - [ ] 6.2 Implement LaunchScreen page object
    - Extend BasePage class
    - Define selectors for appLogo, getStartedButton, signInButton, continueButton
    - Implement isDisplayed method checking appLogo visibility
    - Implement tapGetStarted, tapSignIn, tapContinue methods
    - _Requirements: 3.2_
  
  - [ ] 6.3 Implement EmailLoginScreen page object
    - Extend BasePage class
    - Define selectors for emailInput, continueButton, passwordInput, signInButton, errorMessage
    - Implement isDisplayed method checking emailInput visibility
    - Implement enterEmail, enterPassword, tapContinue, tapSignIn methods
    - Implement performEmailLogin orchestration method
    - _Requirements: 3.3_
  
  - [ ] 6.4 Implement MobileLoginScreen page object
    - Extend BasePage class
    - Define selectors for phoneInput, continueButton, otpInput, verifyButton, passwordInput, signInButton
    - Implement isDisplayed method checking phoneInput visibility
    - Implement enterPhoneNumber, enterPassword, tapContinue, tapSignIn methods
    - Implement performMobileLogin orchestration method
    - _Requirements: 3.4_
  
  - [ ] 6.5 Implement HomeScreen page object
    - Extend BasePage class
    - Define selectors for whereToInput, profileIcon, rideOptionsButton, menuButton, currentLocationMarker
    - Implement isDisplayed method checking whereToInput visibility
    - Implement tapWhereToInput, tapProfileIcon, openMenu methods
    - _Requirements: 3.5_
  
  - [ ] 6.6 Implement LocationSearchScreen page object
    - Extend BasePage class
    - Define selectors for searchInput, locationResults, recentLocations, currentLocationButton
    - Implement isDisplayed method checking searchInput visibility
    - Implement enterLocation, selectLocationResult, tapCurrentLocation methods
    - _Requirements: 3.6_
  
  - [ ] 6.7 Implement RideSelectionScreen page object
    - Extend BasePage class
    - Define selectors for rideTypeCards, confirmButton, rideDetailsSection
    - Implement isDisplayed method checking rideTypeCards visibility
    - Implement selectRideType, tapConfirm methods
    - _Requirements: 3.7_
  
  - [ ] 6.8 Implement FareEstimationScreen page object
    - Extend BasePage class
    - Define selectors for fareAmount, tripDuration, tripDistance, fareBreakdown
    - Implement isDisplayed method checking fareAmount visibility
    - Implement getFareAmount, getTripDuration, getTripDistance methods
    - _Requirements: 3.8_
  
  - [ ] 6.9 Implement ProfileScreen page object
    - Extend BasePage class
    - Define selectors for profileName, profileEmail, settingsButton, logoutButton
    - Implement isDisplayed method checking profileName visibility
    - Implement tapSettings, tapLogout methods
    - _Requirements: 3.9_

- [ ] 7. Checkpoint - Verify page objects
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 8. Implement execution orchestration layer
  - [ ] 8.1 Implement AllureReporter wrapper
    - Create AllureReporter class wrapping @wdio/allure-reporter
    - Implement startTest method with addFeature, addStory, addDescription
    - Implement endTest method with duration argument
    - Implement addStep, addParameter methods
    - Implement markTestAsPassed, markTestAsFailed methods
    - _Requirements: 7.5, 7.6, 7.7, 7.8_
  
  - [ ] 8.2 Implement RetryHandler class
    - Create RetryHandler with ConfigurationManager and Logger dependencies
    - Define RetryResult interface with success, attempts, lastError properties
    - Implement executeWithRetry method accepting test function, session, testName
    - Implement retry loop with maxRetries and retryDelay from configuration
    - Log each attempt and retry decision
    - Return success status and attempt count
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_
  
  - [ ] 8.3 Implement TestExecutor class
    - Create TestExecutor with DriverManager, ConfigurationManager, Logger, ScreenshotCapturer, AllureReporter, RetryHandler dependencies
    - Implement executeTest method accepting test function and test name
    - Orchestrate: reporter.startTest, createSession, retryHandler.executeWithRetry
    - Capture screenshot on failure using screenshotCapturer
    - Mark test result in Allure report
    - Terminate session in finally block
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 7.1, 7.2, 8.6_
  
  - [ ] 8.4 Implement ParallelExecutor class
    - Create ParallelExecutor with DriverManager, ConfigurationManager, Logger dependencies
    - Define TestTask interface with testFile, testName properties
    - Define ExecutionResult interface with testName, status, duration, error, sessionId properties
    - Implement executeTestsInParallel method with test queue and session pool
    - Implement createSessions method to initialize session pool from devicePool
    - Implement executeTest method for individual test execution
    - Implement session reuse logic: execute test, return session to pool
    - Use Promise.race for concurrent execution management
    - Implement aggregateArtifacts method for collecting results
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

- [ ] 9. Implement custom error classes
  - Create FrameworkError base class extending Error
  - Create SessionInitializationError for driver creation failures
  - Create ElementNotFoundError for element location failures
  - Create TimeoutError for wait timeout failures
  - Create ConfigurationError for configuration loading failures
  - _Requirements: 8.6_

- [ ] 10. Checkpoint - Verify execution layer
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 11. Implement authentication test scenarios
  - [ ] 11.1 Create email login test
    - Create src/tests/auth/email-login.test.ts
    - Import TestExecutor, ConfigurationManager, LaunchScreen, EmailLoginScreen, HomeScreen
    - Define test case: "User can login with email credentials"
    - Get credentials from ConfigurationManager
    - Navigate through LaunchScreen → EmailLoginScreen
    - Perform email login using performEmailLogin method
    - Verify HomeScreen isDisplayed returns true
    - _Requirements: 5.1, 5.3_
  
  - [ ] 11.2 Create mobile login test
    - Create src/tests/auth/mobile-login.test.ts
    - Import TestExecutor, ConfigurationManager, LaunchScreen, MobileLoginScreen, HomeScreen
    - Define test case: "User can login with mobile credentials"
    - Get credentials from ConfigurationManager
    - Navigate through LaunchScreen → MobileLoginScreen
    - Perform mobile login using performMobileLogin method
    - Verify HomeScreen isDisplayed returns true
    - _Requirements: 5.2, 5.4_
  
  - [ ] 11.3 Create logout test
    - Create src/tests/auth/logout.test.ts
    - Import TestExecutor, HomeScreen, ProfileScreen, LaunchScreen
    - Define test case: "User can logout successfully"
    - Assume user is already logged in (HomeScreen)
    - Navigate to ProfileScreen via HomeScreen.tapProfileIcon
    - Tap logout button on ProfileScreen
    - Verify LaunchScreen isDisplayed returns true
    - _Requirements: 5.5, 5.6_

- [ ] 12. Implement core functionality test scenarios
  - [ ] 12.1 Create app launch test
    - Create src/tests/core/app-launch.test.ts
    - Import TestExecutor, LaunchScreen
    - Define test case: "Application launches successfully"
    - Verify LaunchScreen isDisplayed returns true immediately after session creation
    - _Requirements: 6.1, 6.2_
  
  - [ ] 12.2 Create home screen display test
    - Create src/tests/core/home-screen.test.ts
    - Import TestExecutor, HomeScreen
    - Define test case: "Home screen displays after login"
    - Assume user is logged in
    - Verify HomeScreen isDisplayed returns true
    - Verify whereToInput element is visible
    - _Requirements: 6.3_
  
  - [ ] 12.3 Create location search test
    - Create src/tests/core/location-search.test.ts
    - Import TestExecutor, HomeScreen, LocationSearchScreen
    - Define test case: "User can search for location"
    - Navigate from HomeScreen to LocationSearchScreen via tapWhereToInput
    - Enter location text using enterLocation method
    - Verify location results are displayed
    - _Requirements: 6.4_
  
  - [ ] 12.4 Create ride selection test
    - Create src/tests/core/ride-selection.test.ts
    - Import TestExecutor, HomeScreen, LocationSearchScreen, RideSelectionScreen
    - Define test case: "User can select ride type"
    - Navigate to RideSelectionScreen after setting pickup and destination
    - Use selectRideType method to choose ride option
    - Verify ride selection is confirmed
    - _Requirements: 6.5_
  
  - [ ] 12.5 Create fare estimation test
    - Create src/tests/core/fare-estimation.test.ts
    - Import TestExecutor, RideSelectionScreen, FareEstimationScreen
    - Define test case: "Fare estimation displays correctly"
    - Navigate to FareEstimationScreen after ride selection
    - Verify fareAmount element is visible
    - Use getFareAmount, getTripDuration, getTripDistance methods
    - _Requirements: 6.6_
  
  - [ ] 12.6 Create profile access test
    - Create src/tests/core/profile-access.test.ts
    - Import TestExecutor, HomeScreen, ProfileScreen
    - Define test case: "User can access profile screen"
    - Navigate from HomeScreen to ProfileScreen via tapProfileIcon
    - Verify ProfileScreen isDisplayed returns true
    - _Requirements: 6.7_
  
  - [ ] 12.7 Create permission handling test
    - Create src/tests/core/permissions.test.ts
    - Import TestExecutor, LaunchScreen, PermissionDialogs utility
    - Define test case: "App handles permissions during initial setup"
    - Launch app and detect permission dialogs
    - Accept location permissions, notification permissions
    - Verify successful navigation past permission screens
    - _Requirements: 6.8_
  
  - [ ] 12.8 Create session recovery test
    - Create src/tests/core/session-recovery.test.ts
    - Import TestExecutor, HomeScreen, driver background/activate methods
    - Define test case: "Session recovers after app backgrounding"
    - Send app to background using driver.background(5000)
    - Activate app using driver.activateApp
    - Verify HomeScreen is still displayed
    - _Requirements: 6.9_

- [ ] 13. Checkpoint - Verify test scenarios
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 14. Configure WebdriverIO and test execution
  - [ ] 14.1 Create WebdriverIO configuration file
    - Create wdio.conf.ts in project root
    - Import ConfigurationManager and load framework config
    - Configure runner as 'local'
    - Set specs pattern to './src/tests/**/*.test.ts'
    - Configure maxInstances from parallel configuration
    - Configure capabilities from device configuration
    - Set logLevel, waitforTimeout, connectionRetryTimeout, connectionRetryCount
    - Configure framework as 'mocha'
    - Configure reporters: spec and allure with outputDir from reporting config
    - Configure mochaOpts with timeout from pageLoad timeout
    - _Requirements: 1.3, 1.4_
  
  - [ ] 14.2 Add npm scripts to package.json
    - Add "build" script: "tsc"
    - Add "test" script: "wdio run wdio.conf.ts"
    - Add "test:parallel" script: "wdio run wdio.conf.ts --maxInstances 3"
    - Add "report" script: "allure generate allure-results --clean && allure open"
    - Add "clean" script: "rm -rf dist allure-results allure-report screenshots logs"
    - _Requirements: 1.3_

- [ ] 15. Implement CI/CD integration
  - [ ] 15.1 Create GitHub Actions workflow
    - Create .github/workflows/mobile-tests.yml
    - Configure triggers: push to main/develop, pull_request to main/develop, workflow_dispatch
    - Define ubuntu-latest runner
    - Add steps: checkout code, setup Node.js 18, setup Java 11, setup Android SDK
    - Add step to install npm dependencies with npm ci
    - Add step to install Appium 2.11.0 globally and uiautomator2 driver
    - Add step to start Appium server in background
    - Add step to create Android emulator with system-images;android-34
    - Add step to start emulator in headless mode
    - Add step to wait for emulator boot completion
    - Add step to run tests with environment variables from secrets
    - Add step to generate Allure report
    - Add steps to upload artifacts: allure-report, screenshots, logs
    - _Requirements: 10.1, 10.2, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12_
  
  - [ ] 15.2 Create Jenkins pipeline configuration
    - Create Jenkinsfile in project root
    - Define parameters: ENVIRONMENT (dev/staging/prod), MAX_INSTANCES
    - Configure environment variables from Jenkins credentials
    - Define stages: Checkout, Setup, Start Appium, Run Tests, Generate Report
    - In Setup stage: npm ci, install Appium globally, install uiautomator2 driver
    - In Start Appium stage: start server in background with log-level info
    - In Run Tests stage: execute npm test
    - In Generate Report stage: install allure-commandline, generate report
    - Add post actions: archive artifacts (allure-report, logs, screenshots)
    - Add post action to publish HTML report using publishHTML
    - Add post failure action to send email notification
    - _Requirements: 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12_

- [ ] 16. Create setup and usage documentation
  - [ ] 16.1 Create comprehensive README.md
    - Add project overview and features section
    - Document prerequisites: Node.js 18+, Java 11+, Android SDK, Appium 2.11
    - Add installation instructions: clone repo, npm install, install Appium globally
    - Document Node.js installation steps for Windows, macOS, Linux
    - Document Android SDK installation and configuration
    - Document ANDROID_HOME environment variable setup
    - Document Appium server installation and driver setup
    - Document Android emulator creation using AVD Manager
    - Document physical device connection via USB debugging
    - Add configuration section: environment profiles, credential setup, device pool configuration
    - Document running tests locally: npm test, npm run test:parallel
    - Document generating Allure reports: npm run report
    - Add parallel execution configuration examples
    - Add troubleshooting section: common errors, session timeouts, port conflicts
    - Document CI/CD setup: GitHub Actions secrets, Jenkins credentials
    - Add project structure diagram
    - Add contributing guidelines and license information
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11, 12.12_

- [ ] 17. Final integration and testing
  - [ ] 17.1 Build and verify TypeScript compilation
    - Run npm run build
    - Verify dist directory is created with compiled JavaScript
    - Check for TypeScript compilation errors
    - _Requirements: 1.1_
  
  - [ ] 17.2 Perform end-to-end smoke test
    - Start local Appium server
    - Start Android emulator or connect physical device
    - Run single test: npm test -- --spec=src/tests/core/app-launch.test.ts
    - Verify test executes successfully
    - Verify logs are created in logs directory
    - Verify Allure results are created in allure-results directory
    - _Requirements: 1.5, 7.4, 7.5_
  
  - [ ] 17.3 Verify parallel execution
    - Configure devicePool with multiple emulator UDIDs in config
    - Run parallel tests: npm run test:parallel
    - Verify tests execute concurrently across multiple devices
    - Verify unique ports are allocated for each session
    - Verify artifacts are aggregated correctly
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.6, 4.7, 4.8_
  
  - [ ] 17.4 Verify logging and reporting
    - Run full test suite: npm test
    - Verify combined.log and error.log files are created
    - Verify credentials are masked in log files
    - Generate Allure report: npm run report
    - Verify report includes all test results, durations, descriptions
    - Verify screenshots are attached to failed tests
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 11.5_
  
  - [ ] 17.5 Verify retry mechanism
    - Create intentionally flaky test to trigger retry
    - Run test and verify retry attempts in logs
    - Verify maxRetries configuration is respected
    - Verify retry information appears in Allure report
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [ ] 18. Final checkpoint - Complete verification
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- All tasks are sequential implementation steps building the complete framework
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at logical boundaries
- Configuration management is implemented first as a foundation for all other components
- Driver management depends on configuration for Appium settings and capabilities
- Utilities layer is implemented before page objects since BasePage depends on Waits and Gestures
- Page objects must be implemented before test scenarios that use them
- Test execution layer (TestExecutor, RetryHandler, ParallelExecutor) orchestrates all lower layers
- Test scenarios validate the complete framework functionality
- CI/CD integration requires all framework components to be complete
- Documentation is created last when all features are implemented and verified
- Final integration testing validates end-to-end functionality including parallel execution, logging, reporting, and retry mechanisms

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3"] },
    { "id": 3, "tasks": ["3.1", "3.2"] },
    { "id": 4, "tasks": ["5.1", "5.2", "5.3", "5.4"] },
    { "id": 5, "tasks": ["6.1"] },
    { "id": 6, "tasks": ["6.2", "6.3", "6.4", "6.5", "6.6", "6.7", "6.8", "6.9"] },
    { "id": 7, "tasks": ["8.1", "8.2", "9"] },
    { "id": 8, "tasks": ["8.3"] },
    { "id": 9, "tasks": ["8.4"] },
    { "id": 10, "tasks": ["11.1", "11.2", "11.3", "12.1", "12.2"] },
    { "id": 11, "tasks": ["12.3", "12.4", "12.5", "12.6", "12.7", "12.8"] },
    { "id": 12, "tasks": ["14.1", "14.2"] },
    { "id": 13, "tasks": ["15.1", "15.2"] },
    { "id": 14, "tasks": ["16.1"] },
    { "id": 15, "tasks": ["17.1"] },
    { "id": 16, "tasks": ["17.2", "17.3"] },
    { "id": 17, "tasks": ["17.4", "17.5"] }
  ]
}
```
