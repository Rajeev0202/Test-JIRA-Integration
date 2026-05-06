import * as fs from 'fs';
import * as path from 'path';

/**
 * Memory entry for storing context and history
 */
export interface MemoryEntry {
    id: string;
    timestamp: string;
    type: 'session' | 'preference' | 'baseline' | 'conversation' | 'test_result';
    data: any;
    tags?: string[];
}

/**
 * Session history record
 */
export interface SessionRecord {
    sessionId: string;
    sessionName: string;
    startTime: string;
    endTime: string;
    screenshotCount: number;
    screenshotFolder: string;
    testName?: string;
    status?: 'passed' | 'failed' | 'pending';
    notes?: string;
}

/**
 * User preferences for screenshot capture
 */
export interface UserPreferences {
    outputDir: string;
    defaultFormat: 'png' | 'jpeg';
    fullPage: boolean;
    includeTimestamp: boolean;
    quality: number;
    autoCapture: boolean;
    captureOnNavigation: boolean;
    captureOnLoad: boolean;
}

/**
 * Baseline screenshot for comparison
 */
export interface BaselineScreenshot {
    name: string;
    url: string;
    filepath: string;
    createdAt: string;
    lastCompared?: string;
    matchThreshold: number;
}

/**
 * Conversation context for AI memory
 */
export interface ConversationContext {
    conversationId: string;
    messages: Array<{
        role: 'user' | 'assistant';
        content: string;
        timestamp: string;
    }>;
    extractedInfo: {
        testScenarios?: string[];
        pageObjects?: string[];
        preferences?: Partial<UserPreferences>;
        issues?: string[];
    };
}

/**
 * Agent Memory Store
 * 
 * Provides persistent memory for the Screenshot Agent to remember:
 * - Previous test sessions and their results
 * - User preferences and settings
 * - Baseline screenshots for comparison
 * - Conversation context and extracted information
 */
export class AgentMemory {
    private memoryDir: string;
    private memoryFile: string;
    private memory: {
        sessions: SessionRecord[];
        preferences: UserPreferences;
        baselines: BaselineScreenshot[];
        conversations: ConversationContext[];
        customData: Record<string, any>;
        lastUpdated: string;
    };

    constructor(memoryDir: string = './agent-memory') {
        this.memoryDir = memoryDir;
        this.memoryFile = path.join(memoryDir, 'agent-memory.json');
        this.memory = this.loadMemory();
    }

    /**
     * Initialize memory directory and load existing memory
     */
    private loadMemory(): typeof this.memory {
        // Create directory if it doesn't exist
        if (!fs.existsSync(this.memoryDir)) {
            fs.mkdirSync(this.memoryDir, { recursive: true });
        }

        // Load existing memory or create new
        if (fs.existsSync(this.memoryFile)) {
            try {
                const data = fs.readFileSync(this.memoryFile, 'utf-8');
                console.log(`[AgentMemory] Loaded memory from: ${this.memoryFile}`);
                return JSON.parse(data);
            } catch (error) {
                console.warn('[AgentMemory] Failed to load memory, creating new');
            }
        }

        // Default memory structure
        return {
            sessions: [],
            preferences: {
                outputDir: './screenshots',
                defaultFormat: 'png',
                fullPage: false,
                includeTimestamp: true,
                quality: 80,
                autoCapture: true,
                captureOnNavigation: true,
                captureOnLoad: true
            },
            baselines: [],
            conversations: [],
            customData: {},
            lastUpdated: new Date().toISOString()
        };
    }

    /**
     * Save memory to disk
     */
    private saveMemory(): void {
        this.memory.lastUpdated = new Date().toISOString();
        fs.writeFileSync(this.memoryFile, JSON.stringify(this.memory, null, 2));
    }

    // ==================== SESSION MANAGEMENT ====================

    /**
     * Record a new test session
     */
    recordSession(session: SessionRecord): void {
        this.memory.sessions.push(session);
        this.saveMemory();
        console.log(`[AgentMemory] Session recorded: ${session.sessionId}`);
    }

    /**
     * Get all previous sessions
     */
    getSessions(limit: number = 50): SessionRecord[] {
        return this.memory.sessions.slice(-limit);
    }

    /**
     * Get sessions by date range
     */
    getSessionsByDateRange(startDate: Date, endDate: Date): SessionRecord[] {
        return this.memory.sessions.filter(s => {
            const sessionDate = new Date(s.startTime);
            return sessionDate >= startDate && sessionDate <= endDate;
        });
    }

    /**
     * Get sessions by test name
     */
    getSessionsByTest(testName: string): SessionRecord[] {
        return this.memory.sessions.filter(s => 
            s.testName?.toLowerCase().includes(testName.toLowerCase())
        );
    }

    /**
     * Get session statistics
     */
    getSessionStats(): {
        totalSessions: number;
        totalScreenshots: number;
        passedTests: number;
        failedTests: number;
        recentSessions: SessionRecord[];
    } {
        const sessions = this.memory.sessions;
        return {
            totalSessions: sessions.length,
            totalScreenshots: sessions.reduce((sum, s) => sum + s.screenshotCount, 0),
            passedTests: sessions.filter(s => s.status === 'passed').length,
            failedTests: sessions.filter(s => s.status === 'failed').length,
            recentSessions: sessions.slice(-5)
        };
    }

    // ==================== PREFERENCES MANAGEMENT ====================

    /**
     * Get user preferences
     */
    getPreferences(): UserPreferences {
        return { ...this.memory.preferences };
    }

    /**
     * Update user preferences
     */
    updatePreferences(prefs: Partial<UserPreferences>): void {
        this.memory.preferences = {
            ...this.memory.preferences,
            ...prefs
        };
        this.saveMemory();
        console.log('[AgentMemory] Preferences updated');
    }

