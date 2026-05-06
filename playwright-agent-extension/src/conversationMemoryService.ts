import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

// ── Types ───────────────────────────────────────────────────────────

/** A single message exchanged between user and agent */
export interface ConversationMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: string;
}

/** One complete conversation (generate / automate / heal session) */
export interface ConversationSession {
    id: string;
    url: string;
    action: 'generate' | 'automate' | 'execute' | 'heal' | 'generate-pom' | 'chat';
    messages: ConversationMessage[];
    startedAt: string;
    /** Summary of what happened – stored for quick recall */
    summary: string;
    /** Model that was used */
    model: string;
    /** Tags for easy retrieval (e.g. "login", "saucedemo") */
    tags: string[];
}

/** Learned patterns the agent remembers across sessions */
export interface LearnedPattern {
    id: string;
    /** Natural language description, e.g. "SauceDemo cart uses CSS locator" */
    description: string;
    /** Category for grouping */
    category: 'locator-fix' | 'test-pattern' | 'site-specific' | 'user-preference' | 'error-fix';
    /** Example code or context */
    example: string;
    /** How many times this pattern was observed / applied */
    hitCount: number;
    createdAt: string;
    lastUsedAt: string;
}

/** Persisted memory file structure */
interface MemoryStore {
    version: number;
    sessions: ConversationSession[];
    patterns: LearnedPattern[];
    /** Key–value preferences the user or agent has stored */
    preferences: Record<string, string>;
}

// ── Service ─────────────────────────────────────────────────────────

/**
 * Persistent memory for the Playwright Agent.
 *
 * Stores:
 *  • Conversation history (per-session messages)
 *  • Learned patterns (locator fixes, error-fix recipes)
 *  • User preferences
 *
 * Data is saved to a JSON file inside the workspace so it survives
 * extension reloads, VS Code restarts, and even git commits if desired.
 */
export class ConversationMemoryService {

    private store: MemoryStore;
    private filePath: string;
    private currentSessionId: string | null = null;
    private dirty = false;
    private saveTimer: ReturnType<typeof setTimeout> | null = null;

    /** Maximum number of sessions to keep (oldest pruned first) */
    private static readonly MAX_SESSIONS = 100;
    /** Maximum messages per session (oldest trimmed) */
    private static readonly MAX_MESSAGES_PER_SESSION = 50;

    constructor() {
        this.store = { version: 1, sessions: [], patterns: [], preferences: {} };
        this.filePath = this.resolveMemoryFilePath();
        this.load();
    }

    // ── Persistence ─────────────────────────────────────────────────

