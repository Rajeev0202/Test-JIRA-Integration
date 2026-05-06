# Playwright Agent — AI-Powered Test Automation
### Presentation Deck

---

## Slide 1: Title Slide

# 🎭 Playwright Agent
### AI-Powered End-to-End Test Automation

**Transforming Natural Language into Production-Ready Playwright Tests**

- Intelligent Test Generation | Self-Healing | One-Click Execution
- Built with: VS Code Extension + Playwright MCP + LLM Integration

---

## Slide 2: The Problem We Solve

### Challenges in Traditional E2E Test Automation

| Challenge | Impact |
|-----------|--------|
| **Manual test scripting** is slow and error-prone | Delays in release cycles |
| **Tests break** when UI changes even slightly | High maintenance overhead |
| **Knowledge barrier** — requires Playwright expertise | Limited team adoption |
| **No self-recovery** — failures need manual intervention | Increased debugging time |
| **Disconnected workflow** — separate tools for write/run/report | Context switching |

### Our Solution
> An AI Agent that **understands your application**, **generates robust tests** from plain English, and **self-heals** when tests break — all within VS Code.

---

## Slide 3: What is Playwright Agent?

### An AI-Powered VS Code Extension for Test Automation

Playwright Agent is an **intelligent testing assistant** that:

1. **Analyzes** your web application via Playwright MCP (Model Context Protocol)
2. **Generates** production-ready Playwright TypeScript tests from natural language
3. **Executes** tests with real-time results and HTML reporting
4. **Self-heals** by re-analyzing the page and fixing broken locators on failure

### Key Differentiators
- **Zero external API keys** needed (uses VS Code Copilot natively)
- **Real page analysis** — not guessing, but reading the actual DOM/accessibility tree
- **Instructions-driven** — customizable via `.github/agents/playwright-agent.md`
- **Dual UI** — VS Code Sidebar + Standalone Browser UI

---

## Slide 4: Tech Stack Overview

### Core Technologies

```
┌─────────────────────────────────────────────────────────┐
│                    TECH STACK                            │
├──────────────────┬──────────────────────────────────────┤
│  Language         │  TypeScript + JavaScript             │
│  Runtime          │  Node.js 20+                         │
│  Test Framework   │  Playwright 1.58                     │
│  IDE Integration  │  VS Code Extension API (v1.85+)      │
│  AI/LLM           │  GitHub Copilot / OpenAI / Azure AI  │
│  Protocol         │  Model Context Protocol (MCP)        │
│  Browser Engine   │  Chromium (via Playwright)            │
│  UI Frontend      │  HTML5, CSS3, Vanilla JS             │
│  Backend Server   │  Express.js (standalone UI)           │
│  Reporting        │  Custom HTML Reporter + Playwright HTML│
│  Data Export      │  XLSX (Excel) for test specs          │
│  Communication    │  JSON-RPC over stdio (MCP)            │
│  Build Tool       │  TypeScript Compiler (tsc)            │
└──────────────────┴──────────────────────────────────────┘
```

---

## Slide 5: Architecture — High Level

### System Architecture Diagram

```
  ┌───────────────────────┐
  │   Browser UI          │
  │   (localhost:3001)                       │
  │  URL + Description    │
  │  [Generate][Execute]  │
  │  [Automate][Heal]     │
  │  Code Preview         │
  │  Test Results         │
  └───────────┬───────────┘
              │ HTTP REST API
              ▼
┌──────────────────────────────────────────────────────────────────┐
│                        VS CODE IDE                               │
                                                             │
│  ┌──────────────────┐    ┌───────────────────────────────────┐  │
│  │  Extension Core  │◄──►│  Local HTTP Server (:3001)        │  │
│  │  (extension.ts)  │    │  Serves UI + handles API requests │  │
│  └────────┬─────────┘    └───────────────────────────────────┘  │
│           │                                                     │
│     ┌─────┴──────┐                                              │
│     │            │                                              │
│     ▼            ▼                                              │
│  ┌─────────────────┐  ┌──────────────────┐                     │
│  │  CopilotLLM     │  │  Playwright      │                     │
│  │  Service         │  │  Service         │                     │
│  │                 │  │                  │                     │
│  │  Builds prompt: │  │  • Save test file│                     │
│  │  • User input   │  │  • Enhance code  │                     │
│  │  • MCP snapshot │  │  • Execute tests │                     │
│  │  • Instructions │  │  • Parse results │                     │
│  │    (.md file)   │  │  • Export Excel  │                     │
│  └────────┬────────┘  └──────────────────┘                     │
│           │                                                     │
│           ▼                                                     │
│  ┌──────────────────┐                                           │
│  │  MCPBrowser      │                                           │
│  │  Service         │ ─── JSON-RPC/stdio ──►  @playwright/mcp  │
│  │  (Page Analysis) │                         (MCP Server)      │
│  └──────────────────┘                              │            │
│                                                    │            │
└────────────────────────────────────────────────────┼────────────┘
                                                     │
                                              Launches Chromium
                                                     │
                                                     ▼
                                           ┌──────────────────┐
                                           │  Target Web App  │
                                           │  (e.g. SauceDemo)│
                                           └──────────────────┘
```