    // ==================== BASELINE MANAGEMENT ====================

    /**
     * Add a baseline screenshot for comparison
     */
    addBaseline(baseline: BaselineScreenshot): void {
        // Remove existing baseline with same name
        this.memory.baselines = this.memory.baselines.filter(b => b.name !== baseline.name);
        this.memory.baselines.push(baseline);
        this.saveMemory();
        console.log(`[AgentMemory] Baseline added: ${baseline.name}`);
    }

    /**
     * Get baseline by name
     */
    getBaseline(name: string): BaselineScreenshot | undefined {
        return this.memory.baselines.find(b => b.name === name);
    }

    /**
     * Get all baselines
     */
    getAllBaselines(): BaselineScreenshot[] {
        return [...this.memory.baselines];
    }

    /**
     * Update baseline comparison timestamp
     */
    updateBaselineComparison(name: string): void {
        const baseline = this.memory.baselines.find(b => b.name === name);
        if (baseline) {
            baseline.lastCompared = new Date().toISOString();
            this.saveMemory();
        }
    }

    // ==================== CONVERSATION CONTEXT ====================

    /**
     * Start a new conversation
     */
    startConversation(): string {
        const conversationId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this.memory.conversations.push({
            conversationId,
            messages: [],
            extractedInfo: {}
        });
        this.saveMemory();
        return conversationId;
    }

    /**
     * Add message to conversation
     */
    addMessage(conversationId: string, role: 'user' | 'assistant', content: string): void {
        const conversation = this.memory.conversations.find(c => c.conversationId === conversationId);
        if (conversation) {
            conversation.messages.push({
                role,
                content,
                timestamp: new Date().toISOString()
            });
            this.saveMemory();
        }
    }

    /**
     * Get conversation by ID
     */
    getConversation(conversationId: string): ConversationContext | undefined {
        return this.memory.conversations.find(c => c.conversationId === conversationId);
    }

    /**
     * Get recent conversations
     */
    getRecentConversations(limit: number = 10): ConversationContext[] {
        return this.memory.conversations.slice(-limit);
    }

    /**
     * Extract and store information from conversation
     */
    extractInfo(conversationId: string, info: ConversationContext['extractedInfo']): void {
        const conversation = this.memory.conversations.find(c => c.conversationId === conversationId);
        if (conversation) {
            conversation.extractedInfo = {
                ...conversation.extractedInfo,
                ...info
            };
            this.saveMemory();
        }
    }

    // ==================== CUSTOM DATA ====================

    /**
     * Store custom data
     */
    setCustomData(key: string, value: any): void {
        this.memory.customData[key] = value;
        this.saveMemory();
    }

    /**
     * Get custom data
     */
    getCustomData(key: string): any {
        return this.memory.customData[key];
    }

    /**
     * Delete custom data
     */
    deleteCustomData(key: string): void {
        delete this.memory.customData[key];
        this.saveMemory();
    }

    // ==================== MEMORY SUMMARY ====================

    /**
     * Get a summary of all stored memory
     */
    getMemorySummary(): string {
        const stats = this.getSessionStats();
        const prefs = this.getPreferences();
        const baselines = this.getAllBaselines();
        const conversations = this.getRecentConversations(3);

        return `
📊 **Agent Memory Summary**
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📸 **Screenshot Sessions:**
   • Total Sessions: ${stats.totalSessions}
   • Total Screenshots: ${stats.totalScreenshots}
   • Passed Tests: ${stats.passedTests}
   • Failed Tests: ${stats.failedTests}

⚙️ **Current Preferences:**
   • Output Dir: ${prefs.outputDir}
   • Format: ${prefs.defaultFormat}
   • Full Page: ${prefs.fullPage}
   • Auto-Capture: ${prefs.autoCapture}

🖼️ **Baselines:**
   • Total Baselines: ${baselines.length}
   ${baselines.slice(0, 3).map(b => `• ${b.name}`).join('\n   ')}

💬 **Recent Conversations:**
   • Total: ${this.memory.conversations.length}
   ${conversations.map(c => `• ${c.conversationId.substring(0, 15)}... (${c.messages.length} messages)`).join('\n   ')}

🕐 Last Updated: ${this.memory.lastUpdated}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        `.trim();
    }

    /**
     * Clear all memory (use with caution!)
     */
    clearMemory(): void {
        this.memory = {
            sessions: [],
            preferences: this.memory.preferences, // Keep preferences
            baselines: [],
            conversations: [],
            customData: {},
            lastUpdated: new Date().toISOString()
        };
        this.saveMemory();
        console.log('[AgentMemory] Memory cleared (preferences retained)');
    }

    /**
     * Export memory to file
     */
    exportMemory(exportPath: string): void {
        fs.writeFileSync(exportPath, JSON.stringify(this.memory, null, 2));
        console.log(`[AgentMemory] Memory exported to: ${exportPath}`);
    }

    /**
     * Import memory from file
     */
    importMemory(importPath: string): void {
        if (fs.existsSync(importPath)) {
            const data = fs.readFileSync(importPath, 'utf-8');
            this.memory = JSON.parse(data);
            this.saveMemory();
            console.log(`[AgentMemory] Memory imported from: ${importPath}`);
        }
    }
}

// Export singleton instance for easy access
let _memoryInstance: AgentMemory | null = null;

export function getAgentMemory(memoryDir?: string): AgentMemory {
    if (!_memoryInstance) {
        _memoryInstance = new AgentMemory(memoryDir);
    }
    return _memoryInstance;
}

export function resetAgentMemory(): void {
    _memoryInstance = null;
}
