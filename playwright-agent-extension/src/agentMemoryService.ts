import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Conversation message
 */
export interface ConversationMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
    metadata?: {
        url?: string;
        testGenerated?: boolean;
        pomGenerated?: boolean;
        bddGenerated?: boolean;
        modelUsed?: string;
    };
}

/**
 * Conversation session
 */
export interface ConversationSession {
    id: string;
    startTime: string;
    endTime?: string;
    messages: ConversationMessage[];
    context: {
        urls: string[];
        testFiles: string[];
        pageObjects: string[];
        featureFiles: string[];
    };
    summary?: string;
}

/**
 * Generated artifact record
 */
export interface GeneratedArtifact {
    id: string;
    type: 'test' | 'pom' | 'bdd' | 'manual-test';
    filePath: string;
    fileName: string;
    url?: string;
    createdAt: string;
    prompt?: string;
    className?: string;
}

/**
 * User preferences
 */
export interface AgentPreferences {
    defaultUrl?: string;
    preferredModel?: string;
    autoCapturePage?: boolean;
    generatePOM?: boolean;
    generateBDD?: boolean;
    outputFormat?: 'playwright' | 'bdd' | 'both';
    screenshotOnNavigation?: boolean;
    theme?: 'light' | 'dark';
}

/**
 * Learned pattern from user interactions
 */
export interface LearnedPattern {
    type: 'locator' | 'assertion' | 'flow' | 'naming';
    pattern: string;
    examples: string[];
    frequency: number;
    lastUsed: string;
}

/**
 * Complete memory store structure
 */
export interface AgentMemoryStore {
    version: string;
    lastUpdated: string;
    
    // Conversation history
    conversations: ConversationSession[];
    currentSessionId: string | null;
    
    // Generated artifacts
    artifacts: GeneratedArtifact[];
    
    // User preferences
    preferences: AgentPreferences;
    
    // Learned patterns
    patterns: LearnedPattern[];
    
    // Quick access data
    recentUrls: string[];
    recentPrompts: string[];
    frequentActions: Record<string, number>;
    
    // Statistics
    stats: {
        totalConversations: number;
        totalTestsGenerated: number;
        totalPOMsGenerated: number;
        totalBDDGenerated: number;
        totalMessages: number;
    };
}

/**
 * AgentMemoryService - Provides persistent memory for the Playwright Agent
 * 
 * Features:
 * - Stores conversation history across sessions
 * - Remembers user preferences and patterns
 * - Tracks generated artifacts (tests, POMs, BDD files)
 * - Learns from user interactions
 * - Provides context for better responses
 */
export class AgentMemoryService {
    private memoryDir: string;
    private memoryFile: string;
    private memory: AgentMemoryStore;
    private outputChannel: vscode.OutputChannel;
    private autoSaveInterval: NodeJS.Timeout | null = null;

    constructor(context: vscode.ExtensionContext) {
        // Store memory in the extension's global storage
        this.memoryDir = path.join(context.globalStorageUri.fsPath, 'memory');
        this.memoryFile = path.join(this.memoryDir, 'agent-memory.json');
        this.outputChannel = vscode.window.createOutputChannel('Playwright Agent Memory');
        
        // Ensure directory exists
        if (!fs.existsSync(this.memoryDir)) {
            fs.mkdirSync(this.memoryDir, { recursive: true });
        }
        
        this.memory = this.loadMemory();
        this.startAutoSave();
        
        this.log(`Memory loaded. ${this.memory.stats.totalConversations} conversations, ${this.memory.stats.totalMessages} messages stored.`);
    }

    private log(message: string): void {
        const timestamp = new Date().toLocaleTimeString();
        console.log(`[AgentMemory] ${message}`);
        this.outputChannel.appendLine(`[${timestamp}] ${message}`);
    }

    /**
     * Load memory from disk
     */
    private loadMemory(): AgentMemoryStore {
        if (fs.existsSync(this.memoryFile)) {
            try {
                const data = fs.readFileSync(this.memoryFile, 'utf-8');
                return JSON.parse(data);
            } catch (error) {
                this.log('Failed to load memory, creating new store');
            }
        }

        // Default memory structure
        return {
            version: '1.0.0',
            lastUpdated: new Date().toISOString(),
            conversations: [],
            currentSessionId: null,
            artifacts: [],
            preferences: {
                generatePOM: true,
                generateBDD: true,
                autoCapturePage: true,
                outputFormat: 'both'
            },
            patterns: [],
            recentUrls: [],
            recentPrompts: [],
            frequentActions: {},
            stats: {
                totalConversations: 0,
                totalTestsGenerated: 0,
                totalPOMsGenerated: 0,
                totalBDDGenerated: 0,
                totalMessages: 0
            }
        };
    }

