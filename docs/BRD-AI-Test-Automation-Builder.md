# Business Requirements Document (BRD)

## AI Test Automation Builder

| **Field**              | **Details**                                      |
|------------------------|--------------------------------------------------|
| **Document Version**   | 1.0                                              |
| **Date**               | March 30, 2026                                   |
| **Author(s)**          | Ankur Saxena, Santhosh Joshi, Rajeev Ranjan Jha  |
| **Use Case**           | AI Test Automation Builder                       |
| **Status**             | In Progress — 15% Complete                       |
| **Blockers**           | None                                             |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Business Objectives](#2-business-objectives)
3. [Project Scope](#3-project-scope)
4. [Team Structure](#4-team-structure)
5. [Technology Stack](#5-technology-stack)
6. [Functional Requirements](#6-functional-requirements)
7. [Non-Functional Requirements](#7-non-functional-requirements)
8. [Architecture Overview](#8-architecture-overview)
9. [User Personas & Stakeholders](#9-user-personas--stakeholders)
10. [Use Cases & User Stories](#10-use-cases--user-stories)
11. [Current Progress & Milestones](#11-current-progress--milestones)
12. [Risks, Assumptions, Dependencies & Constraints](#12-risks-assumptions-dependencies--constraints)
13. [Acceptance Criteria](#13-acceptance-criteria)
14. [Glossary](#14-glossary)
15. [Appendix](#15-appendix)

---

## 1. Executive Summary

The **AI Test Automation Builder** is an AI-powered solution that transforms natural-language test requirements into production-ready end-to-end Playwright test scripts. The tool eliminates the need for manual test scripting by leveraging Large Language Models (LLMs) integrated within VS Code via GitHub Copilot and the Model Context Protocol (MCP). It enables QA teams and developers to generate, automate, execute, and self-heal Playwright tests from a unified interface — significantly reducing time-to-test, lowering the expertise barrier, and improving test maintenance efficiency.

The solution is being developed by a squad of three engineers: **Ankur Saxena**, **Santhosh Joshi**, and **Rajeev Ranjan Jha**, using **Playwright with JavaScript/TypeScript** as the core tech stack. The project is currently **15% complete** with no active blockers.

---

## 2. Business Objectives

| # | Objective | Key Result |
|---|-----------|------------|
| 1 | **Accelerate test creation** | Reduce test scripting effort by 60–80% compared to manual authoring |
| 2 | **Lower the expertise barrier** | Enable non-Playwright-experts to generate robust E2E tests using plain English |
| 3 | **Reduce test maintenance cost** | Implement self-healing locators to automatically recover from UI changes |
| 4 | **Unify the test workflow** | Provide a single-pane-of-glass experience: Generate → Automate → Execute → Report |
| 5 | **Improve test coverage** | Generate comprehensive positive, negative, and edge-case scenarios from natural-language descriptions |
| 6 | **Enable BDD adoption** | Support Gherkin/BDD feature-file generation and execution via playwright-bdd |

---

## 3. Project Scope

### 3.1 In Scope

| Area | Description |
|------|-------------|
| **AI Test Generation** | Convert natural-language requirements into Playwright TypeScript test scripts using GitHub Copilot / LLM |
| **MCP-Based Page Analysis** | Use Playwright MCP to capture real-time DOM/accessibility snapshots for accurate locator generation |
| **VS Code Extension** | Sidebar panel within VS Code for test generation, automation, and execution |
| **Standalone Browser UI** | Express.js-served web interface (localhost:3001) providing the same capabilities outside VS Code |
| **Test Execution Engine** | Run generated tests with Playwright CLI, capture results, and produce HTML reports |
| **Self-Healing Tests** | Automatically re-analyze pages and fix broken locators/selectors on test failure |
| **BDD Support** | Generate and execute Gherkin feature files with step definitions via playwright-bdd |
| **Manual Test Case Generation** | Generate structured manual test cases from specifications (exportable to Excel) |
| **Page Object Model (POM) Generation** | Auto-generate POM classes from application page analysis |
| **Site Profiles** | Maintain reusable application profiles (URLs, credentials, navigation patterns) for repeat testing |
| **Reporting** | Custom HTML reporter with linked artifacts, and Playwright's built-in HTML reporting |

### 3.2 Out of Scope

| Area | Reason |
|------|--------|
| API/back-end test automation | Focus is on E2E UI tests in this phase |
| Performance/load testing | Separate tool domain; may be addressed in future releases |
| Mobile native app testing | Playwright is browser-focused; native app testing requires different tooling |
| CI/CD pipeline setup | Consumers will integrate the output into their own pipelines |
| Multi-language test output (Java, Python, C#) | Phase 1 targets TypeScript/JavaScript only |

---

## 4. Team Structure

| Name | Role | Responsibilities |
|------|------|------------------|
| **Ankur Saxena** | Squad Member | Feature development, test generation logic, LLM prompt engineering |
| **Santhosh Joshi** | Squad Member | Extension development, MCP integration, browser service layer |
| **Rajeev Ranjan Jha** | Squad Member | Architecture, BDD framework, reporting, page-object generation |

> All three members are collectively aligned to the **AI Test Automation Builder** use case.

---

## 5. Technology Stack

| Layer | Technology | Version / Notes |
|-------|------------|-----------------|
| **Programming Language** | TypeScript + JavaScript | Primary development language |
| **Runtime** | Node.js | 20+ |
| **Test Framework** | Playwright | 1.58.x |
| **IDE Integration** | VS Code Extension API | v1.85+ |
| **AI / LLM** | GitHub Copilot (built-in to VS Code) | No external API keys needed |
| **Protocol** | Model Context Protocol (MCP) | `@playwright/mcp` v0.0.61+ — JSON-RPC over stdio |
| **BDD Framework** | playwright-bdd | v8.5+ with @cucumber/cucumber |
| **Browser Engine** | Chromium | Shipped with Playwright |
| **UI Frontend** | HTML5, CSS3, Vanilla JS | VS Code webview + standalone browser UI |
| **Backend Server** | Express.js | Standalone UI server on localhost:3001 |
| **Reporting** | Custom HTML Reporter + Playwright HTML | With link-based artifact navigation |
| **Data Export** | XLSX (SheetJS) | Excel export for manual test specs |
| **Build Tool** | TypeScript Compiler (tsc) | Standard `tsconfig.json` compilation |
| **Package Manager** | npm | Standard Node.js package management |

---

## 6. Functional Requirements

### FR-01: Natural Language Test Generation

| ID | Requirement |
|----|-------------|
| FR-01.1 | The system shall accept a target URL and a natural-language test description as inputs |
| FR-01.2 | The system shall use GitHub Copilot / LLM to generate syntactically valid Playwright TypeScript test code |
| FR-01.3 | The generated test code shall include proper assertions, waits, and error handling |
| FR-01.4 | The system shall incorporate real page context (via MCP snapshot) into the prompt for accurate locators |
| FR-01.5 | The system shall support generating both individual test cases and full test suites |

### FR-02: MCP-Based Page Analysis

| ID | Requirement |
|----|-------------|
| FR-02.1 | The system shall launch a Chromium browser instance via Playwright MCP |
| FR-02.2 | The system shall capture accessibility tree snapshots and DOM structure from the target page |
| FR-02.3 | The captured page context shall be injected into LLM prompts for locator accuracy |
| FR-02.4 | The system shall support navigation, form interaction, and element inspection via MCP tools |

### FR-03: Test Execution & Reporting

| ID | Requirement |
|----|-------------|
| FR-03.1 | The system shall execute generated tests using Playwright CLI (`npx playwright test`) |
| FR-03.2 | The system shall display pass/fail results in real time within the UI |
| FR-03.3 | The system shall generate HTML test reports with linked artifacts (screenshots, traces) |
| FR-03.4 | The system shall maintain a history of test executions with timestamped reports |

### FR-04: Self-Healing Tests

| ID | Requirement |
|----|-------------|
| FR-04.1 | On test failure, the system shall re-analyze the target page via MCP |
| FR-04.2 | The system shall identify broken locators by comparing original vs. current page structure |
| FR-04.3 | The system shall auto-generate corrected locators and update the test script |
| FR-04.4 | The system shall re-execute the healed test and report the outcome |

### FR-05: BDD / Gherkin Support

| ID | Requirement |
|----|-------------|
| FR-05.1 | The system shall generate Gherkin `.feature` files from natural-language descriptions |
| FR-05.2 | The system shall generate corresponding TypeScript step definitions |
| FR-05.3 | The system shall integrate with `playwright-bdd` for BDD test execution |
| FR-05.4 | The system shall support the standard Given/When/Then syntax |

### FR-06: Page Object Model Generation

| ID | Requirement |
|----|-------------|
| FR-06.1 | The system shall analyze a web page and generate a TypeScript POM class |
| FR-06.2 | Generated POM classes shall include locators, action methods, and assertion helpers |
| FR-06.3 | Generated tests shall reference POM classes for maintainability |

### FR-07: Manual Test Case Generation

| ID | Requirement |
|----|-------------|
| FR-07.1 | The system shall generate structured manual test cases from specifications |
| FR-07.2 | Manual test cases shall include preconditions, steps, expected results, and priority |
| FR-07.3 | The system shall export manual test cases to Excel (`.xlsx`) format |

### FR-08: VS Code Extension Interface

| ID | Requirement |
|----|-------------|
| FR-08.1 | The extension shall provide a sidebar panel accessible via the activity bar |
| FR-08.2 | The panel shall support URL input, description input, code preview, and result display |
| FR-08.3 | The extension shall provide one-click buttons: Generate → Automate → Execute → Heal |
| FR-08.4 | The extension shall integrate with VS Code theme for consistent appearance |

### FR-09: Standalone Browser UI

| ID | Requirement |
|----|-------------|
| FR-09.1 | The system shall provide a web-based UI served via Express.js on a configurable port |
| FR-09.2 | The browser UI shall offer the same core capabilities as the VS Code extension |
| FR-09.3 | The UI shall display workflow progress, generated code, and test results |

### FR-10: Site Profiles

| ID | Requirement |
|----|-------------|
| FR-10.1 | The system shall allow users to save site profiles (URL, credentials, navigation paths) |
| FR-10.2 | Site profiles shall be reusable across multiple test generation sessions |
| FR-10.3 | Profiles shall be stored as JSON configuration files |

---

## 7. Non-Functional Requirements

| ID | Category | Requirement |
|----|----------|-------------|
| NFR-01 | **Performance** | Test generation (LLM call + MCP snapshot) shall complete within 30 seconds for a single test case |
| NFR-02 | **Usability** | A user with no prior Playwright experience shall be able to generate and execute a test within 5 minutes of first use |
| NFR-03 | **Reliability** | The self-healing mechanism shall successfully recover from locator-only breakages ≥ 80% of the time |
| NFR-04 | **Security** | No user credentials shall be persisted in plain text; site profiles shall support environment-variable references |
| NFR-05 | **Security** | The system shall not transmit application data outside the local machine (all LLM calls go through VS Code Copilot on the local IDE) |
| NFR-06 | **Compatibility** | The extension shall support VS Code v1.85+ on Windows, macOS, and Linux |
| NFR-07 | **Extensibility** | The architecture shall allow addition of new LLM providers (Azure OpenAI, Claude) without core refactoring |
| NFR-08 | **Maintainability** | Codebase shall follow modular service-based architecture (one service per concern) |
| NFR-09 | **Scalability** | The system shall support generating test suites of up to 50 test cases in a single session |
| NFR-10 | **Availability** | The tool shall function fully offline for test execution; only test generation requires Copilot connectivity |

---

## 8. Architecture Overview

### 8.1 High-Level Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                          USER INTERFACES                         │
│  ┌────────────────────┐          ┌────────────────────────────┐  │
│  │  VS Code Sidebar   │          │  Browser UI (localhost)    │  │
│  │  (webviewProvider)  │          │  (Express.js Server)       │  │
│  └────────┬───────────┘          └─────────────┬──────────────┘  │
│           │                                    │                 │
│           └──────────────┬─────────────────────┘                 │
│                          ▼                                       │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │                  EXTENSION CORE (extension.ts)            │    │
│  └───┬────────┬──────────┬────────────┬──────────┬──────────┘    │
│      │        │          │            │          │               │
│      ▼        ▼          ▼            ▼          ▼               │
│  ┌───────┐┌────────┐┌─────────┐┌──────────┐┌──────────────┐     │
│  │Copilot││MCP     ││Playwright││BDD       ││POM           │     │
│  │Service││Browser ││CLI      ││Generator ││Generator     │     │
│  │       ││Service ││Service  ││Service   ││Service       │     │
│  └───┬───┘└────┬───┘└────┬────┘└────┬─────┘└──────────────┘     │
│      │         │         │          │                            │
│      ▼         ▼         ▼          ▼                            │
│  ┌───────┐┌────────┐┌─────────┐┌──────────┐                     │
│  │GitHub ││Chromium││Playwright││Feature   │                     │
│  │Copilot││Browser ││Test     ││Files +   │                     │
│  │LLM    ││(MCP)   ││Runner   ││Steps     │                     │
│  └───────┘└────────┘└─────────┘└──────────┘                     │
└──────────────────────────────────────────────────────────────────┘
```

### 8.2 Key Services

| Service | File | Responsibility |
|---------|------|----------------|
| Extension Core | `extension.ts` | Activation, command registration, lifecycle management |
| Copilot Service | `copilotService.ts` | LLM prompt construction, Copilot API integration |
| MCP Browser Service | `mcpBrowserService.ts` | Page analysis via Playwright MCP (accessibility tree, screenshots) |
| Playwright Service | `playwrightService.ts` | File management, test enhancement, script utilities |
| Playwright CLI Service | `playwrightCLIService.ts` | Test execution via `npx playwright test` |
| BDD Generator Service | `bddGeneratorService.ts` | Gherkin feature file and step definition generation |
| POM Generator Service | `pomGeneratorService.ts` | Page Object Model class generation |
| Webview Provider | `webviewProvider.ts` | VS Code sidebar UI rendering and message passing |
| Local Server | `localServer.ts` | Express.js server for standalone browser UI |
| Site Profile Service | `siteProfileService.ts` | Save/load reusable application profiles |
| Agent Memory Service | `agentMemoryService.ts` | Conversation context and session memory management |
| Conversation Memory | `conversationMemoryService.ts` | Multi-turn conversation context for LLM interactions |

### 8.3 Data Flow

```
User Input (URL + Description)
        │
        ▼
  MCP Browser Service ──► Launches Chromium ──► Captures Page Snapshot
        │
        ▼
  Copilot Service ──► Builds Prompt (User Input + Page Snapshot + Instructions)
        │
        ▼
  GitHub Copilot LLM ──► Returns Generated Test Code
        │
        ▼
  Playwright Service ──► Saves .spec.ts File ──► Enhances Code
        │
        ▼
  Playwright CLI Service ──► Executes Tests ──► Returns Results
        │
        ▼
  HTML Reporter ──► Generates Test Report with Artifacts
        │
        ▼
  (On Failure) Self-Heal Loop ──► Re-analyze Page ──► Fix Locators ──► Re-Execute
```

---

## 9. User Personas & Stakeholders

| Persona | Description | Key Needs |
|---------|-------------|-----------|
| **QA Engineer** | Creates and maintains E2E test suites | Fast test creation, self-healing, reliable reporting |
| **Developer** | Writes code and needs quick regression tests | Low-effort test generation from feature descriptions |
| **Test Lead / Manager** | Oversees test strategy and coverage | Visibility into coverage, exportable reports, BDD alignment |
| **Manual Tester** | Transitioning from manual to automated testing | Natural-language input, no-code experience, Excel export |
| **DevOps Engineer** | Integrates tests into CI/CD | CLI-based execution, standard exit codes, artifact output |

---

## 10. Use Cases & User Stories

### UC-01: Generate Tests from Natural Language

> **As a** QA Engineer,
> **I want to** describe test scenarios in plain English,
> **So that** the system generates production-ready Playwright test scripts without manual coding.

### UC-02: Execute & View Results

> **As a** Developer,
> **I want to** execute generated tests with one click and see pass/fail results inline,
> **So that** I can validate features quickly without leaving VS Code.

### UC-03: Self-Heal Broken Tests

> **As a** QA Engineer,
> **I want** the system to automatically fix broken selectors when the UI changes,
> **So that** my test suite stays green without manual maintenance.

### UC-04: Generate BDD Feature Files

> **As a** Test Lead,
> **I want to** generate Gherkin feature files from requirements,
> **So that** the team can follow BDD practices with minimal overhead.

### UC-05: Export Manual Test Cases

> **As a** Manual Tester,
> **I want to** generate structured manual test cases and export them to Excel,
> **So that** I can share them with stakeholders who work outside the automation tooling.

### UC-06: Reuse Site Profiles

> **As a** QA Engineer,
> **I want to** save application profiles (URLs, credentials, navigation flows),
> **So that** I don't re-enter configuration for every test generation session.

### UC-07: Generate Page Object Models

> **As a** Developer,
> **I want** the system to auto-generate POM classes from my application pages,
> **So that** generated tests are structured and maintainable.

---

## 11. Current Progress & Milestones

### 11.1 Current Status

| Metric | Value |
|--------|-------|
| **Overall Completion** | 15% |
| **Status** | In Progress |
| **Blockers** | None |

### 11.2 Completed Work (15%)

- Project setup and repository initialization
- Core tech stack selection and validation (Playwright + TypeScript + VS Code Extension)
- VS Code extension scaffolding with sidebar webview
- Copilot Service integration for LLM-based test generation
- MCP Browser Service for page analysis (accessibility tree capture)
- Playwright Service for test file management and execution
- BDD framework integration with playwright-bdd
- Basic page object models (LoginPage, InventoryPage, CartPage)
- Custom HTML reporter with artifact linking
- Proof-of-concept test generation for SauceDemo application
- Standalone browser UI (Express.js) — basic workflow
- Manual test case generation from specifications

### 11.3 Planned Milestones

| Phase | Milestone | Target | Status |
|-------|-----------|--------|--------|
| 1 | Core scaffolding + proof of concept | Completed | ✅ Done |
| 2 | Robust test generation with MCP context | TBD | 🔄 In Progress |
| 3 | Self-healing test mechanism | TBD | ⬜ Not Started |
| 4 | POM generation & site profile management | TBD | ⬜ Not Started |
| 5 | BDD end-to-end workflow (feature → step → execute) | TBD | ⬜ Not Started |
| 6 | Standalone browser UI — full feature parity | TBD | ⬜ Not Started |
| 7 | Agent memory & multi-turn conversation | TBD | ⬜ Not Started |
| 8 | Reporting enhancements & Excel export | TBD | ⬜ Not Started |
| 9 | Testing, documentation, and stabilization | TBD | ⬜ Not Started |
| 10 | Release & demo readiness | TBD | ⬜ Not Started |

---

## 12. Risks, Assumptions, Dependencies & Constraints

### 12.1 Risks

| # | Risk | Likelihood | Impact | Mitigation |
|---|------|------------|--------|------------|
| R1 | LLM output quality varies — generated tests may have incorrect locators | Medium | High | MCP page analysis provides real DOM context to ground the LLM |
| R2 | Copilot API rate limits or availability issues during peak usage | Low | Medium | Offline execution supported; generation can be retried |
| R3 | Self-healing may not cover structural UI redesigns | Medium | Medium | Scope healing to locator-level changes; flag major redesigns for manual review |
| R4 | VS Code Extension API changes in future releases | Low | Low | Pin minimum VS Code version; monitor release notes |

### 12.2 Assumptions

| # | Assumption |
|---|------------|
| A1 | Users have VS Code 1.85+ with GitHub Copilot extension installed |
| A2 | Target web applications are accessible via Chromium browser |
| A3 | Node.js 20+ is available in the user's environment |
| A4 | Users have basic familiarity with VS Code and test execution concepts |

### 12.3 Dependencies

| # | Dependency | Type |
|---|------------|------|
| D1 | GitHub Copilot (VS Code built-in LLM) | External service |
| D2 | Playwright MCP (`@playwright/mcp`) | npm package |
| D3 | Playwright test framework (`@playwright/test`) | npm package |
| D4 | playwright-bdd | npm package |
| D5 | VS Code Extension API | Platform API |

### 12.4 Constraints

| # | Constraint |
|---|------------|
| C1 | Phase 1 supports TypeScript/JavaScript output only |
| C2 | Browser testing limited to Chromium engine in current scope |
| C3 | Team size of 3 engineers |
| C4 | No external API keys — Copilot-only LLM integration |

---

## 13. Acceptance Criteria

| # | Criteria | Validation Method |
|---|----------|-------------------|
| AC-01 | User can input a URL and natural-language description and receive a valid Playwright test script | Demo / functional test |
| AC-02 | Generated test executes successfully against the target application | Automated test execution |
| AC-03 | Self-healing updates broken locators and re-passes the test | Simulated UI change + re-execution |
| AC-04 | BDD feature files generate and execute with correct step bindings | BDD test execution |
| AC-05 | POM classes are generated with correct locators and methods from page analysis | Code review + execution |
| AC-06 | HTML reports are generated with linked screenshots and trace artifacts | Report inspection |
| AC-07 | Manual test cases export correctly to Excel format | Excel file validation |
| AC-08 | Extension installs and operates on VS Code 1.85+ (Windows, macOS, Linux) | Cross-platform installation test |
| AC-09 | Standalone browser UI provides feature parity with VS Code extension | Feature comparison matrix |
| AC-10 | Site profiles persist across sessions and pre-fill test configuration | Profile save/load test |

---

## 14. Glossary

| Term | Definition |
|------|------------|
| **BDD** | Behavior-Driven Development — a methodology using Gherkin Given/When/Then syntax |
| **E2E** | End-to-End — testing the entire application flow from the user's perspective |
| **LLM** | Large Language Model — AI model used for natural-language understanding and code generation |
| **MCP** | Model Context Protocol — a standard protocol for connecting LLMs to external tools and data sources |
| **POM** | Page Object Model — a design pattern that creates an abstraction layer for web page interactions |
| **Self-Healing** | Automatic detection and correction of broken test locators/selectors |
| **Playwright** | Microsoft's open-source browser automation framework for E2E testing |
| **Copilot** | GitHub's AI pair programmer integrated into VS Code |
| **Gherkin** | A business-readable language for defining test scenarios (Given/When/Then) |
| **VSIX** | VS Code Extension package format |

---

## 15. Appendix

### A. Repository Structure

```
Playwright_Agent_13Jan/
├── features/                    # BDD Gherkin feature files
│   └── steps/                   # Step definitions
├── pages/                       # Page Object Model classes
├── tests/                       # Generated Playwright test specs
├── specs/                       # Manual test specifications
├── reporters/                   # Custom HTML reporter
├── scripts/                     # Utility scripts (Excel generation)
├── utils/                       # Shared utilities
├── test-results/                # Execution results & reports
├── playwright-agent-extension/  # VS Code Extension source
│   └── src/                     # Extension services & UI
├── playwright-agent-ui/         # Standalone browser UI
│   ├── public/                  # Frontend assets
│   └── services/                # Backend services
├── docs/                        # Documentation & diagrams
├── playwright.config.ts         # Playwright configuration
├── playwright-bdd.config.ts     # BDD configuration
└── package.json                 # Project dependencies
```

### B. Key Configuration Files

| File | Purpose |
|------|---------|
| `playwright.config.ts` | Main Playwright test configuration |
| `playwright-bdd.config.ts` | BDD-specific Playwright configuration |
| `playwright-agent-extension/package.json` | Extension manifest and dependencies |
| `playwright-agent-extension/tsconfig.json` | TypeScript compiler options for extension |

### C. References

- [Playwright Documentation](https://playwright.dev/)
- [VS Code Extension API](https://code.visualstudio.com/api)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [playwright-bdd](https://github.com/nickvdyck/playwright-bdd)
- [GitHub Copilot](https://github.com/features/copilot)

---

*Document prepared for the AI Test Automation Builder squad. For questions or feedback, contact the team members listed in Section 4.*