---

## Slide 6: Component Deep-Dive

### Extension Components & Their Roles

| Component | File | Responsibility |
|-----------|------|---------------|
| **Extension Core** | `extension.ts` | Activates extension, registers commands, initializes all services |
| **CopilotLLM Service** | `copilotService.ts` | Interfaces with VS Code Language Model API (Copilot), builds prompts with MCP snapshots + instructions |
| **MCP Browser Service** | `mcpBrowserService.ts` | Navigates to pages, captures accessibility trees, extracts forms/buttons/inputs/headings |
| **Playwright MCP Client** | `playwrightMCPClient.ts` | Manages JSON-RPC communication with `@playwright/mcp` server over stdio |
| **Playwright Service** | `playwrightService.ts` | Saves test files, enhances code, executes tests via terminal, parses results, exports to Excel |
| **Webview Provider** | `webviewProvider.ts` | Renders VS Code sidebar UI, handles generate/automate/execute/heal messages |
| **Local HTTP Server** | `localServer.ts` | Serves standalone browser UI on port 3001, bridges external UI with VS Code services |
| **Screenshot Service** | `screenshot-service.ts` | Automated screenshot capture during navigation for QA documentation |
| **HTML Reporter** | `html-link-reporter.ts` | Custom Playwright reporter generating interlinked HTML + JSON result files |

---

## Slide 7: Data Flow — End-to-End

### How a Test Goes from Idea to Execution

```
Step 1: USER INPUT
   │  "Test login with valid credentials on saucedemo.com"
   │
   ▼
Step 2: PAGE ANALYSIS (Playwright MCP)
   │  ┌─────────────────────────────────────┐
   │  │ MCP Server launches Chromium         │
   │  │ → Navigates to target URL            │
   │  │ → Captures Accessibility Tree        │
   │  │ → Extracts: forms, buttons, inputs,  │
   │  │   headings, links, placeholders      │
   │  └─────────────────────────────────────┘
   │
   ▼
Step 3: PROMPT CONSTRUCTION
   │  ┌─────────────────────────────────────┐
   │  │ User requirement                     │
   │  │ + Page snapshot (live DOM data)      │
   │  │ + Instructions (.github/agents/*.md) │
   │  │ + Locator rules & best practices     │
   │  │ = Complete context for LLM           │
   │  └─────────────────────────────────────┘
   │
   ▼
Step 4: LLM GENERATION
   │  ┌─────────────────────────────────────┐
   │  │ VS Code Copilot Language Model API   │
   │  │ → Generates TypeScript test code     │
   │  │ → Role-based locators               │
   │  │ → Auto-retrying assertions           │
   │  │ → test.step() grouping              │
   │  └─────────────────────────────────────┘
   │
   ▼
Step 5: SAVE & ENHANCE
   │  ┌─────────────────────────────────────┐
   │  │ Code saved to tests/<name>.spec.ts   │
   │  │ → Auto-imports added                 │
   │  │ → Code formatting applied            │
   │  │ → File opened in VS Code editor      │
   │  └─────────────────────────────────────┘
   │
   ▼
Step 6: EXECUTION
   │  ┌─────────────────────────────────────┐
   │  │ npx playwright test <file>           │
   │  │ → Real browser (headed Chromium)     │
   │  │ → Real-time terminal output          │
   │  │ → Screenshots on failure             │
   │  │ → HTML report auto-generated         │
   │  └─────────────────────────────────────┘
   │
   ▼
Step 7: RESULTS & SELF-HEALING
   │  ┌─────────────────────────────────────┐
   │  │ ✅ Pass → Show results + HTML report │
   │  │ ❌ Fail → Self-Healing Loop:         │
   │  │    → Re-capture page snapshot        │
   │  │    → Analyze error + new DOM         │
   │  │    → LLM fixes broken locators       │
   │  │    → Re-execute automatically        │
   │  └─────────────────────────────────────┘
```

---

## Slide 8: The Self-Healing Loop