    /**
     * Save memory to disk
     */
    private saveMemory(): void {
        this.memory.lastUpdated = new Date().toISOString();
        try {
            fs.writeFileSync(this.memoryFile, JSON.stringify(this.memory, null, 2));
        } catch (error) {
            this.log(`Failed to save memory: ${error}`);
        }
    }

    /**
     * Start auto-save interval
     */
    private startAutoSave(): void {
        // Auto-save every 30 seconds
        this.autoSaveInterval = setInterval(() => {
            this.saveMemory();
        }, 30000);
    }

    /**
     * Dispose and save
     */
    dispose(): void {
        if (this.autoSaveInterval) {
            clearInterval(this.autoSaveInterval);
        }
        this.saveMemory();
        this.log('Memory service disposed and saved');
    }

    // ==================== CONVERSATION MANAGEMENT ====================

    /**
     * Start a new conversation session
     */
    startConversation(): string {
        const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        const session: ConversationSession = {
            id: sessionId,
            startTime: new Date().toISOString(),
            messages: [],
            context: {
                urls: [],
                testFiles: [],
                pageObjects: [],
                featureFiles: []
            }
        };

        this.memory.conversations.push(session);
        this.memory.currentSessionId = sessionId;
        this.memory.stats.totalConversations++;
        this.saveMemory();
        
        this.log(`Started new conversation: ${sessionId}`);
        return sessionId;
    }

    /**
     * Get current session or start new one
     */
    getCurrentSession(): ConversationSession {
        if (this.memory.currentSessionId) {
            const session = this.memory.conversations.find(c => c.id === this.memory.currentSessionId);
            if (session) {
                return session;
            }
        }
        
        // Start new session if none exists
        const sessionId = this.startConversation();
        return this.memory.conversations.find(c => c.id === sessionId)!;
    }

    /**
     * Add message to current conversation
     */
    addMessage(role: 'user' | 'assistant', content: string, metadata?: ConversationMessage['metadata']): void {
        const session = this.getCurrentSession();
        
        const message: ConversationMessage = {
            role,
            content,
            timestamp: new Date().toISOString(),
            metadata
        };

        session.messages.push(message);
        this.memory.stats.totalMessages++;

        // Track URLs
        if (metadata?.url && !session.context.urls.includes(metadata.url)) {
            session.context.urls.push(metadata.url);
            this.addRecentUrl(metadata.url);
        }

        // Track prompts (user messages)
        if (role === 'user') {
            this.addRecentPrompt(content);
        }

        this.saveMemory();
    }

    /**
     * Get conversation history for context
     */
    getConversationContext(maxMessages: number = 10): string {
        const session = this.getCurrentSession();
        const recentMessages = session.messages.slice(-maxMessages);
        
        if (recentMessages.length === 0) {
            return '';
        }

        let context = '\n--- Previous Conversation Context ---\n';
        for (const msg of recentMessages) {
            const role = msg.role === 'user' ? 'User' : 'Assistant';
            const truncatedContent = msg.content.length > 500 
                ? msg.content.substring(0, 500) + '...' 
                : msg.content;
            context += `${role}: ${truncatedContent}\n\n`;
        }
        context += '--- End of Previous Context ---\n';

        return context;
    }

    /**
     * Get all sessions summary
     */
    getSessionsSummary(): Array<{ id: string; date: string; messageCount: number; urls: string[] }> {
        return this.memory.conversations.map(c => ({
            id: c.id,
            date: new Date(c.startTime).toLocaleDateString(),
            messageCount: c.messages.length,
            urls: c.context.urls
        }));
    }

    // ==================== ARTIFACT TRACKING ====================

