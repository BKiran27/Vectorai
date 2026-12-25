import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

async function runGit(cwd: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  const { stdout, stderr } = await execFileAsync('git', args, {
    cwd,
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true,
  });
  return { stdout: stdout ?? '', stderr: stderr ?? '' };
}

export interface GitStatusFile {
  path: string;
  indexStatus: string;
  worktreeStatus: string;
  staged: boolean;
}

export interface GitStatusResult {
  isRepo: boolean;
  branch: string;
  ahead: number;
  behind: number;
  files: GitStatusFile[];
  conflicts: string[];
}

export async function getGitStatus(cwd: string): Promise<GitStatusResult> {
  try {
    await runGit(cwd, ['rev-parse', '--is-inside-work-tree']);
  } catch {
    return { isRepo: false, branch: '', ahead: 0, behind: 0, files: [], conflicts: [] };
  }

  const { stdout } = await runGit(cwd, ['status', '--porcelain=v2', '--branch']);
  let branch = '';
  let ahead = 0;
  let behind = 0;
  const files: GitStatusFile[] = [];
  const conflicts: string[] = [];

  for (const line of stdout.split(/\r?\n/)) {
    if (line.startsWith('# branch.head ')) {
      branch = line.slice(14).trim();
    } else if (line.startsWith('# branch.ab ')) {
      const m = line.match(/\+(\d+)\s+-(\d+)/);
      if (m) {
        ahead = Number(m[1]);
        behind = Number(m[2]);
      }
    } else if (line.startsWith('1 ') || line.startsWith('2 ')) {
      const parts = line.split(' ');
      const xy = parts[1] || '..';
      const filePath = line.startsWith('2 ') ? parts.slice(9).join(' ').split('\t')[0] : parts.slice(8).join(' ');
      files.push({
        path: filePath,
        indexStatus: xy[0],
        worktreeStatus: xy[1],
        staged: xy[0] !== '.' && xy[0] !== '?',
      });
    } else if (line.startsWith('u ')) {
      const parts = line.split(' ');
      const filePath = parts.slice(10).join(' ');
      conflicts.push(filePath);
      files.push({ path: filePath, indexStatus: 'U', worktreeStatus: 'U', staged: false });
    } else if (line.startsWith('? ')) {
      const filePath = line.slice(2).trim();
      files.push({ path: filePath, indexStatus: '?', worktreeStatus: '?', staged: false });
    }
  }

  return { isRepo: true, branch: branch || 'HEAD', ahead, behind, files, conflicts };
}

export async function listGitBranches(cwd: string): Promise<Array<{ name: string; current: boolean }>> {
  const { stdout } = await runGit(cwd, ['branch', '--format=%(refname:short)|%(HEAD)']);
  return stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [name, head] = line.split('|');
      return { name: name.trim(), current: head?.trim() === '*' };
    });
}

export async function checkoutBranch(cwd: string, branch: string, create = false): Promise<{ branch: string }> {
  const args = create ? ['checkout', '-b', branch] : ['checkout', branch];
  await runGit(cwd, args);
  return { branch };
}

export async function stageFiles(cwd: string, files?: string[]): Promise<void> {
  if (!files || files.length === 0) {
    await runGit(cwd, ['add', '-A']);
  } else {
    await runGit(cwd, ['add', '--', ...files]);
  }
}

export async function unstageFiles(cwd: string, files?: string[]): Promise<void> {
  if (!files || files.length === 0) {
    await runGit(cwd, ['reset', 'HEAD']);
  } else {
    await runGit(cwd, ['reset', 'HEAD', '--', ...files]);
  }
}

export async function getGitDiff(cwd: string, options: { staged?: boolean; filePath?: string } = {}): Promise<string> {
  const args = ['diff'];
  if (options.staged) args.push('--cached');
  if (options.filePath) args.push('--', options.filePath);
  const { stdout } = await runGit(cwd, args);
  return stdout;
}

export async function createGitCommit(cwd: string, message: string): Promise<{ output: string }> {
  if (!message.trim()) throw new Error('Commit message is required');
  const { stdout, stderr } = await runGit(cwd, ['commit', '-m', message.trim()]);
  return { output: (stdout + stderr).trim() };
}

export async function getGitLog(cwd: string, limit = 25): Promise<Array<{ hash: string; author: string; date: string; message: string }>> {
  try {
    const { stdout } = await runGit(cwd, ['log', `-n`, String(limit), '--format=%h%x1f%an%x1f%ar%x1f%s']);
    return stdout
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const [hash, author, date, message] = line.split('\x1f');
        return { hash, author, date, message };
      });
  } catch {
    return [];
  }
}

export async function gitFetch(cwd: string): Promise<{ output: string }> {
  const { stdout, stderr } = await runGit(cwd, ['fetch', '--all']);
  return { output: (stdout + stderr).trim() || 'Fetched successfully' };
}

export async function gitPull(cwd: string): Promise<{ output: string }> {
  const { stdout, stderr } = await runGit(cwd, ['pull', '--ff-only']);
  return { output: (stdout + stderr).trim() || 'Already up to date' };
}

export async function gitPush(cwd: string): Promise<{ output: string }> {
  // Never force-push
  const { stdout, stderr } = await runGit(cwd, ['push']);
  return { output: (stdout + stderr).trim() || 'Pushed successfully' };
}

export async function gitMerge(cwd: string, branch: string): Promise<{ ok: boolean; output: string; conflicts: string[] }> {
  try {
    const { stdout, stderr } = await runGit(cwd, ['merge', '--no-edit', branch]);
    return { ok: true, output: (stdout + stderr).trim(), conflicts: [] };
  } catch (err) {
    const status = await getGitStatus(cwd);
    return {
      ok: false,
      output: err instanceof Error ? err.message : String(err),
      conflicts: status.conflicts,
    };
  }
}
