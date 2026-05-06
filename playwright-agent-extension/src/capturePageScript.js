/**
 * Standalone script to capture page structure using Playwright
 * Called by MCPBrowserService
 */
const path = require('path');

// Try to find Playwright - check multiple locations
let chromium;
const possiblePaths = [
    'playwright',  // Current working directory's node_modules
    '@playwright/test',  // Via @playwright/test
    path.join(process.cwd(), 'node_modules', 'playwright'),
    path.join(process.cwd(), 'node_modules', '@playwright', 'test'),
    path.join(__dirname, '..', 'node_modules', 'playwright'),  // From src/ folder
    path.join(__dirname, '..', 'node_modules', '@playwright', 'test'),  // From src/ folder
    path.join(__dirname, '..', '..', 'node_modules', 'playwright'),  // From out/ folder
    path.join(__dirname, '..', '..', 'node_modules', '@playwright', 'test'),  // From out/ folder
    path.join(__dirname, '..', '..', '..', 'node_modules', 'playwright'),  // Parent folder
];

for (const modulePath of possiblePaths) {
    try {
        const playwright = require(modulePath);
        chromium = playwright.chromium;
        if (chromium) {
            console.error(`Found Playwright at: ${modulePath}`);
            break;
        }
    } catch (e) {
        // Try next path
    }
}

if (!chromium) {
    console.log('__PAGE_STRUCTURE_START__');
    console.log(JSON.stringify({ 
        error: 'Playwright not found. Please run: npm install playwright @playwright/test',
        searchedPaths: possiblePaths.slice(0, 3)
    }));
    console.log('__PAGE_STRUCTURE_END__');
    process.exit(1);
}

const url = process.argv[2];

if (!url) {
    console.error(JSON.stringify({ error: 'No URL provided' }));
    process.exit(1);
}

