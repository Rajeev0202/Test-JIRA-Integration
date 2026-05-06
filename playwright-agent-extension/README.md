# Playwright Agent - VS Code Extension

A VS Code extension that uses **GitHub Copilot** to generate, automate, and execute Playwright tests. **No external API keys required!**

## Features

- 🤖 **AI-Powered Test Generation** using VS Code's built-in Copilot
- ⚡ **One-Click Workflow**: Generate → Automate → Execute
- 📁 **Automatic File Management**: Tests are saved to `tests/` folder
- 🎨 **Integrated UI**: Sidebar panel matches VS Code theme

## Requirements

- VS Code 1.85.0 or higher
- **GitHub Copilot** extension (recommended for AI generation)
- Playwright installed in your project

## Installation

### Option 1: Run in Development Mode

1. Open the extension folder in VS Code:
   ```bash
   code playwright-agent-extension
   ```

2. Press `F5` to launch the Extension Development Host

3. In the new VS Code window, click the **beaker icon** (🧪) in the sidebar

### Option 2: Package and Install

1. Install vsce:
   ```bash
   npm install -g @vscode/vsce
   ```

2. Package the extension:
   ```bash
   cd playwright-agent-extension
   vsce package
   ```

3. Install the `.vsix` file:
   - Open VS Code
   - Press `Ctrl+Shift+P`
   - Type "Install from VSIX"
   - Select the generated `.vsix` file

## Usage

1. **Open the Playwright Agent panel** by clicking the beaker icon in the sidebar

2. **Enter your test requirements**:
   - Target URL (optional)
   - Description of what you want to test

3. **Click "Generate Tests"** - Copilot generates the test code

4. **Click "Automate Script"** - Saves and enhances the test file

5. **Click "Execute Tests"** - Runs the Playwright tests

## How It Works

```
┌─────────────────────────────────────────────────────────┐
│                   VS Code Extension                      │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  User Input ──► Copilot API ──► Generated Test Code     │
│       │              │                │                 │
│       │              │                ▼                 │
│       │              │         Save to File             │
│       │              │                │                 │
│       │              │                ▼                 │
│       │              │         Execute Tests            │
│       │              │                │                 │
│       └──────────────┴────────────────┘                 │
│                      │                                  │
│                      ▼                                  │
│              VS Code Terminal                           │
│         (Playwright Test Results)                       │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

## Commands

| Command | Description |
|---------|-------------|
| `Playwright: Open Playwright Agent` | Open the main UI panel |
| `Playwright: Generate Tests from Selection` | Generate tests from selected text |

## Without Copilot

If GitHub Copilot is not installed, the extension will:
- Generate **template tests** based on your requirements
- Still allow you to save, edit, and execute tests
- Show a message suggesting to install Copilot for better results

## Project Structure

```
playwright-agent-extension/
├── package.json          # Extension manifest
├── tsconfig.json         # TypeScript configuration
├── src/
│   ├── extension.ts      # Extension entry point
│   ├── copilotService.ts # Copilot integration
│   ├── playwrightService.ts # Test file management
│   └── webviewProvider.ts   # UI panel
└── out/                  # Compiled JavaScript
```

## Development

```bash
# Install dependencies
npm install

# Compile
npm run compile

# Watch mode
npm run watch

# Launch extension
# Press F5 in VS Code
```

## License

MIT
