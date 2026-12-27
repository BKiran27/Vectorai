//! Deployment Center (`deploy_center`).
//! Detects supported hosting adapters, runs pre-deployment readiness checks
//! (secret scan, env key audit, build script, git state), and provides exact
//! CLI commands without auto-publishing or exposing secrets.

use std::path::Path;

use serde_json::Value;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DeployTarget {
    pub id: &'static str,
    pub label: &'static str,
    pub config_file: String,
    pub deploy_cmd: &'static str,
    pub preview_cmd: &'static str,
}

pub fn detect_targets(root: &Path) -> Vec<DeployTarget> {
    let mut out = Vec::new();
    if !root.is_dir() {
        return out;
    }
    for cfg in ["wrangler.jsonc", "wrangler.json", "wrangler.toml"] {
        if root.join(cfg).is_file() {
            out.push(DeployTarget {
                id: "cloudflare",
                label: "Cloudflare Workers / Pages",
                config_file: cfg.into(),
                deploy_cmd: "npx wrangler deploy",
                preview_cmd: "npx wrangler versions upload",
            });
            break;
        }
    }
    if root.join("site/_headers").is_file() || (root.join("site/index.html").is_file() && !out.iter().any(|t| t.id == "cloudflare")) {
        out.push(DeployTarget {
            id: "cloudflare-pages",
            label: "Cloudflare Pages",
            config_file: "site/".into(),
            deploy_cmd: "npx wrangler pages deploy site",
            preview_cmd: "npx wrangler pages deploy site --branch preview",
        });
    }
    if root.join("vercel.json").is_file() || root.join(".vercel/project.json").is_file() {
        out.push(DeployTarget {
            id: "vercel",
            label: "Vercel",
            config_file: if root.join("vercel.json").is_file() { "vercel.json".into() } else { ".vercel/project.json".into() },
            deploy_cmd: "npx vercel --prod",
            preview_cmd: "npx vercel",
        });
    }
    if root.join("netlify.toml").is_file() {
        out.push(DeployTarget {
            id: "netlify",
            label: "Netlify",
            config_file: "netlify.toml".into(),
            deploy_cmd: "npx netlify deploy --prod",
            preview_cmd: "npx netlify deploy",
        });
    }
    if root.join(".github/workflows/pages.yml").is_file() {
        out.push(DeployTarget {
            id: "github-pages",
            label: "GitHub Pages",
            config_file: ".github/workflows/pages.yml".into(),
            deploy_cmd: "git push origin main",
            preview_cmd: "gh workflow run pages.yml",
        });
    }
    if root.join("fly.toml").is_file() {
        out.push(DeployTarget {
            id: "fly",
            label: "Fly.io",
            config_file: "fly.toml".into(),
            deploy_cmd: "flyctl deploy",
            preview_cmd: "flyctl deploy --strategy rolling",
        });
    }
    if root.join("Dockerfile").is_file() {
        out.push(DeployTarget {
            id: "docker",
            label: "Docker",
            config_file: "Dockerfile".into(),
            deploy_cmd: "docker build -t app .",
            preview_cmd: "docker build --no-cache -t app .",
        });
    }
    out
}

pub fn check_readiness(root: &Path) -> Result<String, String> {
    if !root.is_dir() {
        return Err(format!("{} is not a directory.", root.display()));
    }
    let targets = detect_targets(root);
    let mut lines = vec![format!("Deployment readiness for {}", root.display())];

    if targets.is_empty() {
        lines.push("Targets: none detected (add wrangler.toml, vercel.json, netlify.toml, fly.toml, Dockerfile, or GitHub Pages workflow).".into());
    } else {
        lines.push(format!("Detected targets ({}):", targets.len()));
        for t in &targets {
            lines.push(format!("  - {} ({})\n    Preview: {}\n    Production: {}", t.label, t.config_file, t.preview_cmd, t.deploy_cmd));
        }
    }

    // Build script check
    if let Ok(raw) = std::fs::read_to_string(root.join("package.json"))
        && let Ok(pkg) = serde_json::from_str::<Value>(&raw)
    {
        match pkg["scripts"]["build"].as_str() {
            Some(b) => lines.push(format!("Build script: PASS (`{b}`)")),
            None => lines.push("Build script: WARN (no `scripts.build` in package.json)".into()),
        }
    }

    // Secret scan check (reuses existing toolkit scanner; never leaks values!)
    match crate::toolkit::run("secret_scan", &serde_json::json!({"path": "."}), &root.to_string_lossy()) {
        Ok(report) => {
            let lower = report.to_ascii_lowercase();
            if lower.contains("no leaked") || lower.contains("none found") || lower.contains("0 ") {
                lines.push("Secret scan: PASS".into());
            } else {
                lines.push(format!("Secret scan: REVIEW\n{}", report.lines().take(6).collect::<Vec<_>>().join("\n")));
            }
        }
        Err(e) => lines.push(format!("Secret scan: SKIPPED ({e})")),
    }

    // Env names check (names only)
    let env_keys = crate::db_studio::env_key_names(root);
    if !env_keys.is_empty() {
        lines.push(format!("Env keys defined (values hidden): {}", env_keys.join(", ")));
    }

    // Git branch/dirty status
    let git_status = crate::engine::silent_cmd("git")
        .args(["status", "--short", "--branch"])
        .current_dir(root)
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string());
    if let Some(st) = git_status {
        let mut iter = st.lines();
        let branch = iter.next().unwrap_or("unknown");
        let dirty_count = iter.count();
        lines.push(format!("Git: {branch} ({dirty_count} uncommitted file(s))"));
    }

    lines.push("Note: Deploy commands are previewed only. Always confirm before publishing to production.".into());
    Ok(lines.join("\n"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_multiple_hosting_targets_and_checks_readiness() {
        let d = std::env::temp_dir().join(format!("vectorai-deploy-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join(".github/workflows")).unwrap();
        std::fs::write(d.join("vercel.json"), "{}").unwrap();
        std::fs::write(d.join("wrangler.jsonc"), "{}").unwrap();
        std::fs::write(d.join(".github/workflows/pages.yml"), "name: pages\n").unwrap();
        std::fs::write(d.join("Dockerfile"), "FROM scratch\n").unwrap();
        std::fs::write(d.join("package.json"), r#"{"scripts":{"build":"vite build"}}"#).unwrap();

        let targets = detect_targets(&d);
        let ids: Vec<&str> = targets.iter().map(|t| t.id).collect();
        for expected in ["cloudflare", "vercel", "github-pages", "docker"] {
            assert!(ids.contains(&expected), "missing {expected} in {ids:?}");
        }
        let report = check_readiness(&d).unwrap();
        assert!(report.contains("Build script: PASS") && report.contains("previewed only"), "{report}");
        let _ = std::fs::remove_dir_all(&d);
    }
}
