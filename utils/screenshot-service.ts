import { Page, BrowserContext } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Screenshot capture options
 */
export interface ScreenshotOptions {
    /** Base directory for saving screenshots */
    outputDir?: string;
    /** Capture screenshot on navigation events */
    captureOnNavigation?: boolean;
    /** Capture screenshot on page load events */
    captureOnLoad?: boolean;
    /** Include timestamp in filename */
    includeTimestamp?: boolean;
    /** Capture full scrollable page */
    fullPage?: boolean;
    /** JPEG quality (1-100), only for JPEG format */
    quality?: number;
    /** Image format */
    format?: 'png' | 'jpeg';
    /** Maximum screenshots per session */
    maxScreenshots?: number;
    /** Session name for folder organization */
    sessionName?: string;
}

/**
 * Screenshot metadata for manifest
 */
export interface ScreenshotMetadata {
    filename: string;
    filepath: string;
    url: string;
    pageTitle: string;
    timestamp: string;
    captureType: 'navigation' | 'load' | 'manual';
    dimensions: { width: number; height: number };
}

/**
 * Session summary
 */
export interface SessionSummary {
    sessionId: string;
    sessionFolder: string;
    startTime: string;
    endTime: string;
    totalScreenshots: number;
    screenshots: ScreenshotMetadata[];
}

/**
 * ScreenshotService - Automated screenshot capture for QA documentation
 * 
 * Automatically captures screenshots during page navigation and provides
 * organized storage with descriptive naming for QA record-keeping.
 */
export class ScreenshotService {
    private page: Page;
    private options: Required<ScreenshotOptions>;
    private sessionId: string;
    private sessionFolder: string;
    private screenshotCount: number = 0;
    private screenshots: ScreenshotMetadata[] = [];
    private startTime: string;
    private isCapturing: boolean = false;
    private lastUrl: string = '';
    private navigationHandler: ((url: string) => Promise<void>) | null = null;
    private loadHandler: (() => Promise<void>) | null = null;

    constructor(page: Page, options: ScreenshotOptions = {}) {
        this.page = page;
        this.options = {
            outputDir: options.outputDir || './screenshots',
            captureOnNavigation: options.captureOnNavigation ?? true,
            captureOnLoad: options.captureOnLoad ?? true,
            includeTimestamp: options.includeTimestamp ?? true,
            fullPage: options.fullPage ?? false,
            quality: options.quality ?? 80,
            format: options.format ?? 'png',
            maxScreenshots: options.maxScreenshots ?? 1000,
            sessionName: options.sessionName || this.generateSessionName()
        };

        this.sessionId = this.generateSessionId();
        this.sessionFolder = this.createSessionFolder();
        this.startTime = new Date().toISOString();
    }

    /**
     * Generate a unique session ID
     */
    private generateSessionId(): string {
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
        return `${dateStr}_${timeStr}`;
    }

    /**
     * Generate session name based on current date
     */
    private generateSessionName(): string {
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        return `Session-${dateStr}`;
    }

    /**
     * Create session folder for screenshots
     */
    private createSessionFolder(): string {
        const sessionFolder = path.join(
            this.options.outputDir,
            `${this.sessionId}_${this.options.sessionName}`
        );

        if (!fs.existsSync(sessionFolder)) {
            fs.mkdirSync(sessionFolder, { recursive: true });
        }

        return sessionFolder;
    }

    /**
     * Sanitize string for use in filename
     */
    private sanitizeForFilename(str: string): string {
        return str
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .substring(0, 50)
            .trim();
    }

    /**
     * Get current timestamp for filename
     */
    private getTimestamp(): string {
        const now = new Date();
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');
        return `${hours}-${minutes}-${seconds}`;
    }

