//! Compact repository architecture indexer (`repo_index`).
//! Gives AI agents a deterministic, budgeted map of files, languages, stack,
//! entry points, scripts, and test commands without overflowing context windows.

use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;

const SKIP_DIRS: &[&str] = &[
    ".git",
    "node_modules",
    "target",
    ".zig-cache",
    "zig-out",
    "dist",
    "build",
    ".next",
    ".nuxt",
    ".svelte-kit",
    "__pycache__",
    ".venv",
    "venv",
    "vendor",
    "Pods",
];

fn should_skip_dir(name: &str) -> bool {
    SKIP_DIRS.contains(&name) || name.starts_with(".cache")
}

fn lang_for_ext(ext: &str) -> Option<&'static str> {
    Some(match ext {
        "rs" => "Rust",
        "zig" => "Zig",
        "ts" | "mts" | "cts" => "TypeScript",
        "tsx" => "TSX",
        "js" | "mjs" | "cjs" => "JavaScript",
        "jsx" => "JSX",
        "py" => "Python",
        "go" => "Go",
        "swift" => "Swift",
        "kt" => "Kotlin",
        "java" => "Java",
        "cs" => "C#",
        "c" | "h" => "C",
        "cpp" | "cc" | "hpp" => "C++",
        "sql" => "SQL",
        "html" | "htm" => "HTML",
        "css" | "scss" => "CSS",
        "vue" => "Vue",
        "svelte" => "Svelte",
        "sh" | "ps1" => "Shell",
        "md" => "Markdown",
        _ => return None,
    })
}

fn is_entry_point(rel: &str) -> bool {
    matches!(
        rel,
        "src/main.rs"
            | "app/src/main.rs"
            | "src/lib.rs"
            | "src/main.zig"
            | "src/app_entry.zig"
            | "src/index.ts"
            | "src/index.js"
            | "src/main.ts"
            | "src/main.tsx"
            | "src/App.tsx"
            | "app/page.tsx"
            | "src/app/page.tsx"
            | "app/layout.tsx"
            | "src/app/layout.tsx"
            | "main.py"
            | "app/main.py"
            | "manage.py"
            | "main.go"
            | "cmd/server/main.go"
            | "index.html"
            | "site/index.html"
            | "build.zig"
            | "Cargo.toml"
            | "app/Cargo.toml"
            | "package.json"
            | "pyproject.toml"
    )
}

fn walk(root: &Path, dir: &Path, depth: usize, files: &mut usize, langs: &mut BTreeMap<&'static str, usize>, dirs: &mut BTreeMap<String, usize>, entries: &mut BTreeSet<String>) {
    if depth > 6 || *files >= 6000 {
        return;
    }
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for entry in rd.flatten() {
        if *files >= 6000 {
            break;
        }
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let Ok(ft) = entry.file_type() else { continue };
        if ft.is_symlink() {
            continue;
        }
        if ft.is_dir() {
            if !should_skip_dir(&name) {
                walk(root, &path, depth + 1, files, langs, dirs, entries);
            }
            continue;
        }
        if !ft.is_file() {
            continue;
        }
        *files += 1;
        let rel = path.strip_prefix(root).unwrap_or(&path).to_string_lossy().replace('\\', "/");
        if is_entry_point(&rel) {
            entries.insert(rel.clone());
        }
        if let Some(ext) = path.extension().and_then(|e| e.to_str()).map(|s| s.to_ascii_lowercase())
            && let Some(lang) = lang_for_ext(&ext)
        {
            *langs.entry(lang).or_default() += 1;
        }
        let top = rel.split('/').next().unwrap_or(&rel).to_string();
        if rel.contains('/') {
            *dirs.entry(top).or_default() += 1;
        } else {
            *dirs.entry("(root)".into()).or_default() += 1;
        }
    }
}

