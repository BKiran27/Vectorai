//! Local Backend & Database Studio (`db_studio`).
//! Discovers project SQLite databases, inspects schemas (columns, PKs, FKs,
//! indexes, row counts), browses rows, audits `.env` key names (never values),
//! and validates DDL/DML migrations safely with explicit confirmation for
//! destructive operations.

use std::collections::BTreeSet;
use std::path::{Path, PathBuf};

use rusqlite::{Connection, OpenFlags, types::ValueRef};

const DB_EXTS: &[&str] = &["db", "sqlite", "sqlite3"];
const SKIP_DIRS: &[&str] = &[".git", "node_modules", "target", ".zig-cache", "zig-out", "dist", "build"];

fn walk_sqlite(root: &Path, dir: &Path, depth: usize, out: &mut Vec<String>) {
    if depth > 4 || out.len() >= 25 {
        return;
    }
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for entry in rd.flatten() {
        if out.len() >= 25 {
            break;
        }
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let Ok(ft) = entry.file_type() else { continue };
        if ft.is_dir() {
            if !SKIP_DIRS.contains(&name.as_str()) {
                walk_sqlite(root, &path, depth + 1, out);
            }
        } else if ft.is_file()
            && path.extension().and_then(|e| e.to_str()).is_some_and(|e| DB_EXTS.contains(&e.to_ascii_lowercase().as_str()))
        {
            out.push(path.strip_prefix(root).unwrap_or(&path).to_string_lossy().replace('\\', "/"));
        }
    }
}

pub fn discover_sqlite(root: &Path) -> Vec<String> {
    let mut out = Vec::new();
    if root.is_dir() {
        walk_sqlite(root, root, 0, &mut out);
    }
    out.sort();
    out
}

fn is_destructive_sql(sql: &str) -> bool {
    let upper = sql.to_ascii_uppercase();
    ["DROP TABLE", "DROP DATABASE", "DROP VIEW", "DROP INDEX", "TRUNCATE ", "DELETE FROM", "ALTER TABLE"]
        .iter()
        .any(|kw| upper.contains(kw))
}

fn is_read_only_sql(sql: &str) -> bool {
    let trimmed = sql.trim().trim_start_matches(';').trim();
    let first = trimmed.split_whitespace().next().unwrap_or("").to_ascii_uppercase();
    matches!(first.as_str(), "SELECT" | "WITH" | "EXPLAIN" | "PRAGMA" | "VALUES")
        && !trimmed.contains(';')
}

fn quote_ident(ident: &str) -> String {
    format!("\"{}\"", ident.replace('"', "\"\""))
}

fn cell_text(v: ValueRef<'_>) -> String {
    match v {
        ValueRef::Null => "NULL".into(),
        ValueRef::Integer(n) => n.to_string(),
        ValueRef::Real(f) => format!("{f}"),
        ValueRef::Text(b) => String::from_utf8_lossy(b).chars().take(120).collect(),
        ValueRef::Blob(b) => format!("<blob {} B>", b.len()),
    }
}