    /**
     * Record a generated artifact
     */
    recordArtifact(artifact: Omit<GeneratedArtifact, 'id' | 'createdAt'>): void {
        const record: GeneratedArtifact = {
            ...artifact,
            id: `artifact_${Date.now()}`,
            createdAt: new Date().toISOString()
        };

        this.memory.artifacts.push(record);

        // Update stats
        switch (artifact.type) {
            case 'test':
                this.memory.stats.totalTestsGenerated++;
                break;
            case 'pom':
                this.memory.stats.totalPOMsGenerated++;
                break;
            case 'bdd':
                this.memory.stats.totalBDDGenerated++;
                break;
        }

        // Update current session context
        const session = this.getCurrentSession();
        if (artifact.type === 'test' || artifact.type === 'manual-test') {
            session.context.testFiles.push(artifact.filePath);
        } else if (artifact.type === 'pom') {
            session.context.pageObjects.push(artifact.filePath);
        } else if (artifact.type === 'bdd') {
            session.context.featureFiles.push(artifact.filePath);
        }

        this.saveMemory();
        this.log(`Recorded artifact: ${artifact.type} - ${artifact.fileName}`);
    }

    /**
     * Get artifacts by type
     */
    getArtifacts(type?: GeneratedArtifact['type']): GeneratedArtifact[] {
        if (type) {
            return this.memory.artifacts.filter(a => a.type === type);
        }
        return [...this.memory.artifacts];
    }

    /**
     * Get artifacts for a URL
     */
    getArtifactsForUrl(url: string): GeneratedArtifact[] {
        return this.memory.artifacts.filter(a => a.url === url);
    }

    // ==================== PREFERENCES ====================

    /**
     * Get preferences
     */
    getPreferences(): AgentPreferences {
        return { ...this.memory.preferences };
    }

    /**
     * Update preferences
     */
    updatePreferences(prefs: Partial<AgentPreferences>): void {
        this.memory.preferences = {
            ...this.memory.preferences,
            ...prefs
        };
        this.saveMemory();
        this.log('Preferences updated');
    }

    // ==================== LEARNING & PATTERNS ====================

    /**
     * Record a learned pattern
     */
    learnPattern(type: LearnedPattern['type'], pattern: string, example: string): void {
        const existing = this.memory.patterns.find(p => p.type === type && p.pattern === pattern);
        
        if (existing) {
            existing.frequency++;
            existing.lastUsed = new Date().toISOString();
            if (!existing.examples.includes(example)) {
                existing.examples.push(example);
                if (existing.examples.length > 5) {
                    existing.examples.shift();
                }
            }
        } else {
            this.memory.patterns.push({
                type,
                pattern,
                examples: [example],
                frequency: 1,
                lastUsed: new Date().toISOString()
            });
        }

        this.saveMemory();
    }

    /**
     * Get patterns by type
     */
    getPatterns(type?: LearnedPattern['type']): LearnedPattern[] {
        const patterns = type 
            ? this.memory.patterns.filter(p => p.type === type)
            : this.memory.patterns;
        
        return patterns.sort((a, b) => b.frequency - a.frequency);
    }

    // ==================== RECENT ITEMS ====================

    /**
     * Add recent URL
     */
    private addRecentUrl(url: string): void {
        this.memory.recentUrls = this.memory.recentUrls.filter(u => u !== url);
        this.memory.recentUrls.unshift(url);
        if (this.memory.recentUrls.length > 20) {
            this.memory.recentUrls.pop();
        }
    }

    /**
     * Get recent URLs
     */
    getRecentUrls(limit: number = 10): string[] {
        return this.memory.recentUrls.slice(0, limit);
    }

    /**
     * Add recent prompt
     */
    private addRecentPrompt(prompt: string): void {
        const shortPrompt = prompt.substring(0, 200);
        this.memory.recentPrompts = this.memory.recentPrompts.filter(p => p !== shortPrompt);
        this.memory.recentPrompts.unshift(shortPrompt);
        if (this.memory.recentPrompts.length > 20) {
            this.memory.recentPrompts.pop();
        }
    }

    /**
     * Get recent prompts
     */
    getRecentPrompts(limit: number = 10): string[] {
        return this.memory.recentPrompts.slice(0, limit);
    }

    /**
     * Track frequent action
     */
    trackAction(action: string): void {
        this.memory.frequentActions[action] = (this.memory.frequentActions[action] || 0) + 1;
        this.saveMemory();
    }

