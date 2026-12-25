import { getDb, getSetting, newId, nowIso } from './db.ts';
import { formatMemoryForPrompt } from './memory.ts';
import { streamChatCompletion, type ChatMessageInput } from './providers.ts';
import { sanitizeErrorMessage } from './security.ts';
import { executeTool, getAvailableToolDefinitions } from './tools.ts';

/**
 * Fixed baton caps keep handoff prompts compact regardless of relay length.
 */
export const BATON_CAPS = {
  BATON_CAP: 1200,
  GOAL_CAP: 4000,
  NOTE_CAP: 600,
  PROBLEM_CAP: 700,
  TRAIL_CAP: 140,
};

export interface BatonState {
  goal: string;
  lastNote: string;
  lastFrom: string;
  trail: string[];
  problems: string[];
  filesTouched: string[];
}

export interface AgentProfile {
  id: string;
  key: string;
  name: string;
  roleTitle: string;
  description: string;
  instructions: string;
  color: string;
  providerId: string;
  model: string;
  tools: string[];
  permissions: { allowWrite?: boolean; allowShell?: boolean };
  isDefault: boolean;
  orderIndex: number;
  enabled: boolean;
}

export interface CrewLeg {
  id: string;
  runId: string;
  legIndex: number;
  agentId: string;
  agentKey: string;
  agentName: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  inputBaton: string;
  output: string;
  note: string;
  trailLine: string;
  problems: string[];
  filesTouched: string[];
  toolSteps: Array<{ name: string; ok: boolean; output: string }>;
  tokensIn: number;
  tokensOut: number;
  error: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface CrewRun {
  id: string;
  title: string;
  goal: string;
  workspacePath: string;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
  currentLegIndex: number;
  maxRepairRounds: number;
  repairRound: number;
  legOrder: string[];
  baton: BatonState;
  finalReport: string;
  error: string;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  legs?: CrewLeg[];
}

const activeControllers = new Map<string, { abort: AbortController; paused: boolean }>();

function safeJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function truncate(text: string, cap: number): string {
  const s = (text || '').trim();
  if (s.length <= cap) return s;
  return `${s.slice(0, Math.max(0, cap - 1))}…`;
}

export function formatBatonPrompt(baton: BatonState): string {
  const lines: string[] = [];
  if (baton.lastNote) lines.push(`From ${baton.lastFrom || 'previous'}: ${truncate(baton.lastNote, BATON_CAPS.NOTE_CAP)}`);
  if (baton.problems.length > 0) {
    lines.push(`Open problems: ${truncate(baton.problems.join(' | '), BATON_CAPS.PROBLEM_CAP)}`);
  }
  if (baton.filesTouched.length > 0) {
    lines.push(`Files touched: ${baton.filesTouched.slice(-20).join(', ')}`);
  }
  if (baton.trail.length > 0) {
    lines.push('Relay trail:');
    for (const t of baton.trail.slice(-8)) {
      lines.push(`- ${truncate(t, BATON_CAPS.TRAIL_CAP)}`);
    }
  }
  return truncate(lines.join('\n'), BATON_CAPS.BATON_CAP);
}

export function parseBatonBlock(output: string): { note: string; trail: string; problems: string[]; files: string[] } {
  const match = output.match(/```baton\s*([\s\S]*?)```/i);
  if (match) {
    try {
      const parsed = JSON.parse(match[1].trim()) as {
        note?: string;
        trail?: string;
        problems?: string[];
        files?: string[];
      };
      return {
        note: truncate(String(parsed.note || ''), BATON_CAPS.NOTE_CAP),
        trail: truncate(String(parsed.trail || parsed.note || ''), BATON_CAPS.TRAIL_CAP),
        problems: Array.isArray(parsed.problems) ? parsed.problems.map(String).filter(Boolean) : [],
        files: Array.isArray(parsed.files) ? parsed.files.map(String).filter(Boolean) : [],
      };
    } catch {
      // fall through to plain summary extraction
    }
  }
  const summary = output.replace(/\s+/g, ' ').trim();
  return {
    note: truncate(summary, BATON_CAPS.NOTE_CAP),
    trail: truncate(summary, BATON_CAPS.TRAIL_CAP),
    problems: [],
    files: [],
  };
}

function mapAgent(r: Record<string, unknown>): AgentProfile {
  return {
    id: String(r.id),
    key: String(r.key),
    name: String(r.name),
    roleTitle: String(r.role_title),
    description: String(r.description),
    instructions: String(r.instructions),
    color: String(r.color || '#10b981'),
    providerId: String(r.provider_id || ''),
    model: String(r.model || ''),
    tools: safeJson<string[]>(String(r.tools_json || '[]'), []),
    permissions: safeJson<{ allowWrite?: boolean; allowShell?: boolean }>(String(r.permissions_json || '{}'), {}),
    isDefault: Boolean(r.is_default),
    orderIndex: Number(r.order_index || 0),
    enabled: Boolean(r.enabled),
  };
}

function mapLeg(r: Record<string, unknown>): CrewLeg {
  return {
    id: String(r.id),
    runId: String(r.run_id),
    legIndex: Number(r.leg_index),
    agentId: String(r.agent_id),
    agentKey: String(r.agent_key),
    agentName: String(r.agent_name),
    status: String(r.status) as CrewLeg['status'],
    inputBaton: String(r.input_baton || ''),
    output: String(r.output || ''),
    note: String(r.note || ''),
    trailLine: String(r.trail_line || ''),
    problems: safeJson<string[]>(String(r.problems_json || '[]'), []),
    filesTouched: safeJson<string[]>(String(r.files_touched_json || '[]'), []),
    toolSteps: safeJson<Array<{ name: string; ok: boolean; output: string }>>(String(r.tool_steps_json || '[]'), []),
    tokensIn: Number(r.tokens_in || 0),
    tokensOut: Number(r.tokens_out || 0),
    error: String(r.error || ''),
    startedAt: r.started_at ? String(r.started_at) : null,
    completedAt: r.completed_at ? String(r.completed_at) : null,
  };
}

function mapRun(r: Record<string, unknown>, includeLegs = false): CrewRun {
  const run: CrewRun = {
    id: String(r.id),
    title: String(r.title),
    goal: String(r.goal),
    workspacePath: String(r.workspace_path || ''),
    status: String(r.status) as CrewRun['status'],
    currentLegIndex: Number(r.current_leg_index || 0),
    maxRepairRounds: Number(r.max_repair_rounds || 2),
    repairRound: Number(r.repair_round || 0),
    legOrder: safeJson<string[]>(String(r.leg_order_json || '[]'), []),
    baton: safeJson<BatonState>(String(r.baton_json || '{}'), {
      goal: String(r.goal),
      lastNote: '',
      lastFrom: '',
      trail: [],
      problems: [],
      filesTouched: [],
    }),
    finalReport: String(r.final_report || ''),
    error: String(r.error || ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    completedAt: r.completed_at ? String(r.completed_at) : null,
  };
  if (includeLegs) {
    const legRows = getDb()
      .prepare('SELECT * FROM crew_legs WHERE run_id = ? ORDER BY leg_index ASC')
      .all(run.id) as Array<Record<string, unknown>>;
    run.legs = legRows.map(mapLeg);
  }
  return run;
}

export function listAgents(): AgentProfile[] {
  const rows = getDb().prepare('SELECT * FROM agents ORDER BY order_index ASC, name ASC').all() as Array<Record<string, unknown>>;
  return rows.map(mapAgent);
}

export function getAgent(idOrKey: string): AgentProfile | null {
  const row = getDb()
    .prepare('SELECT * FROM agents WHERE id = ? OR key = ?')
    .get(idOrKey, idOrKey) as Record<string, unknown> | undefined;
  return row ? mapAgent(row) : null;
}

export function createAgent(input: {
  name: string;
  key?: string;
  roleTitle: string;
  description: string;
  instructions: string;
  color?: string;
  providerId?: string;
  model?: string;
  tools?: string[];
  permissions?: { allowWrite?: boolean; allowShell?: boolean };
}): AgentProfile {
  const slug = (input.key || input.name).toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  const id = `custom:${slug}-${newId()}`;
  const countRow = getDb().prepare('SELECT COUNT(*) as c FROM agents').get() as { c: number };
  getDb()
    .prepare(
      `INSERT INTO agents (id, key, name, role_title, description, instructions, color, provider_id, model, tools_json, permissions_json, is_default, order_index, enabled, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1, ?)`,
    )
    .run(
      id,
      `${slug}-${Date.now().toString(36).slice(-4)}`,
      input.name.trim(),
      input.roleTitle.trim(),
      input.description.trim(),
      input.instructions.trim(),
      input.color || '#38bdf8',
      input.providerId ?? '',
      input.model ?? '',
      JSON.stringify(input.tools ?? ['list_files', 'read_file', 'search_files']),
      JSON.stringify(input.permissions ?? { allowWrite: false, allowShell: false }),
      Number(countRow.c || 6),
      nowIso(),
    );
  return getAgent(id)!;
}

export function updateAgent(id: string, patch: Partial<Omit<AgentProfile, 'id' | 'isDefault'>>): AgentProfile | null {
  const cur = getAgent(id);
  if (!cur) return null;
  getDb()
    .prepare(
      `UPDATE agents SET name = ?, role_title = ?, description = ?, instructions = ?, color = ?, provider_id = ?, model = ?, tools_json = ?, permissions_json = ?, order_index = ?, enabled = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(
      patch.name ?? cur.name,
      patch.roleTitle ?? cur.roleTitle,
      patch.description ?? cur.description,
      patch.instructions ?? cur.instructions,
      patch.color ?? cur.color,
      patch.providerId ?? cur.providerId,
      patch.model ?? cur.model,
      JSON.stringify(patch.tools ?? cur.tools),
      JSON.stringify(patch.permissions ?? cur.permissions),
      patch.orderIndex ?? cur.orderIndex,
      patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : cur.enabled ? 1 : 0,
      nowIso(),
      cur.id,
    );
  return getAgent(cur.id);
}

export function deleteAgent(id: string): boolean {
  const cur = getAgent(id);
  if (!cur) return false;
  if (cur.isDefault) throw new Error('Default crew agents cannot be deleted (disable them instead).');
  const res = getDb().prepare('DELETE FROM agents WHERE id = ?').run(cur.id);
  return Number(res.changes) > 0;
}

export function listCrewRuns(): CrewRun[] {
  const rows = getDb().prepare('SELECT * FROM crew_runs ORDER BY created_at DESC LIMIT 40').all() as Array<Record<string, unknown>>;
  return rows.map((r) => mapRun(r, true));
}

export function getCrewRun(id: string): CrewRun | null {
  const row = getDb().prepare('SELECT * FROM crew_runs WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? mapRun(row, true) : null;
}

export function createCrewRun(input: {
  goal: string;
  title?: string;
  workspacePath?: string;
  agentKeys?: string[];
  maxRepairRounds?: number;
}): CrewRun {
  const id = newId('run');
  const ts = nowIso();
  const goal = truncate(input.goal, BATON_CAPS.GOAL_CAP);
  const title = truncate(input.title || goal.replace(/\s+/g, ' '), 80);
  const ws = input.workspacePath ?? getSetting('activeWorkspace', process.cwd());
  const defaultKeys = ['scout', 'maker', 'critic', 'tester', 'writer', 'keeper'];
  const legOrder = (input.agentKeys && input.agentKeys.length > 0 ? input.agentKeys : defaultKeys).filter((k) => Boolean(getAgent(k)));

  const baton: BatonState = {
    goal,
    lastNote: '',
    lastFrom: '',
    trail: [],
    problems: [],
    filesTouched: [],
  };

  getDb()
    .prepare(
      `INSERT INTO crew_runs (id, title, goal, workspace_path, status, current_leg_index, max_repair_rounds, repair_round, leg_order_json, baton_json, final_report, error, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'pending', 0, ?, 0, ?, ?, '', '', ?, ?)`,
    )
    .run(id, title, goal, ws, input.maxRepairRounds ?? 2, JSON.stringify(legOrder), JSON.stringify(baton), ts, ts);

  return getCrewRun(id)!;
}

export function pauseCrewRun(runId: string): boolean {
  const entry = activeControllers.get(runId);
  if (entry) entry.paused = true;
  getDb().prepare('UPDATE crew_runs SET status = ?, updated_at = ? WHERE id = ?').run('paused', nowIso(), runId);
  return true;
}

export function cancelCrewRun(runId: string): boolean {
  const entry = activeControllers.get(runId);
  if (entry) {
    entry.abort.abort();
    activeControllers.delete(runId);
  }
  getDb().prepare('UPDATE crew_runs SET status = ?, updated_at = ? WHERE id = ?').run('cancelled', nowIso(), runId);
  return true;
}

export async function startCrewRun(runId: string, onEvent?: (evt: Record<string, unknown>) => void): Promise<CrewRun> {
  const initialRun = getCrewRun(runId);
  if (!initialRun) throw new Error('Crew run not found');

  const db = getDb();
  const state = { abort: new AbortController(), paused: false };
  activeControllers.set(runId, state);

  db.prepare('UPDATE crew_runs SET status = ?, error = \'\', updated_at = ? WHERE id = ?').run('running', nowIso(), runId);
  onEvent?.({ type: 'run_status', runId, status: 'running' });

  let baton: BatonState = { ...initialRun.baton };
  let repairRound = initialRun.repairRound;
  let legIdx = initialRun.currentLegIndex;
  const order = [...initialRun.legOrder];
  let finalReport = initialRun.finalReport;

  try {
    let cursor = legIdx;
    while (cursor < order.length) {
      if (state.abort.signal.aborted) {
        db.prepare('UPDATE crew_runs SET status = ?, updated_at = ? WHERE id = ?').run('cancelled', nowIso(), runId);
        onEvent?.({ type: 'run_status', runId, status: 'cancelled' });
        return getCrewRun(runId)!;
      }
      if (state.paused) {
        db.prepare('UPDATE crew_runs SET status = ?, current_leg_index = ?, baton_json = ?, updated_at = ? WHERE id = ?')
          .run('paused', cursor, JSON.stringify(baton), nowIso(), runId);
        onEvent?.({ type: 'run_status', runId, status: 'paused' });
        return getCrewRun(runId)!;
      }

      const agent = getAgent(order[cursor]);
      if (!agent || !agent.enabled) {
        cursor++;
        continue;
      }

      const legId = newId('leg');
      const inputBaton = formatBatonPrompt(baton);
      const startedAt = nowIso();
      db.prepare(
        `INSERT INTO crew_legs (id, run_id, leg_index, agent_id, agent_key, agent_name, status, prompt_sent, input_baton, output, note, trail_line, problems_json, files_touched_json, tool_steps_json, tokens_in, tokens_out, error, started_at)
         VALUES (?, ?, ?, ?, ?, ?, 'running', '', ?, '', '', '', '[]', '[]', '[]', 0, 0, '', ?)`,
      ).run(legId, runId, cursor, agent.id, agent.key, agent.name, inputBaton, startedAt);

      onEvent?.({ type: 'leg_start', runId, legId, agentKey: agent.key, agentName: agent.name, legIndex: cursor });

      const memBlock = formatMemoryForPrompt(baton.goal, initialRun.workspacePath, 1800);
      const promptParts = [
        `## Crew Goal\n${baton.goal}`,
        inputBaton ? `## Baton from Previous Teammates\n${inputBaton}` : '## Baton\nYou are starting this relay.',
        memBlock || '',
        `Complete your role as **${agent.name} (${agent.roleTitle})** using the tools available to you.`,
      ].filter(Boolean);

      const messages: ChatMessageInput[] = [
        { role: 'system', content: agent.instructions },
        { role: 'user', content: promptParts.join('\n\n') },
      ];
      const tools = getAvailableToolDefinitions(agent.tools, true);
      const toolSteps: Array<{ name: string; ok: boolean; output: string }> = [];
      let legOutput = '';
      let legTokensIn = 0;
      let legTokensOut = 0;
      const touched = new Set<string>();

      try {
        for (let step = 0; step < 8; step++) {
          if (state.abort.signal.aborted) break;
          const res = await streamChatCompletion({
            providerId: agent.providerId || undefined,
            model: agent.model || undefined,
            messages,
            tools,
            signal: state.abort.signal,
            source: `crew:${agent.key}`,
            onToken: (delta) => onEvent?.({ type: 'leg_delta', runId, legId, delta }),
          });
          legTokensIn += res.tokensIn;
          legTokensOut += res.tokensOut;
          if (res.content) legOutput += (legOutput ? '\n\n' : '') + res.content;
          if (!res.toolCalls.length) break;

          messages.push({
            role: 'assistant',
            content: res.content,
            tool_calls: res.toolCalls.map((tc) => ({
              id: tc.id,
              type: 'function',
              function: { name: tc.name, arguments: tc.arguments },
            })),
          });
          for (const tc of res.toolCalls) {
            const exec = await executeTool(tc.name, tc.arguments, {
              workspacePath: initialRun.workspacePath || process.cwd(),
              source: `crew:${agent.key}`,
              allowedTools: agent.tools,
              allowWrite: agent.permissions.allowWrite,
              allowShell: agent.permissions.allowShell,
            });
            if (exec.touchedFile) touched.add(exec.touchedFile);
            toolSteps.push({ name: tc.name, ok: exec.ok, output: exec.output.slice(0, 1000) });
            messages.push({ role: 'tool', tool_call_id: tc.id, content: exec.output });
          }
        }

        const parsed = parseBatonBlock(legOutput);
        const allFiles = Array.from(new Set([...touched, ...parsed.files]));
        for (const f of allFiles) {
          if (!baton.filesTouched.includes(f)) baton.filesTouched.push(f);
        }
        baton.lastFrom = agent.name;
        baton.lastNote = parsed.note;
        baton.trail.push(`${agent.name}: ${parsed.trail}`);
        baton.problems = parsed.problems;

        if (agent.key === 'keeper') {
          finalReport = legOutput;
        }

        db.prepare(
          `UPDATE crew_legs SET status = 'completed', output = ?, note = ?, trail_line = ?, problems_json = ?, files_touched_json = ?, tool_steps_json = ?, tokens_in = ?, tokens_out = ?, completed_at = ? WHERE id = ?`,
        ).run(
          legOutput,
          parsed.note,
          parsed.trail,
          JSON.stringify(parsed.problems),
          JSON.stringify(allFiles),
          JSON.stringify(toolSteps),
          legTokensIn,
          legTokensOut,
          nowIso(),
          legId,
        );

        onEvent?.({ type: 'leg_done', runId, legId, agentKey: agent.key, problems: parsed.problems, files: allFiles });

        // Repair loop: if Critic or Tester raises problems, bounce back to Maker up to maxRepairRounds
        if ((agent.key === 'critic' || agent.key === 'tester') && parsed.problems.length > 0 && repairRound < initialRun.maxRepairRounds) {
          const makerIdx = order.indexOf('maker');
          if (makerIdx !== -1 && makerIdx < cursor) {
            repairRound++;
            cursor = makerIdx;
            db.prepare('UPDATE crew_runs SET current_leg_index = ?, repair_round = ?, baton_json = ?, updated_at = ? WHERE id = ?')
              .run(cursor, repairRound, JSON.stringify(baton), nowIso(), runId);
            continue;
          }
        }

        cursor++;
        db.prepare('UPDATE crew_runs SET current_leg_index = ?, repair_round = ?, baton_json = ?, final_report = ?, updated_at = ? WHERE id = ?')
          .run(cursor, repairRound, JSON.stringify(baton), finalReport, nowIso(), runId);
      } catch (legErr) {
        const msg = sanitizeErrorMessage(legErr);
        db.prepare('UPDATE crew_legs SET status = ?, error = ?, completed_at = ? WHERE id = ?').run(
          state.abort.signal.aborted ? 'cancelled' : 'failed',
          msg,
          nowIso(),
          legId,
        );
        throw legErr;
      }
    }

    db.prepare('UPDATE crew_runs SET status = ?, final_report = ?, baton_json = ?, completed_at = ?, updated_at = ? WHERE id = ?')
      .run('completed', finalReport || baton.lastNote, JSON.stringify(baton), nowIso(), nowIso(), runId);
    onEvent?.({ type: 'run_status', runId, status: 'completed' });
  } catch (err) {
    const msg = sanitizeErrorMessage(err);
    const status = state.abort.signal.aborted ? 'cancelled' : 'failed';
    db.prepare('UPDATE crew_runs SET status = ?, error = ?, updated_at = ? WHERE id = ?').run(status, msg, nowIso(), runId);
    onEvent?.({ type: 'run_status', runId, status, error: msg });
  } finally {
    activeControllers.delete(runId);
  }

  return getCrewRun(runId)!;
}
