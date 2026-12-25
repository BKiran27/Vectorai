# Security Policy & Threat Model

## Credential Handling

- Never commit API keys, OAuth secrets, `.env` files, `keys.json`, `auth.json`, or `.google-oauth-client-secret`.
- Configure provider keys through Vectorai's Settings / CLI `login`, or export environment variables listed in `.env.example`.
- All secret files are ignored in `.gitignore`.

## Filesystem & Execution Safety

- **Read-only Crew isolation**: Agents such as **Scout**, **Critic**, and **Keeper** retain upstream read-only tool permissions and cannot perform arbitrary writes or shell execution.
- **Permission prompts & checkpoints**: File modifications and shell commands honor the active workspace permission mode and create turn checkpoints so changes can be reviewed and undone before committing.
- **Windows path/permission guard**: `src/core/config/settings_store.zig` guards POSIX `0o700` mode checks on Windows (`builtin.os.tag != .windows`) while relying on Windows NTFS user-profile ACLs.

## Reporting Issues

Please open an issue at `https://github.com/BKiran27/Vectorai/issues` without including any private credentials or tokens.