    private resolveMemoryFilePath(): string {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            const memoryDir = path.join(workspaceFolders[0].uri.fsPath, '.playwright-agent');
            if (!fs.existsSync(memoryDir)) {
                fs.mkdirSync(memoryDir, { recursive: true });
            }
            return path.join(memoryDir, 'memory.json');
        }
        // Fallback: extension global storage (temporary)
        return path.join(__dirname, '.playwright-agent-memory.json');
    }

    private load(): void {
        try {
            if (fs.existsSync(this.filePath)) {
                const raw = fs.readFileSync(this.filePath, 'utf-8');
                const parsed = JSON.parse(raw) as MemoryStore;
                if (parsed.version === 1) {
                    this.store = parsed;
                    console.log(`[Memory] Loaded ${this.store.sessions.length} sessions, ${this.store.patterns.length} patterns`);
                }
            }
        } catch (err) {
            console.error('[Memory] Failed to load memory file:', err);
        }
    }

    /** Debounced save – avoids hammering disk on rapid message adds */
    private scheduleSave(): void {
        this.dirty = true;
        if (this.saveTimer) { return; }
        this.saveTimer = setTimeout(() => {
            this.saveTimer = null;
            this.flushToDisk();
        }, 1000);
    }

    private flushToDisk(): void {
        if (!this.dirty) { return; }
        try {
            const dir = path.dirname(this.filePath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(this.filePath, JSON.stringify(this.store, null, 2), 'utf-8');
            this.dirty = false;
        } catch (err) {
            console.error('[Memory] Failed to save:', err);
        }
    }

    /** Force-save immediately (call on deactivate) */
    public flush(): void {
        if (this.saveTimer) {
            clearTimeout(this.saveTimer);
            this.saveTimer = null;
        }
        this.flushToDisk();
    }

    // ── Session Management ──────────────────────────────────────────

    /** Start a new conversation session and return its id */
    public startSession(url: string, action: ConversationSession['action']): string {
        const id = `session-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const session: ConversationSession = {
            id,
            url,
            action,
            messages: [],
            startedAt: new Date().toISOString(),
            summary: '',
            model: '',
            tags: this.extractTags(url)
        };
        this.store.sessions.push(session);
        this.currentSessionId = id;

        // Prune old sessions
        if (this.store.sessions.length > ConversationMemoryService.MAX_SESSIONS) {
            this.store.sessions = this.store.sessions.slice(-ConversationMemoryService.MAX_SESSIONS);
        }

        this.scheduleSave();
        return id;
    }

    /** Add a user or assistant message to the current (or specified) session */
    public addMessage(role: ConversationMessage['role'], content: string, sessionId?: string): void {
        const session = this.getSession(sessionId);
        if (!session) { return; }

        session.messages.push({
            role,
            content,
            timestamp: new Date().toISOString()
        });

        // Trim overly long sessions
        if (session.messages.length > ConversationMemoryService.MAX_MESSAGES_PER_SESSION) {
            session.messages = session.messages.slice(-ConversationMemoryService.MAX_MESSAGES_PER_SESSION);
        }

        this.scheduleSave();
    }

    /** Finalize a session with a summary and model name */
    public endSession(summary: string, model: string, sessionId?: string): void {
        const session = this.getSession(sessionId);
        if (!session) { return; }
        session.summary = summary;
        session.model = model;
        this.scheduleSave();
    }

    public getCurrentSessionId(): string | null {
        return this.currentSessionId;
    }

    private getSession(sessionId?: string): ConversationSession | undefined {
        const id = sessionId || this.currentSessionId;
        if (!id) { return undefined; }
        return this.store.sessions.find(s => s.id === id);
    }

    // ── Retrieval for LLM Context ───────────────────────────────────

    /**
     * Build a concise context string from past sessions for injecting into
     * the LLM system prompt.  Keeps token count manageable.
     *
     * @param url     Filter sessions relevant to this URL (optional)
     * @param action  Filter sessions by action type (optional)
     * @param limit   Max number of recent sessions to include
     */
    public buildContextForLLM(url?: string, action?: ConversationSession['action'], limit: number = 5): string {
        let sessions = [...this.store.sessions];

        // Filter by URL (fuzzy – same domain)
        if (url) {
            try {
                const targetHost = new URL(url).hostname;
                sessions = sessions.filter(s => {
                    try { return new URL(s.url).hostname === targetHost; }
                    catch { return false; }
                });
            } catch { /* keep all */ }
        }

        // Filter by action
        if (action) {
            sessions = sessions.filter(s => s.action === action);
        }

        // Take most recent N
        const recent = sessions.slice(-limit);
        if (recent.length === 0) { return ''; }

        const lines: string[] = [
            '## Agent Memory – Previous Sessions',
            ''
        ];

        for (const s of recent) {
            lines.push(`### Session (${s.action}) – ${s.startedAt}`);
            lines.push(`URL: ${s.url}`);
            if (s.model) { lines.push(`Model: ${s.model}`); }
            if (s.summary) { lines.push(`Summary: ${s.summary}`); }

            // Include only the last few messages as conversation snippet
            const msgSnippet = s.messages.slice(-6);
            if (msgSnippet.length > 0) {
                lines.push('Recent conversation:');
                for (const m of msgSnippet) {
                    const short = m.content.length > 300 ? m.content.slice(0, 300) + '…' : m.content;
                    lines.push(`  [${m.role}] ${short}`);
                }
            }
            lines.push('');
        }

        return lines.join('\n');
    }

    /**
     * Build a context string from learned patterns for the LLM.
     */
    public buildPatternsForLLM(category?: LearnedPattern['category']): string {
        let patterns = [...this.store.patterns];
        if (category) {
            patterns = patterns.filter(p => p.category === category);
        }
        // Sort by hit count descending — most useful first
        patterns.sort((a, b) => b.hitCount - a.hitCount);

        if (patterns.length === 0) { return ''; }

        const lines: string[] = [
            '## Learned Patterns from Previous Sessions',
            ''
        ];
        for (const p of patterns.slice(0, 15)) {
            lines.push(`- **${p.description}** (used ${p.hitCount}×)`);
            if (p.example) {
                lines.push(`  Example: ${p.example.slice(0, 200)}`);
            }
        }
        return lines.join('\n');
    }

    // ── Learned Patterns ────────────────────────────────────────────

    /**
     * Record or reinforce a learned pattern.
     * If a pattern with the same description already exists, bump its hitCount.
     */
    public learnPattern(
        description: string,
        category: LearnedPattern['category'],
        example: string = ''
    ): void {
        const existing = this.store.patterns.find(
            p => p.description.toLowerCase() === description.toLowerCase()
        );
        if (existing) {
            existing.hitCount++;
            existing.lastUsedAt = new Date().toISOString();
            if (example) { existing.example = example; }
        } else {
            this.store.patterns.push({
                id: `pat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                description,
                category,
                example,
                hitCount: 1,
                createdAt: new Date().toISOString(),
                lastUsedAt: new Date().toISOString()
            });
        }
        this.scheduleSave();
    }

    /** Auto-learn patterns from a heal cycle (old code → fixed code) */
    public learnFromHeal(originalCode: string, fixedCode: string, errorOutput: string): void {
        // Detect locator changes
        if (originalCode.includes('getByLabel') && !fixedCode.includes('getByLabel')) {
            this.learnPattern(
                'Replace getByLabel with getByPlaceholder on SauceDemo',
                'locator-fix',
                "getByLabel('Username') → getByPlaceholder('Username')"
            );
        }
        if (!originalCode.includes('.first()') && fixedCode.includes('.first()')) {
            this.learnPattern(
                'Add .first() when multiple matching elements exist',
                'locator-fix',
                "getByRole('button', { name: 'Add to cart' }).first().click()"
            );
        }
        if (!originalCode.includes('.shopping_cart_link') && fixedCode.includes('.shopping_cart_link')) {
            this.learnPattern(
                'Use CSS .shopping_cart_link for SauceDemo cart',
                'site-specific',
                "page.locator('.shopping_cart_link')"
            );
        }
        if (!originalCode.includes('Open Menu') && fixedCode.includes('Open Menu')) {
            this.learnPattern(
                'Must click Open Menu before Logout on SauceDemo',
                'site-specific',
                "await page.getByRole('button', { name: 'Open Menu' }).click();"
            );
        }
        if (errorOutput.includes('Epic sadface')) {
            this.learnPattern(
                'SauceDemo error messages always start with "Epic sadface: "',
                'site-specific',
                "getByText('Epic sadface: Username is required')"
            );
        }
    }

    // ── Preferences ─────────────────────────────────────────────────

    public setPreference(key: string, value: string): void {
        this.store.preferences[key] = value;
        this.scheduleSave();
    }

    public getPreference(key: string): string | undefined {
        return this.store.preferences[key];
    }

    public getAllPreferences(): Record<string, string> {
        return { ...this.store.preferences };
    }

    // ── Query Helpers ───────────────────────────────────────────────

    /** Get all sessions, newest first */
    public getAllSessions(): ConversationSession[] {
        return [...this.store.sessions].reverse();
    }

    /** Get sessions for a particular URL */
    public getSessionsForUrl(url: string): ConversationSession[] {
        try {
            const host = new URL(url).hostname;
            return this.store.sessions.filter(s => {
                try { return new URL(s.url).hostname === host; }
                catch { return false; }
            }).reverse();
        } catch {
            return [];
        }
    }

    /** Get all learned patterns */
    public getAllPatterns(): LearnedPattern[] {
        return [...this.store.patterns].sort((a, b) => b.hitCount - a.hitCount);
    }

    /** Get memory stats */
    public getStats(): { sessions: number; patterns: number; preferences: number; filePath: string } {
        return {
            sessions: this.store.sessions.length,
            patterns: this.store.patterns.length,
            preferences: Object.keys(this.store.preferences).length,
            filePath: this.filePath
        };
    }

    /** Clear all memory */
    public clearAll(): void {
        this.store = { version: 1, sessions: [], patterns: [], preferences: {} };
        this.flushToDisk();
    }

    /** Clear only sessions, keep patterns and preferences */
    public clearSessions(): void {
        this.store.sessions = [];
        this.scheduleSave();
    }

    // ── Helpers ─────────────────────────────────────────────────────

    private extractTags(url: string): string[] {
        const tags: string[] = [];
        try {
            const urlObj = new URL(url);
            tags.push(urlObj.hostname.replace('www.', '').split('.')[0]);
            const pathParts = urlObj.pathname.split('/').filter(Boolean);
            tags.push(...pathParts.slice(0, 2));
        } catch { /* ignore invalid urls */ }
        return tags;
    }
}