### Intelligent Auto-Recovery from Test Failures

```
    ┌──────────────────────────┐
    │    Test Execution         │
    └─────────┬────────────────┘
              │
         PASS │      FAIL
         ┌────┴─────────┐
         │               │
         ▼               ▼
   ┌──────────┐   ┌──────────────────┐
   │ Report   │   │ Capture Error    │
   │ Results  │   │ + Error Message  │
   └──────────┘   └────────┬─────────┘
                           │
                           ▼
                  ┌──────────────────┐
                  │ Re-capture Page  │
                  │ via MCP Snapshot │
                  └────────┬─────────┘
                           │
                           ▼
                  ┌──────────────────┐
                  │ Send to LLM:     │
                  │ Error + New DOM  │
                  │ + Original Code  │
                  └────────┬─────────┘
                           │
                           ▼
                  ┌──────────────────┐
                  │ LLM Generates    │
                  │ Fixed Test Code  │
                  └────────┬─────────┘
                           │
                           ▼
                  ┌──────────────────┐
                  │ Re-Execute Test  │──── Loop until pass
                  └──────────────────┘     or max retries
```

---

## Slide 9: Model Context Protocol (MCP) Integration

### How MCP Powers Intelligent Page Analysis

**What is MCP?**
- Open protocol by Anthropic for connecting AI models to external tools
- Provides structured access to browser state and actions

**Our MCP Implementation:**

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **MCP Server** | `@playwright/mcp` (official) | Runs Chromium, exposes browser tools |
| **Transport** | JSON-RPC over stdio | Communication between extension and MCP server |
| **MCP Client** | `playwrightMCPClient.ts` | Sends requests, parses responses |
| **Browser Service** | `mcpBrowserService.ts` | High-level API for page analysis |

**MCP Tools Used:**
- `browser_navigate` — Navigate to a URL
- `browser_snapshot` — Capture accessibility tree (ARIA snapshot)
- `browser_click` / `browser_fill` — Interact with elements
- `browser_evaluate` — Run JavaScript on the page

**Key Benefit:** Tests are generated from the **real page structure**, not guesses — resulting in accurate, resilient locators.

---

## Slide 10: LLM Integration Strategy

### Multi-Provider AI Architecture

```
┌─────────────────────────────────────────────────┐
│              LLM Provider Layer                  │
├─────────────────────────────────────────────────┤
│                                                 │
│  ┌─────────────┐  ┌──────────────┐              │
│  │ VS Code     │  │ Standalone   │              │
│  │ Extension   │  │ UI Server    │              │
│  └──────┬──────┘  └──────┬───────┘              │
│         │                │                      │
│         ▼                ▼                      │
│  ┌─────────────┐  ┌──────────────┐              │
│  │ Copilot LM  │  │ OpenAI /     │              │
│  │ API (native)│  │ Azure OpenAI │              │
│  │ No API key! │  │ API key req. │              │
│  └─────────────┘  └──────────────┘              │
│                                                 │
│  Supported Models:                              │
│  • GitHub Copilot (GPT-4o via VS Code)          │
│  • OpenAI GPT-4 / GPT-4-Turbo                  │
│  • Azure OpenAI Service                         │
│  • Anthropic Claude                             │
│                                                 │
└─────────────────────────────────────────────────┘
```

**Prompt Engineering Approach:**
1. Load instructions from `.github/agents/playwright-agent.md`
2. Combine with live page snapshot from MCP
3. Add domain-specific locator rules (e.g., SauceDemo mappings)
4. Include best practices: role-based locators, auto-retrying assertions, test.step()

---

## Slide 11: Dual UI Architecture

### Two Ways to Interact with the Agent

#### Option A: VS Code Sidebar (Webview)
- Integrated directly in the IDE Activity Bar (beaker icon)
- WebviewViewProvider renders interactive HTML panel
- Messages exchanged via `postMessage` API
- Best for developers working in VS Code

#### Option B: Standalone Browser UI (localhost:3001)
- Full-featured web application served by Local HTTP Server
- Express.js backend (standalone version on port 3000)
- HTML5 + CSS3 + JavaScript frontend
- REST API for generate / automate / execute / heal
- Best for demos and non-IDE users