    /**
     * Generate screenshot filename
     */
    private generateFilename(customName?: string): string {
        this.screenshotCount++;
        const count = String(this.screenshotCount).padStart(3, '0');
        
        let name: string;
        if (customName) {
            name = this.sanitizeForFilename(customName);
        } else {
            const pageTitle = this.page.url() ? 
                new URL(this.page.url()).pathname.replace(/\//g, '-').replace(/^-|-$/g, '') || 'home' :
                'page';
            name = this.sanitizeForFilename(pageTitle);
        }

        const timestamp = this.options.includeTimestamp ? `_${this.getTimestamp()}` : '';
        const extension = this.options.format;

        return `${count}_${name}${timestamp}.${extension}`;
    }

    /**
     * Capture a screenshot
     */
    async capture(customName?: string, captureType: 'navigation' | 'load' | 'manual' = 'manual'): Promise<ScreenshotMetadata | null> {
        if (this.screenshotCount >= this.options.maxScreenshots) {
            console.warn(`[ScreenshotService] Maximum screenshots (${this.options.maxScreenshots}) reached`);
            return null;
        }

        try {
            // Wait for page to be stable
            await this.page.waitForLoadState('domcontentloaded');

            const filename = this.generateFilename(customName);
            const filepath = path.join(this.sessionFolder, filename);

            // Capture screenshot
            const screenshotOptions: any = {
                path: filepath,
                fullPage: this.options.fullPage,
                type: this.options.format
            };

            if (this.options.format === 'jpeg') {
                screenshotOptions.quality = this.options.quality;
            }

            await this.page.screenshot(screenshotOptions);

            // Get viewport dimensions
            const viewport = this.page.viewportSize() || { width: 0, height: 0 };

            // Create metadata
            const metadata: ScreenshotMetadata = {
                filename,
                filepath,
                url: this.page.url(),
                pageTitle: await this.page.title(),
                timestamp: new Date().toISOString(),
                captureType,
                dimensions: viewport
            };

            this.screenshots.push(metadata);
            this.updateManifest();

            console.log(`[ScreenshotService] Captured: ${filename} (${captureType})`);
            return metadata;

        } catch (error) {
            console.error(`[ScreenshotService] Failed to capture screenshot:`, error);
            return null;
        }
    }

    /**
     * Start automatic screenshot capture
     */
    async startAutoCapture(): Promise<void> {
        if (this.isCapturing) {
            console.warn('[ScreenshotService] Auto-capture already running');
            return;
        }

        this.isCapturing = true;
        this.lastUrl = this.page.url();

        // Set up navigation listener
        if (this.options.captureOnNavigation) {
            this.navigationHandler = async (url: string) => {
                if (url !== this.lastUrl) {
                    this.lastUrl = url;
                    // Small delay to ensure page content is rendered
                    await this.page.waitForTimeout(500);
                    await this.capture(undefined, 'navigation');
                }
            };
            
            this.page.on('framenavigated', async (frame) => {
                if (frame === this.page.mainFrame()) {
                    const url = frame.url();
                    if (this.navigationHandler) {
                        await this.navigationHandler(url);
                    }
                }
            });
        }

        // Set up load listener
        if (this.options.captureOnLoad) {
            this.loadHandler = async () => {
                // Avoid duplicate captures if navigation handler already captured
                await this.page.waitForTimeout(300);
                if (this.options.captureOnNavigation && this.page.url() === this.lastUrl) {
                    return; // Skip if navigation handler already captured this
                }
                await this.capture(undefined, 'load');
            };
            
            this.page.on('load', this.loadHandler);
        }

        console.log(`[ScreenshotService] Auto-capture started. Session: ${this.sessionId}`);
        console.log(`[ScreenshotService] Screenshots will be saved to: ${this.sessionFolder}`);
    }

    /**
     * Stop automatic screenshot capture
     */
    stopAutoCapture(): void {
        this.isCapturing = false;
        
        // Remove listeners
        if (this.navigationHandler) {
            this.page.removeListener('framenavigated', this.navigationHandler as any);
            this.navigationHandler = null;
        }
        
        if (this.loadHandler) {
            this.page.removeListener('load', this.loadHandler);
            this.loadHandler = null;
        }

        console.log('[ScreenshotService] Auto-capture stopped');
    }

    /**
     * Update the manifest file with screenshot metadata
     */
    private updateManifest(): void {
        const manifestPath = path.join(this.sessionFolder, 'manifest.json');
        
        const manifest = {
            sessionId: this.sessionId,
            sessionName: this.options.sessionName,
            startTime: this.startTime,
            lastUpdated: new Date().toISOString(),
            totalScreenshots: this.screenshots.length,
            options: {
                format: this.options.format,
                fullPage: this.options.fullPage
            },
            screenshots: this.screenshots
        };

        fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    }

    /**
     * Stop capturing and return session summary
     */
    async stopAndSummarize(): Promise<SessionSummary> {
        this.stopAutoCapture();

        const summary: SessionSummary = {
            sessionId: this.sessionId,
            sessionFolder: this.sessionFolder,
            startTime: this.startTime,
            endTime: new Date().toISOString(),
            totalScreenshots: this.screenshots.length,
            screenshots: this.screenshots
        };

        // Save summary file
        const summaryPath = path.join(this.sessionFolder, 'session-summary.json');
        fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));

        // Generate HTML report
        await this.generateHtmlReport();

        console.log(`[ScreenshotService] Session complete. ${this.screenshots.length} screenshots captured.`);
        console.log(`[ScreenshotService] Summary saved to: ${summaryPath}`);

