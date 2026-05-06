# Playwright Agent UI

A web-based UI for generating, automating, and executing Playwright test cases using LLM integration and Playwright MCP (Model Context Protocol).

## Features

- **🤖 AI-Powered Test Generation**: Enter your test requirements in natural language, and the AI will generate comprehensive Playwright test cases
- **⚙️ Script Automation**: Enhance and validate generated scripts using Playwright MCP tools
- **▶️ Test Execution**: Execute tests directly from the UI and view real-time results
- **📜 Test History**: Keep track of all generated tests with easy reload functionality
- **🎨 Modern Dark UI**: Clean, responsive interface with workflow visualization

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Playwright Agent UI                       │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────┐    ┌─────────┐    ┌─────────┐                  │
│  │ Generate │ -> │Automate │ -> │ Execute │                  │
│  └─────────┘    └─────────┘    └─────────┘                  │
│       │              │              │                        │
│       v              v              v                        │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                 Express.js Backend                    │    │
│  └─────────────────────────────────────────────────────┘    │
│       │                    │                                 │
│       v                    v                                 │
│  ┌──────────┐        ┌──────────────┐                       │
│  │   LLM    │        │ Playwright   │                       │
│  │ Service  │        │ MCP Service  │                       │
│  └──────────┘        └──────────────┘                       │
└─────────────────────────────────────────────────────────────┘
```

## Installation

1. **Navigate to the UI directory**:
   ```bash
   cd playwright-agent-ui
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment**:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and add your LLM API key:
   ```
   LLM_PROVIDER=openai
   OPENAI_API_KEY=your_api_key_here
   ```

4. **Start the server**:
   ```bash
   npm start
   ```

5. **Open the UI**:
   Navigate to `http://localhost:3000` in your browser

## Configuration

### Supported LLM Providers

| Provider | Environment Variables |
|----------|----------------------|
| OpenAI | `OPENAI_API_KEY`, `OPENAI_MODEL` |
| Azure OpenAI | `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_DEPLOYMENT` |
| Anthropic | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` |

### Environment Variables

```env
# LLM Configuration
LLM_PROVIDER=openai          # openai, azure, or anthropic
OPENAI_API_KEY=sk-...        # Your OpenAI API key
OPENAI_MODEL=gpt-4           # Model to use

# Server Configuration
PORT=3000                    # Server port
NODE_ENV=development         # Environment mode

# Playwright Configuration
PLAYWRIGHT_TESTS_DIR=../tests
PLAYWRIGHT_SPECS_DIR=../specs
```

## Usage

### 1. Generate Test Cases

1. Enter the target URL (optional but recommended)
2. Describe your test requirements in natural language
3. Click **"Generate Tests"**

**Example prompt**:
```
Test the login functionality:
- Verify successful login with valid credentials
- Test error messages for invalid username/password
- Check the "Remember me" checkbox functionality
- Ensure proper redirect after login
```

### 2. Automate Script

After generating tests, click **"Automate Script"** to:
- Enhance the code with Playwright best practices
- Add proper imports and structure
- Validate the test syntax
- Save the test file to disk

### 3. Execute Tests

Click **"Execute Tests"** to run the automated tests and view results in real-time.

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/generate` | POST | Generate test cases from prompt |
| `/api/automate` | POST | Automate and enhance test script |
| `/api/execute` | POST | Execute test file |
| `/api/tests` | GET | List all generated tests |
| `/api/tests/:id` | GET | Get specific test by ID |
| `/api/tests/:id` | DELETE | Delete a test |

## Project Structure

```
playwright-agent-ui/
├── server.js                 # Express server
├── package.json             # Dependencies
├── .env.example             # Environment template
├── public/
│   ├── index.html          # Main UI
│   ├── styles.css          # Styles
│   └── app.js              # Frontend logic
└── services/
    ├── llm-service.js      # LLM integration
    └── playwright-mcp-service.js  # MCP integration
```

## Integration with Playwright MCP

This UI integrates with the Playwright MCP server defined in `.vscode/mcp.json`:

```json
{
  "servers": {
    "playwright-test": {
      "type": "stdio",
      "command": "npx",
      "args": ["playwright", "run-test-mcp-server"]
    }
  }
}
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + Enter` | Generate tests |
| `Escape` | Close modals |

## Troubleshooting

### Tests not generating
- Verify your LLM API key is correctly set in `.env`
- Check the console for error messages
- Ensure you have network connectivity

### Playwright tests failing
- Make sure Playwright is installed: `npx playwright install`
- Check if the target URL is accessible
- Review the test code for any issues

### MCP Server issues
- Ensure the MCP server is properly configured
- Run `npx playwright init-agents` to reinitialize

## License

MIT