```
┌─────────────────────┐     ┌─────────────────────┐
│  VS Code Sidebar    │     │  Browser UI          │
│  (Webview Panel)    │     │  (localhost:3001)     │
│                     │     │                      │
│  ┌───────────────┐  │     │  ┌───────────────┐   │
│  │ URL Input     │  │     │  │ URL Input     │   │
│  │ Description   │  │     │  │ Description   │   │
│  │ [Generate]    │  │     │  │ [Generate]    │   │
│  │ [Automate]    │  │     │  │ [Automate]    │   │
│  │ [Execute]     │  │     │  │ [Execute]     │   │
│  │ [Heal]        │  │     │  │ [Heal]        │   │
│  │ Code Preview  │  │     │  │ Code Preview  │   │
│  │ Results       │  │     │  │ Results       │   │
│  └───────────────┘  │     │  └───────────────┘   │
└─────────────────────┘     └─────────────────────┘
         │                           │
         └───────────┬───────────────┘
                     ▼
          Same Backend Services
    (CopilotLLM + MCP + Playwright)
```

---

## Slide 12: Test Generation Pipeline

### What Happens When You Click "Generate"

```
1. User Input
   ├── Target URL: "https://www.saucedemo.com"
   └── Description: "Test login, add product to cart, checkout"

2. MCP Page Capture
   ├── Navigate to URL via @playwright/mcp
   ├── Capture accessibility tree
   └── Extract structured data:
       ├── Forms: [login form with username, password]
       ├── Buttons: [Login, Add to cart, Checkout]
       ├── Inputs: [Username (placeholder), Password (placeholder)]
       └── Headings: [Swag Labs (h1)]

3. Prompt Assembly
   ├── System: Instructions from playwright-agent.md (316 lines)
   ├── Context: Live page snapshot (structured JSON)
   ├── Locator Rules: Domain-specific mappings
   └── User: Original requirement

4. LLM Response → TypeScript Code
   ├── import { test, expect } from '@playwright/test';
   ├── test.describe('SauceDemo E2E')
   ├── test.beforeEach → page.goto()
   ├── test('Login...') with test.step()
   ├── getByPlaceholder('Username') ← from real snapshot
   └── Role-based assertions

5. Code Enhancement
   ├── Add missing imports
   ├── Fix formatting
   └── Save to tests/<auto-name>.spec.ts
```

---

## Slide 13: Reporting & Test Results

### Multi-Layer Reporting System

| Reporter | Output | Purpose |
|----------|--------|---------|
| **Playwright List** | Terminal output | Real-time pass/fail during execution |
| **Playwright HTML** | `playwright-report/index.html` | Detailed interactive report with traces |
| **Custom HTML Link** | `test-results/latest-results.html` | Standalone HTML with test-specific results |
| **JSON Export** | `test-results/latest-results.json` | Machine-readable results for integrations |
| **Screenshot Service** | `screenshots/<session>/` | Timestamped screenshots per test session |
| **Excel Export** | `.xlsx` files | Test specs exported for stakeholder review |

### Report Auto-Opening
- `global-teardown.ts` automatically opens the HTML report after test execution
- Custom reporter generates per-run HTML files with timestamps
- Results include: test name, status, duration, and error details

---

## Slide 14: Project Structure

### Clean, Modular Organization

```
Playwright_Agent/
│
├── .github/agents/
│   └── playwright-agent.md          # AI instructions file (316 lines)
│
├── playwright-agent-extension/      # VS Code Extension
│   └── src/
│       ├── extension.ts             # Entry point, command registration
│       ├── copilotService.ts        # LLM integration (1005 lines)
│       ├── mcpBrowserService.ts     # Page analysis engine (603 lines)
│       ├── playwrightMCPClient.ts   # MCP JSON-RPC client (444 lines)
│       ├── playwrightService.ts     # Test file ops & execution (1422 lines)
│       ├── webviewProvider.ts       # VS Code sidebar UI (539 lines)
│       ├── localServer.ts           # HTTP server for browser UI (2071 lines)
│       └── capturePageScript.js     # Legacy page capture fallback
│
├── playwright-agent-ui/             # Standalone Web UI
│   ├── server.js                    # Express.js backend (646 lines)
│   ├── services/
│   │   ├── llm-service.js           # LLM integration (1305 lines)
│   │   ├── mcp-client.js            # MCP client for standalone
│   │   └── playwright-mcp-service.js
│   └── public/                      # Frontend (HTML/CSS/JS)
│
├── tests/                           # Generated test files
├── specs/                           # Manual test specifications (Markdown)
├── reporters/                       # Custom Playwright reporters
├── utils/                           # Screenshot service, helpers
├── screenshots/                     # Captured screenshots per session
├── test-results/                    # HTML + JSON reports
└── playwright.config.ts             # Playwright configuration
```

---

## Slide 15: Key Features Summary

### What Makes Playwright Agent Unique