pub fn inspect_schema(path: &Path) -> Result<String, String> {
    if !path.is_file() {
        return Err(format!("Database not found: {}", path.display()));
    }
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)
        .map_err(|e| e.to_string())?;
    let mut stmt = db
        .prepare("SELECT name, type FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY type, name")
        .map_err(|e| e.to_string())?;
    let objects: Vec<(String, String)> = stmt
        .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
        .map_err(|e| e.to_string())?
        .filter_map(Result::ok)
        .collect();
    if objects.is_empty() {
        return Ok(format!("{}: no user tables or views.", path.display()));
    }
    let mut out = vec![format!("Schema: {} ({} objects)", path.display(), objects.len())];
    for (name, kind) in objects.into_iter().take(40) {
        let qname = quote_ident(&name);
        let rows: i64 = db.query_row(&format!("SELECT count(*) FROM {qname}"), [], |r| r.get(0)).unwrap_or(0);
        out.push(format!("\n[{kind}] {name} ({rows} rows)"));
        if let Ok(mut cols) = db.prepare(&format!("PRAGMA table_info({qname})")) {
            let lines: Vec<String> = cols
                .query_map([], |r| {
                    let cname: String = r.get(1)?;
                    let ctype: String = r.get(2)?;
                    let notnull: i32 = r.get(3)?;
                    let pk: i32 = r.get(5)?;
                    let mut flags = Vec::new();
                    if pk > 0 { flags.push("PK"); }
                    if notnull > 0 { flags.push("NOT NULL"); }
                    Ok(format!("  - {cname}: {ctype}{}", if flags.is_empty() { String::new() } else { format!(" [{}]", flags.join(", ")) }))
                })
                .ok()
                .into_iter()
                .flatten()
                .filter_map(Result::ok)
                .collect();
            out.extend(lines);
        }
        if let Ok(mut fks) = db.prepare(&format!("PRAGMA foreign_key_list({qname})")) {
            let lines: Vec<String> = fks
                .query_map([], |r| {
                    let tbl: String = r.get(2)?;
                    let from: String = r.get(3)?;
                    let to: String = r.get(4)?;
                    Ok(format!("  → FK {from} references {tbl}({to})"))
                })
                .ok()
                .into_iter()
                .flatten()
                .filter_map(Result::ok)
                .collect();
            out.extend(lines);
        }
        if let Ok(mut idxs) = db.prepare(&format!("PRAGMA index_list({qname})")) {
            let names: Vec<String> = idxs
                .query_map([], |r| Ok(r.get::<_, String>(1)?))
                .ok()
                .into_iter()
                .flatten()
                .filter_map(Result::ok)
                .collect();
            if !names.is_empty() {
                out.push(format!("  Indexes: {}", names.join(", ")));
            }
        }
    }
    Ok(out.join("\n"))
}

pub fn browse_table(path: &Path, table: &str, limit: usize) -> Result<String, String> {
    if !path.is_file() {
        return Err(format!("Database not found: {}", path.display()));
    }
    let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)
        .map_err(|e| e.to_string())?;
    let exists: bool = db
        .query_row("SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND name = ?1", [table], |_| Ok(true))
        .unwrap_or(false);
    if !exists {
        return Err(format!("Table or view '{table}' was not found."));
    }
    let cap = limit.clamp(1, 50);
    let sql = format!("SELECT * FROM {} LIMIT {cap}", quote_ident(table));
    run_readonly_sql(&db, &sql)
}

fn run_readonly_sql(db: &Connection, sql: &str) -> Result<String, String> {
    let mut stmt = db.prepare(sql).map_err(|e| e.to_string())?;
    let col_names: Vec<String> = stmt.column_names().iter().map(|s| s.to_string()).collect();
    let col_count = col_names.len();
    let mut out = vec![col_names.join(" | ")];
    let mut rows = stmt.query([]).map_err(|e| e.to_string())?;
    let mut n = 0usize;
    while let Some(row) = rows.next().map_err(|e| e.to_string())? {
        let vals: Vec<String> = (0..col_count).map(|i| row.get_ref(i).map(cell_text).unwrap_or_default()).collect();
        out.push(vals.join(" | "));
        n += 1;
        if n >= 50 {
            out.push("(showing first 50 rows)".into());
            break;
        }
    }
    if n == 0 {
        out.push("(0 rows)".into());
    }
    Ok(out.join("\n"))
}

pub fn validate_migration(path: &Path, sql: &str, confirm: bool) -> Result<String, String> {
    let clean = sql.trim();
    if clean.is_empty() {
        return Err("Migration SQL is empty.".into());
    }
    let destructive = is_destructive_sql(clean);
    if destructive && !confirm {
        return Err("Destructive SQL detected (DROP/ALTER/DELETE/TRUNCATE). Re-run with confirm=true only after explicit user approval.".into());
    }
    if !path.is_file() {
        return Err(format!("Database not found: {}", path.display()));
    }
    if is_read_only_sql(clean) {
        let db = Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX)
            .map_err(|e| e.to_string())?;
        return run_readonly_sql(&db, clean);
    }
    // Validate migration syntax & constraints inside a rolled-back transaction (dry-run only).
    let mut db = Connection::open(path).map_err(|e| e.to_string())?;
    let tx = db.transaction().map_err(|e| e.to_string())?;
    let result = tx.execute_batch(clean);
    let _ = tx.rollback();
    match result {
        Ok(()) => Ok(format!(
            "Migration dry-run PASSED (rolled back safely; no rows modified).{}\nUse explicit shell/backend migration tooling when applying to production.",
            if destructive { " Warning: statement modifies/removes existing schema or data." } else { "" }
        )),
        Err(e) => Err(format!("Migration dry-run FAILED (rolled back): {e}")),
    }
}

