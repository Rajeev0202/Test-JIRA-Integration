import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

// ───────────────────────────────────────────────
//  Data model
// ───────────────────────────────────────────────

export interface LocatorRule {
    /** Human-readable element description, e.g. "Username input" */
    element: string;
    /** Playwright locator expression, e.g. "page.getByPlaceholder('Username')" */
    locator: string;
    /** Optional note shown in LLM prompt (e.g. "NOT getByLabel!") */
    note?: string;
}

export interface LocatorFixRule {
    /** Wrong locator / pattern */
    from: string;
    /** Correct replacement */
    to: string;
}

export interface SiteProfile {
    /** Unique profile id, e.g. "saucedemo" */
    id: string;
    /** Display name, e.g. "SauceDemo" */
    name: string;
    /** URL patterns that activate this profile (substring match on page URL) */
    urlPatterns: string[];

    /** Grouped locator rules keyed by page/section name */
    locatorRules: Record<string, LocatorRule[]>;

    /** Fix mappings used by the test-healing prompt */
    healingFixes?: LocatorFixRule[];

    /** Site-specific behavioural notes surfaced in LLM prompts */
    behaviourNotes?: string[];

    /** Inline example test code (TypeScript) shown to the LLM */
    exampleTest?: string;
}

// ───────────────────────────────────────────────
//  Service
// ───────────────────────────────────────────────

export class SiteProfileService {
    /** All loaded profiles keyed by id */
    private profiles = new Map<string, SiteProfile>();

    constructor() {
        this.loadBuiltInProfiles();
        this.loadWorkspaceProfiles();
    }

    // ── profile look-up ────────────────────────

    /** Return the first profile whose urlPatterns match the given URL, or null. */
    public getProfileForUrl(url: string): SiteProfile | null {
        if (!url) { return null; }
        const lower = url.toLowerCase();
        for (const p of this.profiles.values()) {
            if (p.urlPatterns.some(pat => lower.includes(pat.toLowerCase()))) {
                return p;
            }
        }
        return null;
    }

    /** List every loaded profile. */
    public getAllProfiles(): SiteProfile[] {
        return [...this.profiles.values()];
    }

    // ── prompt generation helpers ──────────────

    /**
     * Build the "CRITICAL LOCATOR RULES" block for an LLM prompt.
     * Returns an empty string when no profile matches the URL.
     */
    public getLocatorRulesPrompt(url: string): string {
        const profile = this.getProfileForUrl(url);
        if (!profile) { return ''; }

        const lines: string[] = [];
        lines.push(`### CRITICAL LOCATOR RULES FOR ${profile.name.toUpperCase()} (${profile.urlPatterns[0]}):\n`);

        for (const [section, rules] of Object.entries(profile.locatorRules)) {
            lines.push(`**${section}:**`);
            for (const r of rules) {
                const note = r.note ? ` - ${r.note}` : '';
                lines.push(`- ${r.element}: ${r.locator}${note}`);
            }
            lines.push('');
        }

        if (profile.behaviourNotes && profile.behaviourNotes.length > 0) {
            lines.push('**Behaviour Notes:**');
            for (const note of profile.behaviourNotes) {
                lines.push(`- ${note}`);
            }
            lines.push('');
        }

        if (profile.exampleTest) {
            lines.push(`### Example ${profile.name} Test:`);
            lines.push('\\`\\`\\`typescript');
            lines.push(profile.exampleTest);
            lines.push('\\`\\`\\`');
        }

        return lines.join('\n');
    }

    /**
     * Build the "SITE-SPECIFIC FIXES" block for the test-healing prompt.
     * Returns an empty string when no profile matches.
     */
    public getHealingFixesPrompt(url: string): string {
        const profile = this.getProfileForUrl(url);
        if (!profile || !profile.healingFixes || profile.healingFixes.length === 0) { return ''; }

        const lines: string[] = [];
        lines.push(`${profile.name.toUpperCase()}-SPECIFIC FIXES:`);
        for (const fix of profile.healingFixes) {
            lines.push(`- ${fix.from} → ${fix.to}`);
        }

        if (profile.behaviourNotes && profile.behaviourNotes.length > 0) {
            lines.push('');
            for (const note of profile.behaviourNotes) {
                lines.push(`- ${note}`);
            }
        }

        return lines.join('\n');
    }

    /**
     * Build the site-specific locator section used in the automation-conversion prompt.
     * Returns an empty string when no profile matches.
     */
    public getAutomationLocatorsPrompt(url: string): string {
        const profile = this.getProfileForUrl(url);
        if (!profile) { return ''; }

        const lines: string[] = [];
        lines.push(`SITE-SPECIFIC LOCATORS FOR ${profile.name.toUpperCase()} (if URL contains ${profile.urlPatterns[0]}):`);
        for (const [_section, rules] of Object.entries(profile.locatorRules)) {
            for (const r of rules) {
                const note = r.note ? ` - ${r.note}` : '';
                lines.push(`   - ${r.element}: ${r.locator}${note}`);
            }
        }
        return lines.join('\n');
    }

    // ── loading ────────────────────────────────

    /** Load built-in profiles bundled with the extension (site-profiles/*.json). */
    private loadBuiltInProfiles(): void {
        const extDir = path.resolve(__dirname, '..');
        const builtInDir = path.join(extDir, 'site-profiles');
        this.loadProfilesFromDir(builtInDir);
    }

    /** Load workspace-level profiles from .playwright-agent/site-profiles/*.json. */
    private loadWorkspaceProfiles(): void {
        const folders = vscode.workspace.workspaceFolders;
        if (!folders || folders.length === 0) { return; }
        const wsDir = path.join(folders[0].uri.fsPath, '.playwright-agent', 'site-profiles');
        this.loadProfilesFromDir(wsDir);
    }

    private loadProfilesFromDir(dir: string): void {
        if (!fs.existsSync(dir)) { return; }
        const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
        for (const file of files) {
            try {
                const raw = fs.readFileSync(path.join(dir, file), 'utf-8');
                const profile: SiteProfile = JSON.parse(raw);
                if (profile.id && profile.urlPatterns) {
                    this.profiles.set(profile.id, profile);
                }
            } catch (err) {
                console.error(`Failed to load site profile ${file}:`, err);
            }
        }
    }

    /** Force-reload all profiles (e.g. after user edits a JSON file). */
    public reload(): void {
        this.profiles.clear();
        this.loadBuiltInProfiles();
        this.loadWorkspaceProfiles();
    }
}
