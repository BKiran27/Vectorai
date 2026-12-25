import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { after, before, describe, it } from 'node:test';

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vectorai-test-'));
const tempDataDir = path.join(tempRoot, 'data');
const tempWsDir = path.join(tempRoot, 'workspace');
fs.mkdirSync(tempDataDir, { recursive: true });
fs.mkdirSync(tempWsDir, { recursive: true });
process.env.VECTORAI_DATA_DIR = tempDataDir;

import { closeDb, getDb } from '../server/src/db.ts';
import {
  BATON_CAPS,
  createCrewRun,
  formatBatonPrompt,
  listAgents,
  parseBatonBlock,
} from '../server/src/crew.ts';
import { createMemory, deleteMemory, retrieveRelevantMemory } from '../server/src/memory.ts';
import { createGitCommit, getGitLog, getGitStatus, stageFiles } from '../server/src/git.ts';
import {
  classifyCommand,
  decryptSecret,
  encryptSecret,
  redactSecrets,
  resolveWorkspacePath,
} from '../server/src/security.ts';
import {
  buildFileTree,
  createCheckpoint,
  editWorkspaceFile,
  readWorkspaceFile,
  restoreCheckpoint,
  searchWorkspaceFiles,
  writeWorkspaceFile,
} from '../server/src/workspace.ts';
import { createConversation, deleteConversation, exportConversationMarkdown, listConversations } from '../server/src/chat.ts';
import { listProviders, updateProvider } from '../server/src/providers.ts';
import { createApp } from '../server/src/index.ts';