(async () => {
    let browser;
    try {
        // Launch browser in headed mode (visible) for debugging
        // Using args to ensure window is visible and focused
        browser = await chromium.launch({ 
            headless: false,
            slowMo: 500,
            args: ['--start-maximized', '--window-position=100,100']
        });
        const context = await browser.newContext({ viewport: null }); // Full screen
        const page = await context.newPage();
        
        console.error('Browser launched, navigating to:', url);
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
        console.error('Page loaded:', await page.title());
        const currentUrl = page.url();
        
        // Capture all interactive elements (no accessibility snapshot - not reliable)
        const elements = await page.evaluate(() => {
            const results = {
                headings: [],
                buttons: [],
                links: [],
                inputs: [],
                forms: []
            };
            
            // Get all headings
            document.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(h => {
                results.headings.push({
                    text: h.textContent?.trim() || '',
                    level: parseInt(h.tagName[1])
                });
            });
            
            // Get all buttons
            document.querySelectorAll('button, [role="button"], input[type="submit"], input[type="button"]').forEach(btn => {
                results.buttons.push({
                    text: btn.textContent?.trim() || btn.value || btn.getAttribute('aria-label') || '',
                    type: btn.type || 'button',
                    role: btn.getAttribute('role') || 'button'
                });
            });
            
            // Get all links with CSS class information
            document.querySelectorAll('a[href]').forEach(link => {
                const className = link.className || '';
                const text = link.textContent?.trim() || link.getAttribute('aria-label') || '';
                
                // Check for special link types (cart, menu, etc.)
                const isCartLink = className.includes('cart') || link.id?.includes('cart');
                const hasAccessibleName = text.length > 0;
                
                results.links.push({
                    text: text,
                    href: link.getAttribute('href') || '',
                    role: 'link',
                    className: className,
                    isCartLink: isCartLink,
                    hasAccessibleName: hasAccessibleName,
                    suggestedLocator: isCartLink && !hasAccessibleName 
                        ? `page.locator('.${className.split(' ').find(c => c.includes('cart')) || 'shopping_cart_link'}')` 
                        : hasAccessibleName 
                            ? `page.getByRole('link', { name: '${text}' })` 
                            : className 
                                ? `page.locator('.${className.split(' ')[0]}')` 
                                : null
                });
            });
            
            // Get cart badge if exists
            const cartBadge = document.querySelector('.shopping_cart_badge, [data-test="shopping-cart-badge"]');
            if (cartBadge) {
                results.cartBadge = {
                    text: cartBadge.textContent?.trim() || '',
                    className: cartBadge.className || '',
                    locator: 'page.locator(\'.shopping_cart_badge\')'
                };
            }
            
            // Get menu button if exists (hamburger menu)
            const menuButton = document.querySelector('#react-burger-menu-btn, .bm-burger-button, [data-test="open-menu"]');
            if (menuButton) {
                results.menuButton = {
                    text: menuButton.textContent?.trim() || 'Open Menu',
                    locator: "page.getByRole('button', { name: 'Open Menu' })"
                };
            }
            
            // Get sidebar menu items if exists
            const sidebarLinks = document.querySelectorAll('.bm-item-list a, nav a, [data-test*="sidebar"]');
            results.sidebarItems = [];
            sidebarLinks.forEach(link => {
                results.sidebarItems.push({
                    text: link.textContent?.trim() || '',
                    id: link.id || '',
                    locator: `page.getByRole('link', { name: '${link.textContent?.trim() || ''}' })`
                });
            });
            
            // Get all inputs with detailed info
            document.querySelectorAll('input, textarea, select').forEach(input => {
                const label = document.querySelector(`label[for="${input.id}"]`);
                // Also check for aria-label and placeholder
                const ariaLabel = input.getAttribute('aria-label');
                const placeholder = input.placeholder;
                const accessibleName = ariaLabel || placeholder || label?.textContent?.trim() || input.name || '';
                
                results.inputs.push({
                    name: input.name || '',
                    type: input.type || 'text',
                    label: label?.textContent?.trim() || '',
                    ariaLabel: ariaLabel || '',
                    placeholder: placeholder || '',
                    accessibleName: accessibleName,
                    required: input.required || false,
                    role: input.getAttribute('role') || (input.tagName === 'SELECT' ? 'combobox' : 'textbox'),
                    id: input.id || '',
                    dataTestId: input.getAttribute('data-test') || ''
                });
            });
            
            // Get all forms
            document.querySelectorAll('form').forEach(form => {
                const formInputs = [];
                form.querySelectorAll('input, textarea, select').forEach(input => {
                    const label = document.querySelector(`label[for="${input.id}"]`);
                    formInputs.push({
                        name: input.name || '',
                        type: input.type || 'text',
                        label: label?.textContent?.trim() || '',
                        placeholder: input.placeholder || '',
                        accessibleName: input.getAttribute('aria-label') || input.placeholder || label?.textContent?.trim() || ''
                    });
                });
                
                const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
                results.forms.push({
                    action: form.action || '',
                    method: form.method || 'GET',
                    inputs: formInputs,
                    submitButton: submitBtn?.textContent?.trim() || submitBtn?.value || 'Submit'
                });
            });
            
            return results;
        });
        
        // Detect site type for context-aware suggestions
        const siteType = currentUrl.includes('saucedemo') ? 'saucedemo' 
            : currentUrl.includes('amazon') ? 'ecommerce'
            : currentUrl.includes('github') ? 'github'
            : 'generic';
        
        const result = {
            url: currentUrl,
            title: title,
            siteType: siteType,
            ...elements,
            rawSnapshot: '',
            locatorHints: getSiteSpecificHints(siteType)
        };
        
        function getSiteSpecificHints(type) {
            if (type === 'saucedemo') {
                return {
                    login: {
                        username: "page.getByPlaceholder('Username')",
                        password: "page.getByPlaceholder('Password')",
                        loginButton: "page.getByRole('button', { name: 'Login' })"
                    },
                    cart: {
                        cartLink: "page.locator('.shopping_cart_link')",
                        cartBadge: "page.locator('.shopping_cart_badge')",
                        addToCart: "page.getByRole('button', { name: 'Add to cart' }).first()",
                        removeButton: "page.getByRole('button', { name: 'Remove' }).first()"
                    },
                    menu: {
                        openMenu: "page.getByRole('button', { name: 'Open Menu' })",
                        logout: "page.getByRole('link', { name: 'Logout' })"
                    },
                    checkout: {
                        firstName: "page.getByPlaceholder('First Name')",
                        lastName: "page.getByPlaceholder('Last Name')",
                        postalCode: "page.getByPlaceholder('Zip/Postal Code')",
                        continueButton: "page.getByRole('button', { name: 'Continue' })",
                        finishButton: "page.getByRole('button', { name: 'Finish' })",
                        checkoutButton: "page.getByRole('button', { name: 'Checkout' })"
                    },
                    products: {
                        inventoryItem: "page.locator('.inventory_item')",
                        itemName: "page.locator('.inventory_item_name')"
                    }
                };
            }
            return {};
        }
        
        // Output JSON result
        console.log('__PAGE_STRUCTURE_START__');
        console.log(JSON.stringify(result, null, 2));
        console.log('__PAGE_STRUCTURE_END__');
        
        console.error('✅ Page analysis complete! Found:', 
            (elements.inputs?.length || 0), 'inputs,',
            (elements.buttons?.length || 0), 'buttons,', 
            (elements.links?.length || 0), 'links,',
            (elements.forms?.length || 0), 'forms,',
            (elements.headings?.length || 0), 'headings');
        console.error('Browser will close in 8 seconds...');
        
        // Wait 8 seconds so user can see the browser and verify the page loaded correctly
        await new Promise(resolve => setTimeout(resolve, 8000));
        
    } catch (error) {
        console.log('__PAGE_STRUCTURE_START__');
        console.log(JSON.stringify({ error: error.message }));
        console.log('__PAGE_STRUCTURE_END__');
    } finally {
        if (browser) {
            await browser.close();
        }
    }
})();
