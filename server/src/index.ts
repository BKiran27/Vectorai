import cors from 'cors';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import {
  abortConversation,
  createConversation,
  deleteConversation,
  exportConversationMarkdown,
  getConversation,
  listConversations,
  listMessages,
  runChatTurn,
  updateConversation,
} from './chat.ts';
import {
  cancelCrewRun,
  createAgent,
  createCrewRun,
  deleteAgent,
  getAgent,
  getCrewRun,
  listAgents,
  listCrewRuns,
  pauseCrewRun,
  startCrewRun,
  updateAgent,
} from './crew.ts';
import { getDb, getSetting, newId, nowIso, setSetting } from './db.ts';
import {
  checkoutBranch,
  createGitCommit,
  getGitDiff,
  getGitLog,
  getGitStatus,
  gitFetch,
  gitMerge,
  gitPull,
  gitPush,
  listGitBranches,
  stageFiles,
  unstageFiles,
} from './git.ts';
import {
  callMcpTool,
  connectAndDiscoverMcp,
  createMcpServer,
  createSkill,
  deleteMcpServer,
  deleteSkill,
  listExtensions,
  listMcpServers,
  listSkills,
  toggleExtension,
  toggleMcpServer,
  toggleSkill,
} from './mcp.ts';
import { createMemory, deleteMemory, listMemory, retrieveRelevantMemory, updateMemory } from './memory.ts';
import { detectRunningServers, getManagedServerStatus, startManagedDevServer, stopManagedDevServer } from './preview.ts';
import { discoverModels, getUsageSummary, listProviders, testProviderConnection, updateProvider } from './providers.ts';
import { sanitizeErrorMessage } from './security.ts';
import {
  clearTerminalSession,
  createTerminalSession,
  getTerminalSession,
  killTerminalSession,
  listTerminalSessions,
  sendTerminalCommand,
  subscribeTerminal,
} from './terminal.ts';
import {
  buildFileTree,
  computeSimpleDiff,
  createCheckpoint,
  createWorkspaceDirectory,
  deleteWorkspaceEntry,
  listCheckpoints,
  readWorkspaceFile,
  renameWorkspaceEntry,
  restoreCheckpoint,
  searchWorkspaceFiles,
  writeWorkspaceFile,
} from './workspace.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  getDb(); // Initialize SQLite schema & defaults
  const app = express();
  app.use(cors({ origin: true }));
  app.use(express.json({ limit: '12mb' }));

  const wrap = (fn: (req: Request, res: Response) => Promise<unknown> | unknown) => async (req: Request, res: Response) => {
    try {
      await fn(req, res);
    } catch (err) {
      res.status(400).json({ error: sanitizeErrorMessage(err) });
    }
  };

  function activeWs(req?: Request): string {
    const queryWs = typeof req?.query?.workspace === 'string' ? req.query.workspace : '';
    const bodyWs = typeof req?.body?.workspacePath === 'string' ? req.body.workspacePath : '';
    return bodyWs || queryWs || getSetting('activeWorkspace', process.cwd());
  }

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, name: 'Vectorai', version: '1.0.0', platform: process.platform, workspace: getSetting('activeWorkspace', process.cwd()) });
  });

  // Settings
  app.get('/api/settings', (_req, res) => {
    const rows = getDb().prepare('SELECT key, value FROM settings').all() as Array<{ key: string; value: string }>;
    const out: Record<string, string> = {};
    for (const r of rows) out[r.key] = r.value;
    res.json(out);
  });
  app.put('/api/settings', (req, res) => {
    for (const [k, v] of Object.entries(req.body ?? {})) {
      setSetting(k, typeof v === 'string' ? v : JSON.stringify(v));
    }
    res.json({ ok: true });
  });

  // Workspaces
  app.get('/api/workspaces', (_req, res) => {
    const rows = getDb().prepare('SELECT * FROM workspaces ORDER BY last_opened_at DESC').all();
    res.json({ activeWorkspace: getSetting('activeWorkspace', process.cwd()), workspaces: rows });
  });
  app.post('/api/workspaces/open', wrap((req, res) => {
    const target = String(req.body?.path || '').trim();
    if (!target || !fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
      throw new Error('Directory does not exist');
    }
    const resolved = path.resolve(target);
    const name = path.basename(resolved) || resolved;
    const ts = nowIso();
    getDb()
      .prepare(
        `INSERT INTO workspaces (id, name, path, instructions, last_opened_at, created_at)
         VALUES (?, ?, ?, '', ?, ?)
         ON CONFLICT(path) DO UPDATE SET last_opened_at = excluded.last_opened_at`,
      )
      .run(newId('ws'), name, resolved, ts, ts);
    setSetting('activeWorkspace', resolved);
    res.json({ ok: true, path: resolved, name });
  }));
  app.put('/api/workspaces/instructions', wrap((req, res) => {
    const ws = activeWs(req);
    const instructions = String(req.body?.instructions ?? '');
    getDb().prepare('UPDATE workspaces SET instructions = ? WHERE path = ?').run(instructions, ws);
    res.json({ ok: true });
  }));

  // Files & Editor
  app.get('/api/files/tree', wrap((req, res) => {
    const ws = activeWs(req);
    const maxDepth = Number(req.query.maxDepth ?? 4);
    res.json({ workspacePath: ws, tree: buildFileTree(ws, maxDepth) });
  }));
  app.get('/api/files/read', wrap((req, res) => {
    res.json(readWorkspaceFile(activeWs(req), String(req.query.path || '')));
  }));
  app.post('/api/files/write', wrap((req, res) => {
    res.json(writeWorkspaceFile(activeWs(req), String(req.body?.path || ''), String(req.body?.content ?? '')));
  }));
  app.post('/api/files/mkdir', wrap((req, res) => {
    res.json(createWorkspaceDirectory(activeWs(req), String(req.body?.path || '')));
  }));
  app.post('/api/files/rename', wrap((req, res) => {
    res.json(renameWorkspaceEntry(activeWs(req), String(req.body?.oldPath || ''), String(req.body?.newPath || '')));
  }));
  app.delete('/api/files', wrap((req, res) => {
    res.json(deleteWorkspaceEntry(activeWs(req), String(req.query.path || req.body?.path || '')));
  }));
  app.get('/api/files/search', wrap((req, res) => {
    res.json({ matches: searchWorkspaceFiles(activeWs(req), String(req.query.q || '')) });
  }));
  app.post('/api/files/diff', wrap((req, res) => {
    res.json({ diff: computeSimpleDiff(String(req.body?.before ?? ''), String(req.body?.after ?? ''), String(req.body?.label || 'file')) });
  }));

  // Checkpoints
  app.get('/api/checkpoints', wrap((req, res) => {
    res.json({ checkpoints: listCheckpoints(activeWs(req)) });
  }));
  app.post('/api/checkpoints', wrap((req, res) => {
    const cp = createCheckpoint({
      workspacePath: activeWs(req),
      label: String(req.body?.label || 'Manual checkpoint'),
      relativePaths: Array.isArray(req.body?.paths) ? req.body.paths.map(String) : [],
    });
    res.json(cp);
  }));
  app.post('/api/checkpoints/:id/restore', wrap((req, res) => {
    res.json(restoreCheckpoint(String(req.params.id)));
  }));

  // Providers & Usage
  app.get('/api/providers', (_req, res) => {
    res.json({ providers: listProviders(), usage: getUsageSummary() });
  });
  app.put('/api/providers/:id', wrap((req, res) => {
    const updated = updateProvider(String(req.params.id), req.body ?? {});
    if (!updated) return res.status(404).json({ error: 'Provider not found' });
    res.json(updated);
  }));
  app.post('/api/providers/:id/test', wrap(async (req, res) => {
    res.json(await testProviderConnection(String(req.params.id)));
  }));
  app.post('/api/providers/:id/models', wrap(async (req, res) => {
    const models = await discoverModels(String(req.params.id));
    res.json({ models });
  }));
  app.get('/api/usage', (_req, res) => {
    res.json(getUsageSummary());
  });

  // Saved Prompts
  app.get('/api/prompts', (_req, res) => {
    res.json({ prompts: getDb().prepare('SELECT * FROM saved_prompts ORDER BY updated_at DESC').all() });
  });
  app.post('/api/prompts', wrap((req, res) => {
    const id = newId('prompt');
    const ts = nowIso();
    getDb()
      .prepare('INSERT INTO saved_prompts (id, title, content, tags_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, String(req.body?.title || 'Prompt'), String(req.body?.content || ''), JSON.stringify(req.body?.tags ?? []), ts, ts);
    res.json(getDb().prepare('SELECT * FROM saved_prompts WHERE id = ?').get(id));
  }));
  app.delete('/api/prompts/:id', (req, res) => {
    getDb().prepare('DELETE FROM saved_prompts WHERE id = ?').run(String(req.params.id));
    res.json({ ok: true });
  });

  // Conversations & Streaming Chat
  app.get('/api/conversations', (req, res) => {
    res.json({ conversations: listConversations(typeof req.query.q === 'string' ? req.query.q : undefined) });
  });
  app.post('/api/conversations', (req, res) => {
    res.json(createConversation(req.body ?? {}));
  });
  app.get('/api/conversations/:id', (req, res) => {
    const conv = getConversation(String(req.params.id));
    if (!conv) return res.status(404).json({ error: 'Conversation not found' });
    res.json({ conversation: conv, messages: listMessages(conv.id) });
  });
  app.put('/api/conversations/:id', (req, res) => {
    const updated = updateConversation(String(req.params.id), req.body ?? {});
    if (!updated) return res.status(404).json({ error: 'Conversation not found' });
    res.json(updated);
  });
  app.delete('/api/conversations/:id', (req, res) => {
    res.json({ ok: deleteConversation(String(req.params.id)) });
  });
  app.post('/api/conversations/:id/stop', (req, res) => {
    res.json({ ok: abortConversation(String(req.params.id)) });
  });
  app.post('/api/conversations/:id/fork', (req, res) => {
    const src = getConversation(String(req.params.id));
    if (!src) return res.status(404).json({ error: 'Conversation not found' });
    const forked = createConversation({
      title: `${src.title} (fork)`,
      workspacePath: src.workspacePath,
      providerId: src.providerId,
      model: src.model,
      agentId: src.agentId,
      systemPrompt: src.systemPrompt,
    });
    const db = getDb();
    const msgs = listMessages(src.id);
    const ins = db.prepare(
      `INSERT INTO messages (id, conversation_id, role, content, attachments_json, tool_calls_json, steps_json, model, provider_id, tokens_in, tokens_out, error, created_at)
       VALUES (?, ?, ?, ?, ?, '[]', ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const m of msgs) {
      ins.run(
        newId('msg'),
        forked.id,
        m.role,
        m.content,
        JSON.stringify(m.attachments ?? []),
        JSON.stringify(m.steps ?? []),
        m.model,
        m.providerId,
        m.tokensIn,
        m.tokensOut,
        m.error,
        m.createdAt,
      );
    }
    res.json(forked);
  });
  app.get('/api/conversations/:id/export', wrap((req, res) => {
    const format = req.query.format === 'json' ? 'json' : 'md';
    if (format === 'json') {
      const conv = getConversation(String(req.params.id));
      res.json({ conversation: conv, messages: conv ? listMessages(conv.id) : [] });
    } else {
      const md = exportConversationMarkdown(String(req.params.id));
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.send(md);
    }
  }));
  app.post('/api/conversations/:id/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const send = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      await runChatTurn({
        conversationId: String(req.params.id),
        content: req.body?.content,
        attachments: req.body?.attachments,
        providerId: req.body?.providerId,
        model: req.body?.model,
        regenerate: Boolean(req.body?.regenerate),
        onEvent: send,
      });
    } catch (err) {
      send({ type: 'error', error: sanitizeErrorMessage(err) });
    } finally {
      res.end();
    }
  });

  // Agents & Multi-Agent Crew
  app.get('/api/agents', (_req, res) => {
    res.json({ agents: listAgents() });
  });
  app.post('/api/agents', wrap((req, res) => {
    res.json(createAgent(req.body));
  }));
  app.put('/api/agents/:id', wrap((req, res) => {
    const updated = updateAgent(String(req.params.id), req.body ?? {});
    if (!updated) return res.status(404).json({ error: 'Agent not found' });
    res.json(updated);
  }));
  app.delete('/api/agents/:id', wrap((req, res) => {
    res.json({ ok: deleteAgent(String(req.params.id)) });
  }));
  app.get('/api/agents/:id', (req, res) => {
    const agent = getAgent(String(req.params.id));
    if (!agent) return res.status(404).json({ error: 'Agent not found' });
    res.json(agent);
  });

  app.get('/api/crew/runs', (_req, res) => {
    res.json({ runs: listCrewRuns() });
  });
  app.get('/api/crew/runs/:id', (req, res) => {
    const run = getCrewRun(String(req.params.id));
    if (!run) return res.status(404).json({ error: 'Run not found' });
    res.json(run);
  });
  app.post('/api/crew/runs', wrap((req, res) => {
    res.json(createCrewRun(req.body ?? {}));
  }));
  app.post('/api/crew/runs/:id/start', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    const send = (evt: Record<string, unknown>) => res.write(`data: ${JSON.stringify(evt)}\n\n`);
    try {
      const run = await startCrewRun(String(req.params.id), send);
      send({ type: 'final', run });
    } catch (err) {
      send({ type: 'error', error: sanitizeErrorMessage(err) });
    } finally {
      res.end();
    }
  });
  app.post('/api/crew/runs/:id/pause', (req, res) => {
    res.json({ ok: pauseCrewRun(String(req.params.id)) });
  });
  app.post('/api/crew/runs/:id/cancel', (req, res) => {
    res.json({ ok: cancelCrewRun(String(req.params.id)) });
  });

  // Terminal
  app.get('/api/terminal/sessions', (_req, res) => {
    res.json({ sessions: listTerminalSessions() });
  });
  app.post('/api/terminal/sessions', wrap((req, res) => {
    res.json(createTerminalSession(activeWs(req), req.body?.name));
  }));
  app.post('/api/terminal/sessions/:id/exec', (req, res) => {
    res.json(sendTerminalCommand(String(req.params.id), String(req.body?.command ?? ''), Boolean(req.body?.allowCaution)));
  });
  app.post('/api/terminal/sessions/:id/clear', (req, res) => {
    clearTerminalSession(String(req.params.id));
    res.json({ ok: true });
  });
  app.delete('/api/terminal/sessions/:id', (req, res) => {
    res.json({ ok: killTerminalSession(String(req.params.id)) });
  });

  // Git
  app.get('/api/git/status', wrap(async (req, res) => {
    res.json(await getGitStatus(activeWs(req)));
  }));
  app.get('/api/git/branches', wrap(async (req, res) => {
    res.json({ branches: await listGitBranches(activeWs(req)) });
  }));
  app.post('/api/git/checkout', wrap(async (req, res) => {
    res.json(await checkoutBranch(activeWs(req), String(req.body?.branch || ''), Boolean(req.body?.create)));
  }));
  app.post('/api/git/stage', wrap(async (req, res) => {
    await stageFiles(activeWs(req), req.body?.files);
    res.json({ ok: true });
  }));
  app.post('/api/git/unstage', wrap(async (req, res) => {
    await unstageFiles(activeWs(req), req.body?.files);
    res.json({ ok: true });
  }));
  app.get('/api/git/diff', wrap(async (req, res) => {
    const diff = await getGitDiff(activeWs(req), {
      staged: req.query.staged === 'true',
      filePath: typeof req.query.path === 'string' ? req.query.path : undefined,
    });
    res.json({ diff });
  }));
  app.post('/api/git/commit', wrap(async (req, res) => {
    res.json(await createGitCommit(activeWs(req), String(req.body?.message || '')));
  }));
  app.get('/api/git/log', wrap(async (req, res) => {
    res.json({ commits: await getGitLog(activeWs(req), Number(req.query.limit ?? 25)) });
  }));
  app.post('/api/git/fetch', wrap(async (req, res) => {
    res.json(await gitFetch(activeWs(req)));
  }));
  app.post('/api/git/pull', wrap(async (req, res) => {
    res.json(await gitPull(activeWs(req)));
  }));
  app.post('/api/git/push', wrap(async (req, res) => {
    res.json(await gitPush(activeWs(req)));
  }));
  app.post('/api/git/merge', wrap(async (req, res) => {
    res.json(await gitMerge(activeWs(req), String(req.body?.branch || '')));
  }));

  // Browser Preview
  app.get('/api/preview/detect', wrap(async (_req, res) => {
    res.json({ servers: await detectRunningServers(), managed: getManagedServerStatus() });
  }));
  app.post('/api/preview/start', wrap((req, res) => {
    res.json(startManagedDevServer({ command: String(req.body?.command || 'npm run dev'), cwd: activeWs(req), url: req.body?.url }));
  }));
  app.post('/api/preview/stop', (_req, res) => {
    res.json({ ok: stopManagedDevServer() });
  });

  // Memory
  app.get('/api/memory', (req, res) => {
    const ws = typeof req.query.workspace === 'string' ? req.query.workspace : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    res.json({ items: listMemory(ws, category) });
  });
  app.post('/api/memory', wrap((req, res) => {
    res.json(createMemory(req.body ?? {}));
  }));
  app.put('/api/memory/:id', wrap((req, res) => {
    const updated = updateMemory(String(req.params.id), req.body ?? {});
    if (!updated) return res.status(404).json({ error: 'Memory item not found' });
    res.json(updated);
  }));
  app.delete('/api/memory/:id', (req, res) => {
    res.json({ ok: deleteMemory(String(req.params.id)) });
  });
  app.get('/api/memory/search', (req, res) => {
    res.json({
      items: retrieveRelevantMemory({
        query: String(req.query.q || ''),
        workspacePath: typeof req.query.workspace === 'string' ? req.query.workspace : undefined,
      }),
    });
  });

  // MCP, Extensions, Skills & Logs
  app.get('/api/mcp/servers', (_req, res) => {
    res.json({ servers: listMcpServers() });
  });
  app.post('/api/mcp/servers', wrap((req, res) => {
    res.json(createMcpServer(req.body ?? {}));
  }));
  app.post('/api/mcp/servers/:id/connect', wrap(async (req, res) => {
    res.json(await connectAndDiscoverMcp(String(req.params.id)));
  }));
  app.post('/api/mcp/servers/:id/toggle', (req, res) => {
    res.json(toggleMcpServer(String(req.params.id), Boolean(req.body?.enabled)));
  });
  app.post('/api/mcp/servers/:id/call', wrap(async (req, res) => {
    const result = await callMcpTool(String(req.params.id), String(req.body?.toolName || ''), req.body?.args ?? {});
    res.json({ result });
  }));
  app.delete('/api/mcp/servers/:id', (req, res) => {
    res.json({ ok: deleteMcpServer(String(req.params.id)) });
  });

  app.get('/api/extensions', (_req, res) => {
    res.json({ extensions: listExtensions() });
  });
  app.post('/api/extensions/:id/toggle', (req, res) => {
    toggleExtension(String(req.params.id), Boolean(req.body?.enabled));
    res.json({ ok: true });
  });

  app.get('/api/skills', (_req, res) => {
    res.json({ skills: listSkills() });
  });
  app.post('/api/skills', wrap((req, res) => {
    res.json(createSkill(req.body ?? {}));
  }));
  app.post('/api/skills/:id/toggle', (req, res) => {
    toggleSkill(String(req.params.id), Boolean(req.body?.enabled));
    res.json({ ok: true });
  });
  app.delete('/api/skills/:id', (req, res) => {
    res.json({ ok: deleteSkill(String(req.params.id)) });
  });

  app.get('/api/logs/tools', (_req, res) => {
    res.json({ logs: getDb().prepare('SELECT * FROM tool_logs ORDER BY created_at DESC LIMIT 100').all() });
  });

  // Serve built frontend in production
  const distDir = path.resolve(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

export function startServer(port = Number(process.env.VECTORAI_PORT || 4321), host = process.env.VECTORAI_HOST || '127.0.0.1') {
  const app = createApp();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws/terminal' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws/terminal', `http://${host}:${port}`);
    const sessionId = url.searchParams.get('sessionId') || '';
    const session = getTerminalSession(sessionId);
    if (!session) {
      ws.send(JSON.stringify({ type: 'stderr', data: 'Terminal session not found\n' }));
      ws.close();
      return;
    }

    // Replay recent output
    for (const evt of session.output.slice(-100)) {
      ws.send(JSON.stringify(evt));
    }

    const unsub = subscribeTerminal(sessionId, (evt) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(evt));
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { type?: string; command?: string; allowCaution?: boolean };
        if (msg.type === 'exec' && typeof msg.command === 'string') {
          sendTerminalCommand(sessionId, msg.command, Boolean(msg.allowCaution));
        }
      } catch {
        // ignore malformed message
      }
    });

    ws.on('close', () => unsub());
  });

  return new Promise<{ server: http.Server; port: number }>((resolve) => {
    server.listen(port, host, () => {
      console.log(`Vectorai server listening at http://${host}:${port}`);
      resolve({ server, port });
    });
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isMain) {
  startServer();
}