        return summary;
    }

    /**
     * Generate HTML report for the session
     */
    private async generateHtmlReport(): Promise<void> {
        const reportPath = path.join(this.sessionFolder, 'screenshot-report.html');
        
        const screenshotItems = this.screenshots.map((ss, index) => `
            <div class="screenshot-card">
                <div class="screenshot-header">
                    <span class="screenshot-number">#${index + 1}</span>
                    <span class="screenshot-type ${ss.captureType}">${ss.captureType}</span>
                </div>
                <img src="${ss.filename}" alt="${ss.pageTitle}" loading="lazy" onclick="openFullscreen(this)">
                <div class="screenshot-info">
                    <h3>${ss.pageTitle || 'Untitled Page'}</h3>
                    <p class="url">${ss.url}</p>
                    <p class="timestamp">${new Date(ss.timestamp).toLocaleString()}</p>
                    <p class="dimensions">${ss.dimensions.width} × ${ss.dimensions.height}</p>
                </div>
            </div>
        `).join('');

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Screenshot Report - ${this.sessionId}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #f5f5f5;
            color: #333;
            padding: 20px;
        }
        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 30px;
            border-radius: 12px;
            margin-bottom: 30px;
        }
        .header h1 { margin-bottom: 10px; }
        .header .meta { opacity: 0.9; font-size: 14px; }
        .stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 15px;
            margin-bottom: 30px;
        }
        .stat-card {
            background: white;
            padding: 20px;
            border-radius: 8px;
            text-align: center;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .stat-card .value { font-size: 32px; font-weight: bold; color: #667eea; }
        .stat-card .label { color: #666; font-size: 14px; }
        .screenshots-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
            gap: 20px;
        }
        .screenshot-card {
            background: white;
            border-radius: 12px;
            overflow: hidden;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            transition: transform 0.2s, box-shadow 0.2s;
        }
        .screenshot-card:hover {
            transform: translateY(-4px);
            box-shadow: 0 8px 25px rgba(0,0,0,0.15);
        }
        .screenshot-header {
            display: flex;
            justify-content: space-between;
            padding: 10px 15px;
            background: #f8f9fa;
            border-bottom: 1px solid #eee;
        }
        .screenshot-number { font-weight: bold; color: #667eea; }
        .screenshot-type {
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 12px;
            text-transform: uppercase;
        }
        .screenshot-type.navigation { background: #e3f2fd; color: #1976d2; }
        .screenshot-type.load { background: #e8f5e9; color: #388e3c; }
        .screenshot-type.manual { background: #fff3e0; color: #f57c00; }
        .screenshot-card img {
            width: 100%;
            height: 200px;
            object-fit: cover;
            cursor: pointer;
        }
        .screenshot-info {
            padding: 15px;
        }
        .screenshot-info h3 {
            font-size: 14px;
            margin-bottom: 8px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .screenshot-info .url {
            font-size: 12px;
            color: #667eea;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            margin-bottom: 5px;
        }
        .screenshot-info .timestamp, .screenshot-info .dimensions {
            font-size: 11px;
            color: #999;
        }
        .fullscreen-overlay {
            display: none;
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.9);
            z-index: 1000;
            justify-content: center;
            align-items: center;
            cursor: pointer;
        }
        .fullscreen-overlay img {
            max-width: 95%;
            max-height: 95%;
            object-fit: contain;
        }
        .fullscreen-overlay.active { display: flex; }
    </style>
</head>
<body>
    <div class="header">
        <h1>📸 QA Screenshot Report</h1>
        <div class="meta">
            <p>Session ID: ${this.sessionId}</p>
            <p>Generated: ${new Date().toLocaleString()}</p>
        </div>
    </div>

    <div class="stats">
        <div class="stat-card">
            <div class="value">${this.screenshots.length}</div>
            <div class="label">Total Screenshots</div>
        </div>
        <div class="stat-card">
            <div class="value">${this.screenshots.filter(s => s.captureType === 'navigation').length}</div>
            <div class="label">Navigation Captures</div>
        </div>
        <div class="stat-card">
            <div class="value">${this.screenshots.filter(s => s.captureType === 'load').length}</div>
            <div class="label">Load Captures</div>
        </div>
        <div class="stat-card">
            <div class="value">${this.screenshots.filter(s => s.captureType === 'manual').length}</div>
            <div class="label">Manual Captures</div>
        </div>
    </div>

    <div class="screenshots-grid">
        ${screenshotItems}
    </div>

    <div class="fullscreen-overlay" onclick="closeFullscreen()">
        <img id="fullscreen-img" src="" alt="">
    </div>

    <script>
        function openFullscreen(img) {
            document.getElementById('fullscreen-img').src = img.src;
            document.querySelector('.fullscreen-overlay').classList.add('active');
        }
        function closeFullscreen() {
            document.querySelector('.fullscreen-overlay').classList.remove('active');
        }
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeFullscreen();
        });
    </script>
</body>
</html>`;

        fs.writeFileSync(reportPath, html);
        console.log(`[ScreenshotService] HTML report generated: ${reportPath}`);
    }

    /**
     * Get current session stats
     */
    getStats(): { total: number; byType: Record<string, number> } {
        const byType: Record<string, number> = {};
        for (const ss of this.screenshots) {
            byType[ss.captureType] = (byType[ss.captureType] || 0) + 1;
        }
        return {
            total: this.screenshots.length,
            byType
        };
    }

    /**
     * Get session folder path
     */
    getSessionFolder(): string {
        return this.sessionFolder;
    }

    /**
     * Get all captured screenshots metadata
     */
    getScreenshots(): ScreenshotMetadata[] {
        return [...this.screenshots];
    }
}

/**
 * Factory function to create ScreenshotService with context support
 */
export function createScreenshotService(page: Page, options?: ScreenshotOptions): ScreenshotService {
    return new ScreenshotService(page, options);
}