describe('Vectorai Core Suite', () => {
  before(() => {
    getDb();
  });

  after(() => {
    closeDb();
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('encrypts/decrypts secrets with AES-256-GCM and redacts logs', () => {
    const secret = 'sk-test1234567890abcdef';
    const enc = encryptSecret(secret);
    assert.ok(enc.startsWith('enc:v1:'));
    assert.notEqual(enc, secret);
    assert.equal(decryptSecret(enc), secret);
    assert.ok(!redactSecrets(`Bearer ${secret}`).includes(secret));
  });

  it('blocks path traversal outside workspace root', () => {
    const safe = resolveWorkspacePath(tempWsDir, 'src/index.ts');
    assert.ok(safe.startsWith(path.resolve(tempWsDir)));
    assert.throws(() => resolveWorkspacePath(tempWsDir, '../../etc/passwd'), /Path traversal blocked/);
  });

  it('classifies dangerous and caution shell commands', () => {
    assert.equal(classifyCommand('npm test').level, 'safe');
    assert.equal(classifyCommand('git push --force origin main').level, 'blocked');
    assert.equal(classifyCommand('rm -rf /').level, 'blocked');
    assert.equal(classifyCommand('git reset --hard HEAD~1').level, 'caution');
  });

  it('seeds all 9 AI providers and encrypts stored keys', () => {
    const providers = listProviders();
    assert.equal(providers.length, 9);
    const updated = updateProvider('openai', { apiKey: 'sk-proj-fakekey123456789' });
    assert.ok(updated?.hasKey);
    assert.ok(!updated!.maskedKey.includes('fakekey123456789'));
    updateProvider('openai', { clearApiKey: true });
  });

  it('persists conversations and exports Markdown', () => {
    const conv = createConversation({ title: 'Test Chat', workspacePath: tempWsDir });
    assert.ok(listConversations('Test').some((c) => c.id === conv.id));
    const md = exportConversationMarkdown(conv.id);
    assert.ok(md.includes('# Test Chat'));
    assert.ok(deleteConversation(conv.id));
  });

  it('seeds 6 default Crew agents and caps Baton Relay prompts', () => {
    const agents = listAgents();
    const keys = agents.map((a) => a.key);
    for (const expected of ['scout', 'maker', 'critic', 'tester', 'writer', 'keeper']) {
      assert.ok(keys.includes(expected), `Missing default agent: ${expected}`);
    }
    const longBaton = formatBatonPrompt({
      goal: 'Ship auth',
      lastFrom: 'Scout',
      lastNote: 'A'.repeat(2000),
      trail: Array.from({ length: 12 }, (_, i) => `Agent${i}: ${'x'.repeat(200)}`),
      problems: ['Missing rate limit', 'Weak cookie flag'],
      filesTouched: ['src/auth.ts'],
    });
    assert.ok(longBaton.length <= BATON_CAPS.BATON_CAP);

    const parsed = parseBatonBlock('Done.\n```baton\n{"note":"Implemented login","trail":"added login","problems":["add test"],"files":["src/auth.ts"]}\n```');
    assert.equal(parsed.note, 'Implemented login');
    assert.deepEqual(parsed.problems, ['add test']);
    assert.deepEqual(parsed.files, ['src/auth.ts']);

    const run = createCrewRun({ goal: 'Add authentication', workspacePath: tempWsDir });
    assert.equal(run.status, 'pending');
    assert.equal(run.legOrder.length, 6);
  });

  it('reads, writes, edits, searches files and restores checkpoints', () => {
    writeWorkspaceFile(tempWsDir, 'hello.ts', 'export const greet = "world";\n');
    const cp = createCheckpoint({ workspacePath: tempWsDir, label: 'before edit', relativePaths: ['hello.ts'] });
    editWorkspaceFile(tempWsDir, 'hello.ts', '"world"', '"vectorai"');
    assert.ok(readWorkspaceFile(tempWsDir, 'hello.ts').content.includes('vectorai'));

    const tree = buildFileTree(tempWsDir);
    assert.ok(tree.some((n) => n.name === 'hello.ts'));
    const hits = searchWorkspaceFiles(tempWsDir, 'vectorai');
    assert.equal(hits.length, 1);

    restoreCheckpoint(cp.id);
    assert.ok(readWorkspaceFile(tempWsDir, 'hello.ts').content.includes('world'));
  });

  it('ranks and budgets persistent project memory', () => {
    const m1 = createMemory({ workspacePath: tempWsDir, category: 'architecture', title: 'Auth JWT', content: 'Use short-lived JWT with refresh cookies', pinned: true });
    const m2 = createMemory({ workspacePath: tempWsDir, category: 'notes', title: 'Lunch', content: 'Tacos on Friday' });
    const res = retrieveRelevantMemory({ query: 'JWT auth', workspacePath: tempWsDir, budgetChars: 500 });
    assert.equal(res[0].id, m1.id);
    deleteMemory(m1.id);
    deleteMemory(m2.id);
  });

  it('executes real git status, stage, commit, and log in temp repo', async () => {
    execFileSync('git', ['init', '-b', 'main'], { cwd: tempWsDir });
    execFileSync('git', ['config', 'user.email', 'test@vectorai.dev'], { cwd: tempWsDir });
    execFileSync('git', ['config', 'user.name', 'Vectorai Test'], { cwd: tempWsDir });
    writeWorkspaceFile(tempWsDir, 'README.md', '# Temp\n');
    const st1 = await getGitStatus(tempWsDir);
    assert.equal(st1.isRepo, true);
    assert.ok(st1.files.length >= 1);
    await stageFiles(tempWsDir);
    await createGitCommit(tempWsDir, 'initial test commit');
    const log = await getGitLog(tempWsDir, 5);
    assert.equal(log[0].message, 'initial test commit');
  });

  it('serves healthy HTTP API endpoints', async () => {
    const app = createApp();
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>((r) => server.once('listening', r));
    const addr = server.address() as { port: number };
    try {
      const health = await fetch(`http://127.0.0.1:${addr.port}/api/health`).then((r) => r.json() as Promise<{ ok: boolean }>);
      assert.equal(health.ok, true);
      const agents = await fetch(`http://127.0.0.1:${addr.port}/api/agents`).then((r) => r.json() as Promise<{ agents: unknown[] }>);
      assert.equal(agents.agents.length, 6);
    } finally {
      server.close();
    }
  });
});