pub fn env_key_names(root: &Path) -> Vec<String> {
    let mut keys = BTreeSet::new();
    for file in [".env", ".env.local", ".env.example", ".env.development"] {
        let p = root.join(file);
        let Ok(raw) = std::fs::read_to_string(&p) else { continue };
        for line in raw.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                continue;
            }
            if let Some((k, _)) = trimmed.split_once('=') {
                let k = k.trim();
                if !k.is_empty() && k.chars().all(|c| c.is_ascii_alphanumeric() || c == '_') {
                    keys.insert(format!("{k} ({file})"));
                }
            }
        }
    }
    keys.into_iter().collect()
}

pub fn run(action: &str, path: Option<&Path>, table: Option<&str>, sql: Option<&str>, limit: usize, confirm: bool, root: &Path) -> Result<String, String> {
    match action {
        "discover" | "list" => {
            let dbs = discover_sqlite(root);
            let envs = env_key_names(root);
            let mut out = Vec::new();
            out.push(if dbs.is_empty() {
                "No local SQLite files (.db/.sqlite/.sqlite3) found.".into()
            } else {
                format!("Local SQLite databases ({}):\n{}", dbs.len(), dbs.iter().map(|d| format!("- {d}")).collect::<Vec<_>>().join("\n"))
            });
            if !envs.is_empty() {
                out.push(format!("\nEnvironment keys (values hidden):\n{}", envs.iter().map(|k| format!("- {k}")).collect::<Vec<_>>().join("\n")));
            }
            Ok(out.join("\n"))
        }
        "schema" => {
            let p: PathBuf = path.ok_or("db_studio schema needs `path`.")?.to_path_buf();
            inspect_schema(&p)
        }
        "browse" => {
            let p = path.ok_or("db_studio browse needs `path`.")?;
            let tbl = table.ok_or("db_studio browse needs `table`.")?;
            browse_table(p, tbl, limit)
        }
        "validate" | "query" => {
            let p = path.ok_or("db_studio validate needs `path`.")?;
            let q = sql.ok_or("db_studio validate needs `sql`.")?;
            validate_migration(p, q, confirm)
        }
        _ => Err(format!("Unknown db_studio action '{action}'. Use discover, schema, browse, or validate.")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn discovers_inspects_and_dry_runs_sqlite_safely() {
        let dir = std::env::temp_dir().join(format!("vectorai-dbstudio-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join(".env"), "DATABASE_URL=secret-never-shown\nAPI_KEY=xyz\n").unwrap();
        let db_path = dir.join("app.sqlite");
        let conn = Connection::open(&db_path).unwrap();
        conn.execute_batch(
            "CREATE TABLE users(id INTEGER PRIMARY KEY, email TEXT NOT NULL);
             CREATE TABLE tasks(id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id), title TEXT);
             CREATE INDEX idx_tasks_user ON tasks(user_id);
             INSERT INTO users(email) VALUES ('a@example.com');
             INSERT INTO tasks(user_id, title) VALUES (1, 'Ship v1');",
        )
        .unwrap();
        drop(conn);

        let disc = run("discover", None, None, None, 10, false, &dir).unwrap();
        assert!(disc.contains("app.sqlite") && disc.contains("DATABASE_URL (.env)") && !disc.contains("secret-never-shown"), "{disc}");

        let schema = run("schema", Some(&db_path), None, None, 10, false, &dir).unwrap();
        assert!(schema.contains("users (1 rows)") && schema.contains("PK") && schema.contains("FK user_id references users(id)") && schema.contains("idx_tasks_user"), "{schema}");

        let browse = run("browse", Some(&db_path), Some("tasks"), None, 10, false, &dir).unwrap();
        assert!(browse.contains("Ship v1"), "{browse}");

        let blocked = run("validate", Some(&db_path), None, Some("DROP TABLE tasks"), 10, false, &dir);
        assert!(blocked.is_err());

        let dry = run("validate", Some(&db_path), None, Some("CREATE TABLE notes(id INTEGER PRIMARY KEY, body TEXT);"), 10, false, &dir).unwrap();
        assert!(dry.contains("PASSED (rolled back"), "{dry}");

        let after = run("schema", Some(&db_path), None, None, 10, false, &dir).unwrap();
        assert!(!after.contains("notes"), "dry run must roll back: {after}");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
