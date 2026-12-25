import { logToolExecution } from './db.ts';
import { getGitDiff, getGitStatus } from './git.ts';
import { callMcpTool, getConnectedMcpToolDefinitions } from './mcp.ts';
import { createMemory, retrieveRelevantMemory } from './memory.ts';
import type { ToolDefinition } from './providers.ts';
import { sanitizeErrorMessage } from './security.ts';
import { runOneShotCommand } from './terminal.ts';
import {
  buildFileTree,
  createCheckpoint,
  deleteWorkspaceEntry,
  editWorkspaceFile,
  readWorkspaceFile,
  searchWorkspaceFiles,
  writeWorkspaceFile,
} from './workspace.ts';

export const BUILTIN_TOOL_DEFS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'list_files',
      description: 'List files and directories in the active project workspace.',
      parameters: {
        type: 'object',
        properties: {
          maxDepth: { type: 'number', description: 'Maximum recursion depth (default 3).' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read a text file inside the active project workspace.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative path inside the workspace.' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Create or overwrite a file inside the active project workspace.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative path inside the workspace.' },
          content: { type: 'string', description: 'Complete file contents.' },
        },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description: 'Replace an exact text segment inside an existing workspace file.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative path inside the workspace.' },
          target: { type: 'string', description: 'Exact existing text to replace.' },
          replacement: { type: 'string', description: 'Replacement text.' },
        },
        required: ['path', 'target', 'replacement'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_file',
      description: 'Delete a file inside the active project workspace.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative path inside the workspace.' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_files',
      description: 'Search filenames and file contents across the workspace.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search text.' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_command',
      description: 'Execute a shell command in the active workspace directory.',
      parameters: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'Shell command to execute.' },
        },
        required: ['command'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_status',
      description: 'Check git repository branch and modified files.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'git_diff',
      description: 'Get git diff of working tree or staged changes.',
      parameters: {
        type: 'object',
        properties: {
          staged: { type: 'boolean' },
          filePath: { type: 'string' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'memory_search',
      description: 'Search persistent project memory for architecture, decisions, conventions, and known bugs.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'memory_save',
      description: 'Save a useful project fact, architectural decision, convention, or bug into persistent memory.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          content: { type: 'string' },
          category: { type: 'string', enum: ['architecture', 'stack', 'files', 'conventions', 'decisions', 'bugs', 'tasks', 'handoff', 'notes'] },
          tags: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'content'],
      },
    },
  },
];

export interface ToolExecContext {
  workspacePath: string;
  source: string;
  conversationId?: string;
  allowedTools?: string[];
  allowWrite?: boolean;
  allowShell?: boolean;
}

export function getAvailableToolDefinitions(allowedTools?: string[], includeMcp = true): ToolDefinition[] {
  const builtins = allowedTools && allowedTools.length > 0
    ? BUILTIN_TOOL_DEFS.filter((t) => allowedTools.includes(t.function.name))
    : BUILTIN_TOOL_DEFS;

  if (!includeMcp) return builtins;

  const mcpTools = getConnectedMcpToolDefinitions().map((entry) => ({
    type: 'function' as const,
    function: {
      name: `mcp__${entry.serverId}__${entry.tool.name}`,
      description: `[MCP:${entry.serverName}] ${entry.tool.description}`,
      parameters: entry.tool.inputSchema || { type: 'object', properties: {} },
    },
  }));

  return [...builtins, ...mcpTools];
}

function flattenTree(nodes: ReturnType<typeof buildFileTree>, out: string[] = []): string[] {
  for (const n of nodes) {
    out.push(n.type === 'directory' ? `${n.relativePath}/` : n.relativePath);
    if (n.children) flattenTree(n.children, out);
  }
  return out;
}

