import * as vscode from 'vscode';
import { spawn } from 'child_process';
import * as path from 'path';

let clawePanel: vscode.WebviewPanel | undefined;
let messageHistory: Array<{ role: string; content: string }> = [];

export function activate(context: vscode.ExtensionContext) {
  // Register the sidebar view
  const claweView = vscode.window.registerWebviewViewProvider(
    'clawe-sidebar',
    new ClaweSidebarProvider(context),
    { webviewOptions: { retainContextWhenHidden: true } }
  );

  // Register commands
  const sendSelection = vscode.commands.registerCommand('clawe.sendSelection', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('No active editor');
      return;
    }

    const selection = editor.selection;
    const text = selection.isEmpty 
      ? editor.document.getText() 
      : editor.document.getText(selection);

    if (!text.trim()) {
      vscode.window.showWarningMessage('No text selected');
      return;
    }

    await sendToClawe(text, 'selection');
  });

  const sendFile = vscode.commands.registerCommand('clawe.sendFile', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('No active editor');
      return;
    }

    const document = editor.document;
    const fileName = path.basename(document.fileName);
    const content = document.getText();

    await sendToClawe(`File: ${fileName}\n\n${content}`, 'file');
  });

  context.subscriptions.push(claweView, sendSelection, sendFile);
}

let cachedSessionId: string | null = null;

async function getMainSessionId(openclawPath: string): Promise<string> {
  if (cachedSessionId) {
    return cachedSessionId;
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(openclawPath, ['sessions'], {
      shell: true,
      env: { ...process.env }
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `Process exited with code ${code}`));
        return;
      }

      // Parse session list to find main session
      const lines = stdout.split('\n');
      for (const line of lines) {
        if (line.includes('agent:main:main')) {
          // Extract session ID from the line
          const idMatch = line.match(/id:([a-f0-9-]+)/);
          if (idMatch) {
            cachedSessionId = idMatch[1];
            resolve(cachedSessionId);
            return;
          }
        }
      }

      reject(new Error('Could not find main session ID'));
    });

    proc.on('error', (err) => {
      reject(err);
    });
  });
}

async function sendToClawe(content: string, contextType: string): Promise<string> {
  const config = vscode.workspace.getConfiguration('clawe');
  const openclawPath = config.get<string>('openclawPath') || 'openclaw';

  // Get the main session ID
  const sessionId = await getMainSessionId(openclawPath);

  return new Promise((resolve, reject) => {
    const args = ['agent', '--session-id', sessionId, '--message', content, '--json'];
    
    const proc = spawn(openclawPath, args, {
      shell: true,
      env: { ...process.env }
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `Process exited with code ${code}`));
        return;
      }

      try {
        // Try to parse JSON output
        const lines = stdout.trim().split('\n');
        let response = '';
        
        for (const line of lines.reverse()) {
          try {
            const parsed = JSON.parse(line);
            if (parsed.reply || parsed.text || parsed.message) {
              response = parsed.reply || parsed.text || parsed.message;
              break;
            }
          } catch {
            // Not JSON, use as raw response
          }
        }
        
        if (!response && stdout.trim()) {
          response = stdout.trim();
        }
        
        resolve(response);
      } catch (err) {
        reject(err);
      }
    });

    proc.on('error', (err) => {
      reject(err);
    });
  });
}

class ClaweSidebarProvider implements vscode.WebviewViewProvider {
  constructor(private context: vscode.ExtensionContext) {}