| # | Feature | Description |
|---|---------|-------------|
| 1 | **Natural Language to Tests** | Describe what to test in plain English → get production-ready TypeScript |
| 2 | **Live Page Analysis** | MCP captures real accessibility tree — no stale or guessed locators |
| 3 | **Self-Healing Tests** | Automatic failure analysis → re-capture DOM → fix locators → re-run |
| 4 | **Zero Config AI** | Uses VS Code Copilot natively — no API keys, no setup |
| 5 | **Instructions-Driven** | Customize via `.github/agents/playwright-agent.md` — team standards built-in |
| 6 | **One-Click Workflow** | Generate → Automate → Execute — three buttons, complete lifecycle |
| 7 | **Dual Interface** | Use in VS Code sidebar OR standalone browser UI |
| 8 | **Rich Reporting** | HTML, JSON, Excel, screenshots — all auto-generated |
| 9 | **Best Practices Built-in** | Role-based locators, auto-retrying assertions, test.step(), POM pattern |
| 10 | **Screenshot Documentation** | Automated screenshots per session for QA evidence |

---

## Slide 16: Live Demo Flow

### Demo Script

```
Step 1: Open VS Code with Playwright Agent extension active
        → Show the beaker icon in the sidebar

Step 2: Open the Browser UI at http://localhost:3001
        → Show the standalone web interface

Step 3: Enter test requirements:
        URL: https://www.saucedemo.com
        Description: "Test login with standard_user,
                      add Sauce Labs Backpack to cart,
                      complete checkout with user details"

Step 4: Click "Generate Tests"
        → Watch MCP capture the page
        → Watch LLM generate TypeScript code
        → Review the generated test code

Step 5: Click "Automate Script"
        → Test file saved to tests/ folder
        → File opens in VS Code editor

Step 6: Click "Execute Tests"
        → Watch Chromium browser launch
        → See test steps execute in real-time
        → View pass/fail results

Step 7: Show the HTML report
        → Auto-opened in browser
        → Detailed results with traces

Step 8: (Optional) Demonstrate Self-Healing
        → Break a locator intentionally
        → Click "Heal" → Watch auto-fix
```

---

## Slide 17: Technology Benefits

### Why This Tech Stack?

| Technology | Why We Chose It |
|-----------|----------------|
| **Playwright** | Most modern E2E framework — auto-wait, role-based locators, trace viewer, cross-browser |
| **MCP (Model Context Protocol)** | Standardized way to give AI models contextual access to browser state |
| **VS Code Extension API** | 75%+ developer market share — meets developers where they already work |
| **GitHub Copilot LM API** | Zero-config AI — no API keys, leverages existing Copilot subscription |
| **TypeScript** | Type safety across the entire codebase — fewer bugs, better refactoring |
| **Express.js** | Lightweight server for standalone UI — minimal overhead |
| **JSON-RPC** | Industry-standard protocol for MCP communication — reliable stdio transport |

---

## Slide 18: Future Roadmap

### What's Next

| Phase | Feature | Status |
|-------|---------|--------|
| **v1.1** | Multi-browser support (Firefox, WebKit) | Planned |
| **v1.2** | Visual regression testing integration | Planned |
| **v1.3** | CI/CD pipeline integration (GitHub Actions, Azure DevOps) | Planned |
| **v1.4** | Page Object Model auto-generation | Planned |
| **v2.0** | Test suite management dashboard | Planned |
| **v2.1** | API testing support (REST/GraphQL) | Planned |
| **v2.2** | Test data management with fixtures | Planned |
| **v2.3** | Parallel execution optimization | Planned |

---

## Slide 19: Summary

### Playwright Agent = AI + MCP + Playwright + VS Code

```
┌─────────────────────────────────────────────────────┐
│                                                     │
│   Natural Language    ──►    Production Tests        │
│                                                     │
│   Live Page Analysis  ──►    Accurate Locators       │
│                                                     │
│   Test Failures       ──►    Auto Self-Healing       │
│                                                     │
│   One Click           ──►    Complete Lifecycle      │
│                                                     │
│   Zero Configuration  ──►    Instant Productivity    │
│                                                     │
└─────────────────────────────────────────────────────┘
```

> **"Write tests in English. Let AI handle the TypeScript."**

---

## Slide 20: Thank You & Q&A

### Thank You!

**Playwright Agent** — Transforming QA with AI-Powered Test Automation

🔗 **Resources:**
- Playwright Docs: https://playwright.dev
- MCP Protocol: https://modelcontextprotocol.io
- VS Code Extension API: https://code.visualstudio.com/api

**Questions?**

---

*Presentation created for Playwright Agent Demo — March 2026*
