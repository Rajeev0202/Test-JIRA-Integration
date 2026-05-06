/**
 * Global teardown — intentionally kept minimal.
 * Report archiving, renaming, and browser-opening are handled by the
 * custom reporter's onExit() method, which runs AFTER all reporters
 * (including Playwright's built-in HTML reporter) have fully finished
 * writing their output files.
 */
async function globalTeardown() {
    // Nothing to do here — report archiving moved to html-link-reporter onExit()
}

export default globalTeardown;
