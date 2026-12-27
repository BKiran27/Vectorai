//! Vectorai Studio workspace modes (`Build` vs `Code`), project stack detection,
//! and workflow classification that keeps both modes on the same project context.

use std::path::Path;

use serde_json::Value;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WorkspaceMode {
    Build,
    Code,
}

impl WorkspaceMode {
    pub fn key(self) -> &'static str {
        match self {
            WorkspaceMode::Build => "build",
            WorkspaceMode::Code => "code",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            WorkspaceMode::Build => "Build",
            WorkspaceMode::Code => "Code",
        }
    }

    pub fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "build" | "app" | "studio" => Some(WorkspaceMode::Build),
            "code" | "dev" | "eng" | "engineer" => Some(WorkspaceMode::Code),
            _ => None,
        }
    }

    pub fn description(self) -> &'static str {
        match self {
            WorkspaceMode::Build => "Prompt-to-app planning, UI generation, live preview and checks",
            WorkspaceMode::Code => "Multi-file edits, terminal, tests, git review and debugging",
        }
    }
}

pub fn current() -> WorkspaceMode {
    crate::db::pref("workspace_mode")
        .and_then(|v| v.as_str().and_then(WorkspaceMode::parse))
        .unwrap_or(WorkspaceMode::Code)
}

pub fn set(mode: WorkspaceMode) {
    let _ = crate::db::set_pref("workspace_mode", serde_json::json!(mode.key()));
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WorkflowKind {
    NewApp,
    Feature,
    BugFix,
    Refactor,
    UiChange,
    Database,
    Dependencies,
    Deploy,
    Explain,
}

impl WorkflowKind {
    pub fn label(self) -> &'static str {
        match self {
            WorkflowKind::NewApp => "New application",
            WorkflowKind::Feature => "Add feature",
            WorkflowKind::BugFix => "Bug fix",
            WorkflowKind::Refactor => "Refactor",
            WorkflowKind::UiChange => "UI / UX change",
            WorkflowKind::Database => "Database / backend",
            WorkflowKind::Dependencies => "Dependencies",
            WorkflowKind::Deploy => "Deployment",
            WorkflowKind::Explain => "Repository explanation",
        }
    }

    pub fn steps(self, mode: WorkspaceMode) -> &'static [&'static str] {
        match (self, mode) {
            (WorkflowKind::NewApp, _) => &[
                "Understand requirements & clarify only critical gaps",
                "Plan architecture, data model, routes & UI layout",
                "Scaffold project & install dependencies (with permission)",
                "Implement frontend, backend, storage & error handling",
                "Run build/tests and launch live preview",
                "Review diffs & check secrets before deployment",
            ],
            (WorkflowKind::BugFix, _) => &[
                "Reproduce failure & trace exact source lines",
                "Identify root cause before editing",
                "Apply minimal targeted fix with checkpoint",
                "Run narrow regression test & inspect diff",
            ],
            (WorkflowKind::UiChange, _) => &[
                "Inspect existing design tokens, layout & target component",
                "Implement responsive UI update matching project style",
                "Preview desktop & mobile viewports + console errors",
                "Verify accessibility/contrast & review diff",
            ],
            (WorkflowKind::Database, _) => &[
                "Inspect existing schema, migrations & .env key names",
                "Design safe forward-only schema/query changes",
                "Validate queries in dry-run/read-only mode first",
                "Update backend callers & verify round-trip tests",
            ],
            (WorkflowKind::Deploy, _) => &[
                "Run deploy_center readiness & secret_scan checks",
                "Confirm env vars (names only) & build script",
                "Verify production build succeeds locally",
                "Present exact deploy command for user confirmation",
            ],
            (WorkflowKind::Refactor, _) => &[
                "Map callers (who_uses) & covering tests (find_tests)",
                "Apply incremental behavior-preserving changes",
                "Re-run test suite & verify clean git diff",
            ],
            (WorkflowKind::Dependencies, _) => &[
                "Check current manifest & lockfile",
                "Verify package compatibility & latest versions",
                "Update lockfile & run build/tests",
            ],
            (WorkflowKind::Explain, _) => &[
                "Index repository layout (repo_index)",
                "Trace entry points, state flow & key modules",
                "Summarize architecture with exact file citations",
            ],
            (WorkflowKind::Feature, WorkspaceMode::Build) => &[
                "Plan feature scope, UI & data changes",
                "Implement files & connect frontend/backend",
                "Verify live preview & tests",
                "Summarize changed files & next steps",
            ],
            (WorkflowKind::Feature, WorkspaceMode::Code) => &[
                "Inspect impacted modules & callers",
                "Implement minimal clean change",
                "Add/update tests & verify build",
                "Review unified diff before commit",
            ],
        }
    }
}