export async function executeTool(
  toolName: string,
  rawArgs: string | Record<string, unknown>,
  ctx: ToolExecContext,
): Promise<{ ok: boolean; output: string; touchedFile?: string }> {
  const start = Date.now();
  let args: Record<string, unknown> = {};
  try {
    args = typeof rawArgs === 'string' ? JSON.parse(rawArgs || '{}') : rawArgs;
  } catch {
    return { ok: false, output: `Invalid JSON arguments for tool ${toolName}` };
  }

  // Permission enforcement
  if (ctx.allowedTools && ctx.allowedTools.length > 0 && !toolName.startsWith('mcp__') && !ctx.allowedTools.includes(toolName)) {
    const msg = `Permission denied: tool "${toolName}" is not enabled for ${ctx.source}`;
    logToolExecution({ source: ctx.source, toolName, args, resultPreview: msg, status: 'blocked', durationMs: Date.now() - start });
    return { ok: false, output: msg };
  }
  if ((toolName === 'write_file' || toolName === 'edit_file' || toolName === 'delete_file') && ctx.allowWrite === false) {
    const msg = `Permission denied: write access disabled for ${ctx.source}`;
    logToolExecution({ source: ctx.source, toolName, args, resultPreview: msg, status: 'blocked', durationMs: Date.now() - start });
    return { ok: false, output: msg };
  }
  if (toolName === 'run_command' && ctx.allowShell === false) {
    const msg = `Permission denied: shell access disabled for ${ctx.source}`;
    logToolExecution({ source: ctx.source, toolName, args, resultPreview: msg, status: 'blocked', durationMs: Date.now() - start });
    return { ok: false, output: msg };
  }

  try {
    // MCP tool dispatch
    if (toolName.startsWith('mcp__')) {
      const rest = toolName.slice(5);
      const splitIdx = rest.indexOf('__');
      if (splitIdx === -1) throw new Error(`Malformed MCP tool name: ${toolName}`);
      const serverId = rest.slice(0, splitIdx);
      const remoteName = rest.slice(splitIdx + 2);
      const out = await callMcpTool(serverId, remoteName, args);
      return { ok: true, output: out.slice(0, 12_000) };
    }

    let output = '';
    let touchedFile: string | undefined;

    switch (toolName) {
      case 'list_files': {
        const depth = typeof args.maxDepth === 'number' ? Math.min(5, Math.max(1, args.maxDepth)) : 3;
        const tree = buildFileTree(ctx.workspacePath, depth, 250);
        output = flattenTree(tree).join('\n') || '(empty workspace)';
        break;
      }
      case 'read_file': {
        const res = readWorkspaceFile(ctx.workspacePath, String(args.path || ''));
        output = res.content.slice(0, 18_000);
        break;
      }
      case 'write_file': {
        const rel = String(args.path || '');
        createCheckpoint({
          workspacePath: ctx.workspacePath,
          label: `Before write_file: ${rel}`,
          conversationId: ctx.conversationId,
          relativePaths: [rel],
        });
        const res = writeWorkspaceFile(ctx.workspacePath, rel, String(args.content ?? ''));
        touchedFile = res.relativePath;
        output = `Wrote ${res.relativePath} (${res.size} bytes)`;
        break;
      }
      case 'edit_file': {
        const rel = String(args.path || '');
        createCheckpoint({
          workspacePath: ctx.workspacePath,
          label: `Before edit_file: ${rel}`,
          conversationId: ctx.conversationId,
          relativePaths: [rel],
        });
        const res = editWorkspaceFile(ctx.workspacePath, rel, String(args.target ?? ''), String(args.replacement ?? ''));
        touchedFile = res.relativePath;
        output = `Edited ${res.relativePath} (${res.replacements} replacement(s))`;
        break;
      }
      case 'delete_file': {
        const rel = String(args.path || '');
        createCheckpoint({
          workspacePath: ctx.workspacePath,
          label: `Before delete_file: ${rel}`,
          conversationId: ctx.conversationId,
          relativePaths: [rel],
        });
        const res = deleteWorkspaceEntry(ctx.workspacePath, rel);
        touchedFile = res.relativePath;
        output = `Deleted ${res.relativePath}`;
        break;
      }
      case 'search_files': {
        const matches = searchWorkspaceFiles(ctx.workspacePath, String(args.query || ''), 50);
        output = matches.map((m) => `${m.relativePath}:${m.line}  ${m.text}`).join('\n') || 'No matches found.';
        break;
      }
      case 'run_command': {
        const res = await runOneShotCommand(String(args.command || ''), ctx.workspacePath);
        output = `Exit code: ${res.exitCode}\n${res.stdout ? `STDOUT:\n${res.stdout.slice(0, 6000)}\n` : ''}${res.stderr ? `STDERR:\n${res.stderr.slice(0, 4000)}` : ''}`.trim();
        break;
      }
      case 'git_status': {
        const st = await getGitStatus(ctx.workspacePath);
        output = JSON.stringify(st, null, 2);
        break;
      }
      case 'git_diff': {
        const diff = await getGitDiff(ctx.workspacePath, {
          staged: Boolean(args.staged),
          filePath: args.filePath ? String(args.filePath) : undefined,
        });
        output = diff.slice(0, 12_000) || '(no diff)';
        break;
      }
      case 'memory_search': {
        const items = retrieveRelevantMemory({ query: String(args.query || ''), workspacePath: ctx.workspacePath });
        output = items.map((m) => `[${m.category}] ${m.title}: ${m.content}`).join('\n') || 'No relevant memory found.';
        break;
      }
      case 'memory_save': {
        const saved = createMemory({
          workspacePath: ctx.workspacePath,
          title: String(args.title || 'Note'),
          content: String(args.content || ''),
          category: (args.category as Parameters<typeof createMemory>[0]['category']) || 'notes',
          tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
          source: ctx.source,
        });
        output = `Saved memory "${saved.title}" (${saved.id})`;
        break;
      }
      default:
        throw new Error(`Unknown tool: ${toolName}`);
    }

    logToolExecution({ source: ctx.source, toolName, args, resultPreview: output, status: 'ok', durationMs: Date.now() - start });
    return { ok: true, output, touchedFile };
  } catch (err) {
    const msg = sanitizeErrorMessage(err);
    logToolExecution({ source: ctx.source, toolName, args, resultPreview: msg, status: 'error', durationMs: Date.now() - start });
    return { ok: false, output: `Tool error: ${msg}` };
  }
}