  resolveWebviewView(webviewView: vscode.WebviewView) {
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.context.extensionUri]
    };

    webviewView.webview.html = this.getHtml();

    webviewView.webview.onDidReceiveMessage(async (message) => {
      if (message.type === 'send') {
        const userMessage = message.content;
        
        // Add user message to history
        messageHistory.push({ role: 'user', content: userMessage });
        
        // Update UI to show user message
        webviewView.webview.postMessage({ 
          type: 'message', 
          role: 'user', 
          content: userMessage 
        });

        try {
          // Send to Clawe and get response
          const response = await sendToClawe(userMessage, 'chat');
          
          // Add assistant response to history
          messageHistory.push({ role: 'assistant', content: response });
          
          // Update UI with assistant response
          webviewView.webview.postMessage({ 
            type: 'message', 
            role: 'assistant', 
            content: response 
          });
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : 'Unknown error';
          webviewView.webview.postMessage({ 
            type: 'error', 
            content: errorMsg 
          });
        }
      } else if (message.type === 'sendFile') {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
          webviewView.webview.postMessage({ 
            type: 'error', 
            content: 'No active editor' 
          });
          return;
        }

        const document = editor.document;
        const fileName = path.basename(document.fileName);
        const content = document.getText();
        
        const fileMessage = `Here's the content of \`${fileName}\`:\n\n\`\`\`\n${content}\n\`\`\``;
        
        messageHistory.push({ role: 'user', content: fileMessage });
        webviewView.webview.postMessage({ 
          type: 'message', 
          role: 'user', 
          content: fileMessage 
        });

        try {
          const response = await sendToClawe(fileMessage, 'file');
          messageHistory.push({ role: 'assistant', content: response });
          webviewView.webview.postMessage({ 
            type: 'message', 
            role: 'assistant', 
            content: response 
          });
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : 'Unknown error';
          webviewView.webview.postMessage({ 
            type: 'error', 
            content: errorMsg 
          });
        }
      } else if (message.type === 'sendSelection') {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
          webviewView.webview.postMessage({ 
            type: 'error', 
            content: 'No active editor' 
          });
          return;
        }

        const selection = editor.selection;
        const text = selection.isEmpty 
          ? editor.document.getText() 
          : editor.document.getText(selection);

        if (!text.trim()) {
          webviewView.webview.postMessage({ 
            type: 'error', 
            content: 'No text selected' 
          });
          return;
        }

        const selectionMessage = `Here's the selected code:\n\n\`\`\`\n${text}\n\`\`\``;
        
        messageHistory.push({ role: 'user', content: selectionMessage });
        webviewView.webview.postMessage({ 
          type: 'message', 
          role: 'user', 
          content: selectionMessage 
        });

        try {
          const response = await sendToClawe(selectionMessage, 'selection');
          messageHistory.push({ role: 'assistant', content: response });
          webviewView.webview.postMessage({ 
            type: 'message', 
            role: 'assistant', 
            content: response 
          });
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : 'Unknown error';
          webviewView.webview.postMessage({ 
            type: 'error', 
            content: errorMsg 
          });
        }
      } else if (message.type === 'clear') {
        messageHistory = [];
        webviewView.webview.postMessage({ type: 'clear' });
      }
    });
  }

  private getHtml(): string {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * {
      box-sizing: border-box;
    }
    
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      background: #1e1e1e;
      color: #d4d4d4;
      height: 100vh;
      display: flex;
      flex-direction: column;
    }

    .header {
      padding: 12px 16px;
      background: #252526;
      border-bottom: 1px solid #3c3c3c;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .header h1 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      color: #fff;
    }

    .header-actions {
      display: flex;
      gap: 8px;
    }

    .btn {
      padding: 6px 12px;
      border: none;
      border-radius: 4px;
      font-size: 12px;
      cursor: pointer;
      transition: background 0.2s;
    }

    .btn-primary {
      background: #0e639c;
      color: #fff;
    }

    .btn-primary:hover {
      background: #1177bb;
    }

    .btn-secondary {
      background: #3c3c3c;
      color: #d4d4d4;
    }

    .btn-secondary:hover {
      background: #4a4a4a;
    }

    .context-buttons {
      padding: 8px 16px;
      background: #2d2d2d;
      border-bottom: 1px solid #3c3c3c;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .context-btn {
      padding: 4px 8px;
      border: 1px solid #3c3c3c;
      border-radius: 4px;
      background: #252526;
      color: #d4d4d4;
      font-size: 11px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .context-btn:hover {
      background: #3c3c3c;
      border-color: #505050;
    }

    .chat-container {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .message {
      max-width: 100%;
      padding: 12px;
      border-radius: 8px;
      word-wrap: break-word;
      white-space: pre-wrap;
    }

    .message.user {
      background: #0e639c;
      align-self: flex-end;
      margin-left: 20%;
    }

    .message.assistant {
      background: #2d2d30;
      align-self: flex-start;
      margin-right: 20%;
    }

    .message.error {
      background: #5a1d1d;
      color: #f48771;
    }

    .message-content {
      font-size: 13px;
      line-height: 1.5;
    }

    .message-content code {
      background: #1e1e1e;
      padding: 2px 4px;
      border-radius: 3px;
      font-family: 'Consolas', 'Monaco', monospace;
      font-size: 12px;
    }

    .message-content pre {
      background: #1e1e1e;
      padding: 12px;
      border-radius: 6px;
      overflow-x: auto;
      margin: 8px 0;
    }

    .message-content pre code {
      background: transparent;
      padding: 0;
    }

    .input-container {
      padding: 16px;
      background: #252526;
      border-top: 1px solid #3c3c3c;
    }

    .input-wrapper {
      display: flex;
      gap: 8px;
    }

    #message-input {
      flex: 1;
      padding: 10px 14px;
      border: 1px solid #3c3c3c;
      border-radius: 6px;
      background: #3c3c3c;
      color: #d4d4d4;
      font-size: 13px;
      resize: none;
      min-height: 40px;
      max-height: 120px;
      font-family: inherit;
    }

    #message-input:focus {
      outline: none;
      border-color: #0e639c;
    }

    #message-input::placeholder {
      color: #808080;
    }

    .send-btn {
      padding: 10px 16px;
      background: #0e639c;
      color: #fff;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
    }

    .send-btn:hover {
      background: #1177bb;
    }

    .send-btn:disabled {
      background: #4a4a4a;
      cursor: not-allowed;
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: #808080;
      text-align: center;
      padding: 32px;
    }

    .empty-state h2 {
      margin: 0 0 8px;
      font-size: 18px;
      font-weight: 500;
      color: #d4d4d4;
    }

    .empty-state p {
      margin: 0;
      font-size: 13px;
    }

    .typing {
      display: flex;
      gap: 4px;
      padding: 12px;
    }

    .typing span {
      width: 8px;
      height: 8px;
      background: #808080;
      border-radius: 50%;
      animation: typing 1.4s infinite;
    }

    .typing span:nth-child(2) {
      animation-delay: 0.2s;
    }

    .typing span:nth-child(3) {
      animation-delay: 0.4s;
    }

    @keyframes typing {
      0%, 60%, 100% {
        transform: translateY(0);
        opacity: 0.4;
      }
      30% {
        transform: translateY(-4px);
        opacity: 1;
      }
    }

    .hidden {
      display: none !important;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>🦞 Clawe</h1>
    <div class="header-actions">
      <button class="btn btn-secondary" id="clear-btn">Clear</button>
    </div>
  </div>

  <div class="context-buttons">
    <button class="context-btn" id="send-selection-btn">
      <span>📋</span> Send Selection
    </button>
    <button class="context-btn" id="send-file-btn">
      <span>📄</span> Send File
    </button>
  </div>

  <div class="chat-container" id="chat-container">
    <div class="empty-state" id="empty-state">
      <h2>Start a conversation</h2>
      <p>Send a message or use the context buttons above to share code with Clawe.</p>
    </div>
    <div class="typing hidden" id="typing-indicator">
      <span></span>
      <span></span>
      <span></span>
    </div>
  </div>

  <div class="input-container">
    <div class="input-wrapper">
      <textarea id="message-input" placeholder="Ask Clawe something..." rows="1"></textarea>
      <button class="send-btn" id="send-btn">Send</button>
    </div>
  </div>

  <script>
    const chatContainer = document.getElementById('chat-container');
    const messageInput = document.getElementById('message-input');
    const sendBtn = document.getElementById('send-btn');
    const emptyState = document.getElementById('empty-state');
    const typingIndicator = document.getElementById('typing-indicator');
    const clearBtn = document.getElementById('clear-btn');
    const sendSelectionBtn = document.getElementById('send-selection-btn');
    const sendFileBtn = document.getElementById('send-file-btn');

    function showTyping() {
      typingIndicator.classList.remove('hidden');
      emptyState.classList.add('hidden');
    }

    function hideTyping() {
      typingIndicator.classList.add('hidden');
    }

    function addMessage(role, content) {
      hideTyping();
      emptyState.classList.add('hidden');

      const messageDiv = document.createElement('div');
      messageDiv.className = 'message ' + role;

      // Simple markdown-like rendering
      let html = content
        .replace(/\`\`\`([\\s\\S]*?)\`\`\`/g, '<pre><code>$1</code></pre>')
        .replace(/\`([^\`]+)\`/g, '<code>$1</code>')
        .replace(/\\n/g, '<br>');

      messageDiv.innerHTML = '<div class="message-content">' + html + '</div>';
      
      // Insert before typing indicator
      chatContainer.insertBefore(messageDiv, typingIndicator);
      
      // Scroll to bottom
      chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    function addError(content) {
      hideTyping();
      emptyState.classList.add('hidden');

      const messageDiv = document.createElement('div');
      messageDiv.className = 'message error';
      messageDiv.innerHTML = '<div class="message-content">' + content + '</div>';
      
      chatContainer.insertBefore(messageDiv, typingIndicator);
      chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    function clearChat() {
      const messages = chatContainer.querySelectorAll('.message');
      messages.forEach(msg => msg.remove());
      emptyState.classList.remove('hidden');
      hideTyping();
    }

    function sendMessage() {
      const content = messageInput.value.trim();
      if (!content) return;

      messageInput.value = '';
      showTyping();

      // Send to extension
      vscode.postMessage({ type: 'send', content });
    }

    // Event listeners
    sendBtn.addEventListener('click', sendMessage);
    
    messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    clearBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'clear' });
      clearChat();
    });

    sendSelectionBtn.addEventListener('click', () => {
      showTyping();
      vscode.postMessage({ type: 'sendSelection' });
    });

    sendFileBtn.addEventListener('click', () => {
      showTyping();
      vscode.postMessage({ type: 'sendFile' });
    });

    // Handle messages from extension
    window.addEventListener('message', (event) => {
      const message = event.data;
      
      if (message.type === 'message') {
        addMessage(message.role, message.content);
      } else if (message.type === 'error') {
        addError(message.content);
      } else if (message.type === 'clear') {
        clearChat();
      }
    });
  </script>
</body>
</html>`;
  }
}

export function deactivate() {}