pub fn classify_workflow(prompt: &str) -> WorkflowKind {
    let p = prompt.to_ascii_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| p.contains(w));
    if has(&["deploy", "publish", "hosting", "cloudflare pages", "vercel", "netlify", "dockerize", "ship to prod"]) {
        WorkflowKind::Deploy
    } else if has(&["build a ", "build an ", "create a ", "create an ", "make a ", "make an ", "new app", "scaffold", "from scratch", "clone of", "saas"]) && !has(&["button", "modal", "test for", "migration"]) {
        WorkflowKind::NewApp
    } else if has(&["fix ", "bug", "crash", "error", "panic", "broken", "404", "500", "doesn't work", "failing", "regression"]) {
        WorkflowKind::BugFix
    } else if has(&["schema", "database", "sqlite", "postgres", "mysql", "redis", "migration", "sql ", "table ", "prisma", "drizzle"]) {
        WorkflowKind::Database
    } else if has(&["refactor", "cleanup", "clean up", "rename", "extract ", "simplify", "dedup", "split "]) {
        WorkflowKind::Refactor
    } else if has(&["upgrade ", "update dep", "dependency", "dependencies", "bump ", "npm install", "cargo add"]) {
        WorkflowKind::Dependencies
    } else if has(&["ui", "ux", "layout", "css", "style", "theme", "color", "button", "header", "navbar", "responsive", "redesign", "animation", "spacing"]) {
        WorkflowKind::UiChange
    } else if has(&["explain", "how does", "understand", "walk me through", "architecture", "where is", "map the repo", "overview"]) {
        WorkflowKind::Explain
    } else {
        WorkflowKind::Feature
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct StackProfile {
    pub frontend: Vec<String>,
    pub backend: Vec<String>,
    pub databases: Vec<String>,
    pub tooling: Vec<String>,
    pub package_manager: Option<String>,
}

impl StackProfile {
    pub fn is_empty(&self) -> bool {
        self.frontend.is_empty() && self.backend.is_empty() && self.databases.is_empty() && self.tooling.is_empty()
    }
}

fn push_unique(list: &mut Vec<String>, item: &str) {
    if !list.iter().any(|x| x == item) {
        list.push(item.to_string());
    }
}

fn read_text_opt(path: &Path) -> Option<String> {
    let meta = std::fs::metadata(path).ok()?;
    if meta.len() > 2 * 1024 * 1024 {
        return None;
    }
    std::fs::read_to_string(path).ok()
}

pub fn detect_stack(root: &Path) -> StackProfile {
    let mut s = StackProfile::default();
    if !root.is_dir() {
        return s;
    }
    if root.join("bun.lock").is_file() || root.join("bun.lockb").is_file() {
        s.package_manager = Some("bun".into());
    } else if root.join("pnpm-lock.yaml").is_file() {
        s.package_manager = Some("pnpm".into());
    } else if root.join("yarn.lock").is_file() {
        s.package_manager = Some("yarn".into());
    } else if root.join("package-lock.json").is_file() {
        s.package_manager = Some("npm".into());
    }

    if let Some(raw) = read_text_opt(&root.join("package.json"))
        && let Ok(pkg) = serde_json::from_str::<Value>(&raw)
    {
        let mut deps = Vec::new();
        for section in ["dependencies", "devDependencies", "peerDependencies"] {
            if let Some(obj) = pkg[section].as_object() {
                deps.extend(obj.keys().map(|k| k.to_ascii_lowercase()));
            }
        }
        let has_dep = |needle: &str| deps.iter().any(|d| d == needle || d.starts_with(&format!("{needle}/")));
        if has_dep("next") { push_unique(&mut s.frontend, "Next.js"); }
        if has_dep("react") { push_unique(&mut s.frontend, "React"); }
        if has_dep("vue") { push_unique(&mut s.frontend, "Vue"); }
        if has_dep("svelte") { push_unique(&mut s.frontend, "Svelte"); }
        if has_dep("@angular/core") { push_unique(&mut s.frontend, "Angular"); }
        if has_dep("vite") { push_unique(&mut s.tooling, "Vite"); }
        if has_dep("tailwindcss") { push_unique(&mut s.tooling, "Tailwind CSS"); }
        if has_dep("typescript") { push_unique(&mut s.tooling, "TypeScript"); }
        if has_dep("express") { push_unique(&mut s.backend, "Express"); }
        if has_dep("fastify") { push_unique(&mut s.backend, "Fastify"); }
        if has_dep("hono") { push_unique(&mut s.backend, "Hono"); }
        if has_dep("pg") || has_dep("postgres") { push_unique(&mut s.databases, "PostgreSQL"); }
        if has_dep("mysql") || has_dep("mysql2") { push_unique(&mut s.databases, "MySQL"); }
        if has_dep("sqlite3") || has_dep("better-sqlite3") || has_dep("libsql") { push_unique(&mut s.databases, "SQLite"); }
        if has_dep("redis") || has_dep("ioredis") { push_unique(&mut s.databases, "Redis"); }
        if has_dep("prisma") { push_unique(&mut s.databases, "Prisma"); }
        if has_dep("drizzle-orm") { push_unique(&mut s.databases, "Drizzle"); }
        if s.backend.is_empty() && pkg["main"].is_string() { push_unique(&mut s.backend, "Node.js"); }
        if s.package_manager.is_none() { s.package_manager = Some("npm".into()); }
    }

    if root.join("Cargo.toml").is_file() || root.join("app/Cargo.toml").is_file() {
        push_unique(&mut s.backend, "Rust");
        if let Some(cargo) = read_text_opt(&root.join("Cargo.toml")).or_else(|| read_text_opt(&root.join("app/Cargo.toml"))) {
            let cl = cargo.to_ascii_lowercase();
            if cl.contains("gpui") { push_unique(&mut s.frontend, "GPUI"); }
            if cl.contains("axum") || cl.contains("actix-web") || cl.contains("rocket") { push_unique(&mut s.backend, "Rust HTTP"); }
            if cl.contains("rusqlite") || cl.contains("sqlx") && cl.contains("sqlite") { push_unique(&mut s.databases, "SQLite"); }
            if cl.contains("postgres") || cl.contains("sqlx") && cl.contains("postgres") { push_unique(&mut s.databases, "PostgreSQL"); }
        }
    }
    if root.join("build.zig").is_file() {
        push_unique(&mut s.backend, "Zig");
    }
    if root.join("go.mod").is_file() {
        push_unique(&mut s.backend, "Go");
    }
    for py_manifest in ["pyproject.toml", "requirements.txt"] {
        if let Some(py) = read_text_opt(&root.join(py_manifest)) {
            push_unique(&mut s.backend, "Python");
            let pl = py.to_ascii_lowercase();
            if pl.contains("fastapi") { push_unique(&mut s.backend, "FastAPI"); }
            if pl.contains("django") { push_unique(&mut s.backend, "Django"); }
            if pl.contains("flask") { push_unique(&mut s.backend, "Flask"); }
            if pl.contains("psycopg") || pl.contains("asyncpg") { push_unique(&mut s.databases, "PostgreSQL"); }
            if pl.contains("redis") { push_unique(&mut s.databases, "Redis"); }
        }
    }
    if root.join("index.html").is_file() || root.join("site/index.html").is_file() {
        push_unique(&mut s.frontend, "HTML/CSS/JS");
    }
    if root.join("tsconfig.json").is_file() {
        push_unique(&mut s.tooling, "TypeScript");
    }
    if root.join("docker-compose.yml").is_file() || root.join("compose.yml").is_file() || root.join("Dockerfile").is_file() {
        push_unique(&mut s.tooling, "Docker");
    }
    s
}

pub fn workspace_plan(prompt: &str, mode: WorkspaceMode, root: &Path) -> String {
    let wf = classify_workflow(prompt);
    let stack = detect_stack(root);
    let mut lines = vec![
        format!("Mode: {} | Workflow: {}", mode.label(), wf.label()),
    ];
    if !stack.is_empty() {
        if !stack.frontend.is_empty() { lines.push(format!("Frontend: {}", stack.frontend.join(", "))); }
        if !stack.backend.is_empty() { lines.push(format!("Backend: {}", stack.backend.join(", "))); }
        if !stack.databases.is_empty() { lines.push(format!("Data: {}", stack.databases.join(", "))); }
        if !stack.tooling.is_empty() { lines.push(format!("Tooling: {}", stack.tooling.join(", "))); }
        if let Some(pm) = &stack.package_manager { lines.push(format!("Package manager: {pm}")); }
    } else {
        lines.push("Detected stack: empty or unrecognized folder (recommend choosing stack before scaffolding)".into());
    }
    let task_kind = crate::route::classify_task(prompt);
    lines.push(format!("Suggested model tier: {}", task_kind.label()));
    lines.push("Execution plan:".into());
    for (i, step) in wf.steps(mode).iter().enumerate() {
        lines.push(format!("  {}. {step}", i + 1));
    }
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_modes_and_classifies_workflows() {
        assert_eq!(WorkspaceMode::parse("build"), Some(WorkspaceMode::Build));
        assert_eq!(WorkspaceMode::parse("code"), Some(WorkspaceMode::Code));
        assert_eq!(WorkspaceMode::parse("unknown"), None);
        assert_eq!(classify_workflow("Build a project management SaaS app"), WorkflowKind::NewApp);
        assert_eq!(classify_workflow("Fix the login crash on expired token"), WorkflowKind::BugFix);
        assert_eq!(classify_workflow("Update SQLite schema migration for users table"), WorkflowKind::Database);
        assert_eq!(classify_workflow("Deploy to Cloudflare Pages"), WorkflowKind::Deploy);
        assert_eq!(classify_workflow("Redesign the responsive navbar layout CSS"), WorkflowKind::UiChange);
        assert_eq!(classify_workflow("Explain how the repo architecture works"), WorkflowKind::Explain);
    }

    #[test]
    fn detects_mixed_fullstack_stack_and_builds_plan() {
        let dir = std::env::temp_dir().join(format!("vectorai-studio-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(
            dir.join("package.json"),
            r#"{"dependencies":{"next":"15","react":"19","pg":"8"},"devDependencies":{"typescript":"5","tailwindcss":"4"}}"#,
        ).unwrap();
        std::fs::write(dir.join("pnpm-lock.yaml"), "").unwrap();
        std::fs::write(dir.join("requirements.txt"), "fastapi==0.115.0\nredis==5.0\n").unwrap();

        let stack = detect_stack(&dir);
        assert!(stack.frontend.contains(&"Next.js".to_string()));
        assert!(stack.frontend.contains(&"React".to_string()));
        assert!(stack.backend.contains(&"FastAPI".to_string()));
        assert!(stack.databases.contains(&"PostgreSQL".to_string()));
        assert!(stack.databases.contains(&"Redis".to_string()));
        assert_eq!(stack.package_manager.as_deref(), Some("pnpm"));

        let plan = workspace_plan("Build a dashboard with auth", WorkspaceMode::Build, &dir);
        assert!(plan.contains("Mode: Build | Workflow: New application"));
        assert!(plan.contains("Next.js"));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