    /**
     * Get most frequent actions
     */
    getFrequentActions(limit: number = 5): Array<{ action: string; count: number }> {
        return Object.entries(this.memory.frequentActions)
            .map(([action, count]) => ({ action, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, limit);
    }

    // ==================== STATISTICS & SUMMARY ====================

    /**
     * Get memory statistics
     */
    getStats(): AgentMemoryStore['stats'] {
        return { ...this.memory.stats };
    }

    /**
     * Get full memory summary for display
     */
    getMemorySummary(): string {
        const stats = this.memory.stats;
        const prefs = this.memory.preferences;
        const recentUrls = this.getRecentUrls(5);
        const recentActions = this.getFrequentActions(5);

        return `
📊 **Agent Memory Summary**
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💬 **Conversations:**
   • Total Sessions: ${stats.totalConversations}
   • Total Messages: ${stats.totalMessages}

📝 **Generated Artifacts:**
   • Tests: ${stats.totalTestsGenerated}
   • Page Objects: ${stats.totalPOMsGenerated}
   • BDD Features: ${stats.totalBDDGenerated}

🔗 **Recent URLs:**
   ${recentUrls.map(u => `• ${u}`).join('\n   ') || '• None'}

⚡ **Frequent Actions:**
   ${recentActions.map(a => `• ${a.action}: ${a.count}x`).join('\n   ') || '• None'}

⚙️ **Preferences:**
   • Generate POM: ${prefs.generatePOM ? 'Yes' : 'No'}
   • Generate BDD: ${prefs.generateBDD ? 'Yes' : 'No'}
   • Auto Capture: ${prefs.autoCapturePage ? 'Yes' : 'No'}

🕐 Last Updated: ${new Date(this.memory.lastUpdated).toLocaleString()}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        `.trim();
    }

    /**
     * Get context enrichment for LLM prompts
     * This helps the agent remember and use past context
     */
    getContextEnrichment(): string {
        const session = this.getCurrentSession();
        const patterns = this.getPatterns().slice(0, 5);
        const artifacts = this.memory.artifacts.slice(-5);

        let enrichment = '';

        // Add conversation context
        if (session.messages.length > 0) {
            enrichment += '\n[Memory Context]\n';
            enrichment += `Current session has ${session.messages.length} messages.\n`;
            
            if (session.context.urls.length > 0) {
                enrichment += `URLs discussed: ${session.context.urls.join(', ')}\n`;
            }
            
            if (session.context.testFiles.length > 0) {
                enrichment += `Tests generated: ${session.context.testFiles.length} files\n`;
            }
        }

        // Add learned patterns
        if (patterns.length > 0) {
            enrichment += '\n[Learned Patterns]\n';
            for (const p of patterns) {
                enrichment += `${p.type}: ${p.pattern} (used ${p.frequency}x)\n`;
            }
        }

        // Add recent artifacts
        if (artifacts.length > 0) {
            enrichment += '\n[Recent Work]\n';
            for (const a of artifacts) {
                enrichment += `${a.type}: ${a.fileName}\n`;
            }
        }

        return enrichment;
    }

    /**
     * Clear all memory (use with caution!)
     */
    clearMemory(): void {
        this.memory = {
            version: '1.0.0',
            lastUpdated: new Date().toISOString(),
            conversations: [],
            currentSessionId: null,
            artifacts: [],
            preferences: this.memory.preferences, // Keep preferences
            patterns: [],
            recentUrls: [],
            recentPrompts: [],
            frequentActions: {},
            stats: {
                totalConversations: 0,
                totalTestsGenerated: 0,
                totalPOMsGenerated: 0,
                totalBDDGenerated: 0,
                totalMessages: 0
            }
        };
        this.saveMemory();
        this.log('Memory cleared (preferences retained)');
    }

    /**
     * Export memory to file
     */
    exportMemory(exportPath: string): void {
        fs.writeFileSync(exportPath, JSON.stringify(this.memory, null, 2));
        this.log(`Memory exported to: ${exportPath}`);
    }
}

// Singleton instance
let _memoryInstance: AgentMemoryService | null = null;

export function initializeMemoryService(context: vscode.ExtensionContext): AgentMemoryService {
    if (!_memoryInstance) {
        _memoryInstance = new AgentMemoryService(context);
    }
    return _memoryInstance;
}

export function getMemoryService(): AgentMemoryService | null {
    return _memoryInstance;
}

export function disposeMemoryService(): void {
    if (_memoryInstance) {
        _memoryInstance.dispose();
        _memoryInstance = null;
    }
}