pub fn repo_index(root: &Path, max_chars: usize) -> Result<String, String> {
    if !root.is_dir() {
        return Err(format!("{} is not a directory.", root.display()));
    }
    let cap = max_chars.clamp(500, 16_000);
    let mut files = 0usize;
    let mut langs = BTreeMap::new();
    let mut dirs = BTreeMap::new();
    let mut entries = BTreeSet::new();
    walk(root, root, 0, &mut files, &mut langs, &mut dirs, &mut entries);

    let stack = crate::studio_mode::detect_stack(root);
    let mut out = Vec::new();
    out.push(format!("Repository: {} ({files} files indexed)", root.display()));

    if !stack.is_empty() {
        let mut parts = Vec::new();
        if !stack.frontend.is_empty() { parts.push(format!("FE: {}", stack.frontend.join("/"))); }
        if !stack.backend.is_empty() { parts.push(format!("BE: {}", stack.backend.join("/"))); }
        if !stack.databases.is_empty() { parts.push(format!("DB: {}", stack.databases.join("/"))); }
        if !stack.tooling.is_empty() { parts.push(format!("Tools: {}", stack.tooling.join("/"))); }
        if let Some(pm) = &stack.package_manager { parts.push(format!("PM: {pm}")); }
        out.push(format!("Stack: {}", parts.join(" | ")));
    }

    let mut lang_rows: Vec<_> = langs.into_iter().collect();
    lang_rows.sort_by_key(|(_, n)| std::cmp::Reverse(*n));
    if !lang_rows.is_empty() {
        let summary: Vec<String> = lang_rows.into_iter().take(10).map(|(l, n)| format!("{l} ({n})")).collect();
        out.push(format!("Languages: {}", summary.join(", ")));
    }

    let mut dir_rows: Vec<_> = dirs.into_iter().collect();
    dir_rows.sort_by_key(|(_, n)| std::cmp::Reverse(*n));
    if !dir_rows.is_empty() {
        let summary: Vec<String> = dir_rows.into_iter().take(14).map(|(d, n)| format!("{d}: {n}")).collect();
        out.push(format!("Layout: {}", summary.join(", ")));
    }

    if !entries.is_empty() {
        out.push(format!("Entry points: {}", entries.into_iter().take(16).collect::<Vec<_>>().join(", ")));
    }

    let mut cmds = Vec::new();
    if let Ok(raw) = std::fs::read_to_string(root.join("package.json"))
        && let Ok(pkg) = serde_json::from_str::<serde_json::Value>(&raw)
        && let Some(scripts) = pkg["scripts"].as_object()
    {
        for key in ["dev", "build", "test", "lint", "typecheck"] {
            if let Some(val) = scripts.get(key).and_then(|v| v.as_str()) {
                cmds.push(format!("{key}={val}"));
            }
        }
    }
    if root.join("Cargo.toml").is_file() { cmds.push("cargo test".into()); }
    if root.join("app/Cargo.toml").is_file() { cmds.push("cargo test --manifest-path app/Cargo.toml".into()); }
    if root.join("build.zig").is_file() { cmds.push("zig build".into()); }
    if root.join("pyproject.toml").is_file() || root.join("pytest.ini").is_file() { cmds.push("pytest".into()); }
    if !cmds.is_empty() {
        out.push(format!("Commands: {}", cmds.join(" | ")));
    }

    let dbs = crate::db_studio::discover_sqlite(root);
    if !dbs.is_empty() {
        out.push(format!("Local SQLite DBs: {}", dbs.iter().take(6).cloned().collect::<Vec<_>>().join(", ")));
    }

    let targets = crate::deploy::detect_targets(root);
    if !targets.is_empty() {
        let names: Vec<&str> = targets.iter().map(|t| t.label).collect();
        out.push(format!("Deploy targets: {}", names.join(", ")));
    }

    let text = out.join("\n");
    Ok(if text.chars().count() > cap {
        format!("{}\n[truncated to {cap} chars]", text.chars().take(cap).collect::<String>())
    } else {
        text
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_compact_repo_index_skipping_artifacts() {
        let d = std::env::temp_dir().join(format!("vectorai-intel-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join("src")).unwrap();
        std::fs::create_dir_all(d.join("node_modules/pkg")).unwrap();
        std::fs::write(d.join("package.json"), r#"{"scripts":{"test":"vitest","build":"vite build"},"dependencies":{"react":"19","vite":"6"}}"#).unwrap();
        std::fs::write(d.join("src/main.tsx"), "export function App() {}").unwrap();
        std::fs::write(d.join("node_modules/pkg/index.js"), "ignored").unwrap();

        let report = repo_index(&d, 4000).unwrap();
        assert!(report.contains("2 files indexed"), "{report}");
        assert!(report.contains("React"), "{report}");
        assert!(report.contains("src/main.tsx"), "{report}");
        assert!(report.contains("test=vitest"), "{report}");
        let _ = std::fs::remove_dir_all(&d);
    }
}
