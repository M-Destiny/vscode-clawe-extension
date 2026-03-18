# Clawe - VS Code Extension 🐾

> Integrate Clawe AI assistant directly into your VS Code workflow

[![VS Code Version](https://img.shields.io/badge/VS%20Code-1.75%2B-blue)](https://code.visualstudio.com/)
[![Version](https://img.shields.io/badge/Version-0.0.1-orange)](https://marketplace.visualstudio.com/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

Clawe brings the power of your AI coding assistant right into VS Code. Chat with Clawe, send code snippets for analysis, or get instant explanations — all without leaving your editor.

## ✨ Features

### 🤖 AI-Powered Chat
- **Sidebar Integration**: Chat with Clawe in a dedicated sidebar panel
- **Context-Aware**: Clawe understands your codebase and provides relevant responses

### 📤 Easy Code Sharing
- **Send Selection**: Highlight any code and send it to Clawe with a keyboard shortcut
- **Send Current File**: Upload entire files for analysis or refactoring suggestions
- **Direct Messages**: Type custom prompts and get instant responses

### ⌨️ Keyboard Shortcuts
| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+C` | Send selected code to Clawe |

### ⚙️ Configurable
- Custom OpenClaw CLI path
- Configurable Gateway URL
- Works with local or remote OpenClaw instances

## 🚀 Installation

### From VSIX (Recommended)

1. Download the latest `.vsix` file from [Releases](https://github.com/M-Destiny/vscode-clawe-extension/releases)
2. Open VS Code
3. Go to **Extensions** (`Ctrl+Shift+X`)
4. Click the `...` menu in the top-right → **Install from VSIX**
5. Select the downloaded `clawe-*.vsix` file

### Manual Installation

```bash
# Copy extension to VS Code extensions folder
cp -r vscode-clawe-extension ~/.vscode/extensions/clawe
```

### Development Installation

```bash
# Clone the repository
git clone https://github.com/M-Destiny/vscode-clawe-extension.git
cd vscode-clawe-extension

# Install dependencies
npm install

# Compile TypeScript
npm run compile

# Open in VS Code and press F5 to debug
code .
```

## 📖 Usage

### Getting Started

1. Ensure [OpenClaw](https://openclaw.ai) is installed and running
2. Open the Clawe sidebar: **View → Open View → Clawe** (or click the 🐾 icon)
3. Start chatting!

### Sending Code

#### Option 1: Keyboard Shortcut
1. Select code in your editor
2. Press `Ctrl+Shift+C`
3. Clawe receives the selection automatically

#### Option 2: Context Menu
1. Select code (or keep cursor in file)
2. Right-click → **Send to Clawe**

#### Option 3: Sidebar Buttons
- **Send Selection**: Click to send currently selected text
- **Send File**: Click to send entire current file

### Chat Interface

- Type your message in the input box
- Press `Enter` or click **Send**
- View conversation history in the sidebar

## ⚙️ Configuration

Open VS Code Settings (`Ctrl+,`) and search for "Clawe":

| Setting | Default | Description |
|---------|---------|-------------|
| `clawe.openclawPath` | `openclaw` | Path to OpenClaw CLI executable |
| `clawe.gatewayUrl` | `http://127.0.0.1:18789` | OpenClaw Gateway URL |

### Example Configurations

```json
{
  "clawe.openclawPath": "/usr/local/bin/openclaw",
  "clawe.gatewayUrl": "http://192.168.1.100:18789"
}
```

## 🛠️ Tech Stack

- **Language**: TypeScript
- **Framework**: VS Code Extension API
- **Build**: npm / TypeScript Compiler
- **Runtime**: Node.js

## 📁 Project Structure

```
vscode-clawe-extension/
├── src/
│   └── extension.ts       # Main extension entry point
├── media/
│   └── icon.svg          # Extension icon
├── dist/                 # Compiled JavaScript
├── package.json          # Extension manifest
├── tsconfig.json         # TypeScript config
├── README.md             # This file
└── LICENSE               # MIT License
```

## 🤝 Contributing

Contributions are welcome! Here's how you can help:

1. **Fork** the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to GitHub: `git push origin feature/amazing-feature`
5. Open a **Pull Request**

## 🐛 Troubleshooting

### Extension not loading?
- Ensure OpenClaw Gateway is running
- Check the Gateway URL in settings

### "openclaw not found" error?
- Verify `clawe.openclawPath` in settings
- Ensure OpenClaw is in your system PATH

### Connection refused?
- Make sure OpenClaw is running: `openclaw gateway status`
- Check firewall settings

## 📝 Changelog

See [CHANGELOG.md](CHANGELOG.md) for version history.

## 👤 Author

**Mehul** — [@M-Destiny](https://github.com/M-Destiny)

Built with 🐾 by [Clawe](https://openclaw.ai)

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

<div align="center">

**Made with ☕ and 🐾**

[⭐ Star this repo](https://github.com/M-Destiny/vscode-clawe-extension) • [🐛 Report issues](https://github.com/M-Destiny/vscode-clawe-extension/issues)

</div>
