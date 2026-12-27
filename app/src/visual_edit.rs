//! Source-linked visual editor helper (`visual_edit`).
//! Parses element snapshots from `preview_page.js` (selector, tag, text,
//! bounding box, computed CSS styles), finds likely source file/line matches
//! in the active workspace, and builds a structured edit brief for the composer.

use std::path::Path;

use serde_json::Value;

const SKIP_DIRS: &[&str] = &[".git", "node_modules", "target", ".zig-cache", "zig-out", "dist", "build"];
const CODE_EXTS: &[&str] = &["tsx", "jsx", "ts", "js", "html", "htm", "vue", "svelte", "css", "scss", "rs"];

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct InspectedElement {
    pub selector: String,
    pub tag: String,
    pub id: String,
    pub classes: Vec<String>,
    pub text: String,
    pub aria_label: String,
    pub rect: String,
    pub styles: Vec<(String, String)>,
}

impl InspectedElement {
    pub fn parse(raw: &str) -> Self {
        let v: Value = serde_json::from_str(raw).unwrap_or_default();
        let s = |k: &str| v[k].as_str().unwrap_or("").trim().to_string();
        let classes = v["classes"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|x| x.as_str().map(|t| t.trim().to_string()))
            .filter(|t| !t.is_empty() && t.len() <= 48)
            .take(6)
            .collect();
        let mut styles = Vec::new();
        if let Some(obj) = v["styles"].as_object() {
            for (k, val) in obj {
                if let Some(text) = val.as_str().map(str::trim).filter(|t| !t.is_empty()) {
                    styles.push((k.clone(), text.chars().take(60).collect()));
                }
            }
        }
        styles.sort_by(|a, b| a.0.cmp(&b.0));
        let rect = if let Some(r) = v["rect"].as_object() {
            let w = r.get("w").and_then(Value::as_f64).unwrap_or(0.0).round() as i64;
            let h = r.get("h").and_then(Value::as_f64).unwrap_or(0.0).round() as i64;
            if w > 0 || h > 0 { format!("{w}×{h}px") } else { String::new() }
        } else {
            String::new()
        };
        Self {
            selector: {
                let sel = s("selector");
                if sel.is_empty() { "element".into() } else { sel }
            },
            tag: s("tag"),
            id: s("id"),
            classes,
            text: s("text").chars().take(120).collect(),
            aria_label: s("ariaLabel").chars().take(80).collect(),
            rect,
            styles,
        }
    }
}

fn search_workspace(root: &Path, dir: &Path, depth: usize, needles: &[(String, u32)], hits: &mut Vec<(u32, String)>, scanned: &mut usize) {
    if depth > 5 || *scanned >= 400 || hits.len() >= 12 {
        return;
    }
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for entry in rd.flatten() {
        if *scanned >= 400 || hits.len() >= 12 {
            break;
        }
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let Ok(ft) = entry.file_type() else { continue };
        if ft.is_dir() {
            if !SKIP_DIRS.contains(&name.as_str()) {
                search_workspace(root, &path, depth + 1, needles, hits, scanned);
            }
            continue;
        }
        if !ft.is_file() {
            continue;
        }
        let ok_ext = path.extension().and_then(|e| e.to_str()).is_some_and(|e| CODE_EXTS.contains(&e.to_ascii_lowercase().as_str()));
        if !ok_ext {
            continue;
        }
        let Ok(meta) = entry.metadata() else { continue };
        if meta.len() > 256 * 1024 {
            continue;
        }
        *scanned += 1;
        let Ok(content) = std::fs::read_to_string(&path) else { continue };
        let rel = path.strip_prefix(root).unwrap_or(&path).to_string_lossy().replace('\\', "/");
        for (i, line) in content.lines().enumerate() {
            let score: u32 = needles.iter().filter(|(n, _)| line.contains(n.as_str())).map(|(_, w)| *w).sum();
            if score > 0 {
                hits.push((score, format!("{rel}:{}", i + 1)));
                break;
            }
        }
    }
}

pub fn find_source_matches(root: &Path, el: &InspectedElement) -> Vec<String> {
    if !root.is_dir() {
        return Vec::new();
    }
    let mut needles: Vec<(String, u32)> = Vec::new();
    if !el.id.is_empty() {
        needles.push((format!("id=\"{}\"", el.id), 10));
        needles.push((format!("id='{}'", el.id), 10));
        needles.push((format!("#{}", el.id), 6));
    }
    for cls in el.classes.iter().take(3) {
        if cls.len() >= 3 {
            needles.push((cls.clone(), 4));
        }
    }
    if el.text.chars().count() >= 4 && el.text.chars().count() <= 40 && !el.text.contains('\n') {
        needles.push((el.text.clone(), 7));
    }
    if !el.aria_label.is_empty() && el.aria_label.len() >= 3 {
        needles.push((el.aria_label.clone(), 6));
    }
    if needles.is_empty() {
        return Vec::new();
    }
    let mut hits = Vec::new();
    let mut scanned = 0usize;
    search_workspace(root, root, 0, &needles, &mut hits, &mut scanned);
    hits.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.cmp(&b.1)));
    hits.into_iter().take(3).map(|(_, loc)| loc).collect()
}

pub fn format_composer_note(raw: &str, url: &str, root: &Path) -> String {
    let el = InspectedElement::parse(raw);
    let mut parts = vec![format!("Visual edit on `{}`", el.selector)];
    if !el.text.is_empty() {
        parts.push(format!("(\"{}\")", el.text.replace('\n', " ")));
    }
    if !url.is_empty() {
        parts.push(format!("at {url}"));
    }
    let mut lines = vec![parts.join(" ")];
    if !el.rect.is_empty() {
        lines.push(format!("Size: {}", el.rect));
    }
    if !el.styles.is_empty() {
        let css: Vec<String> = el.styles.iter().take(10).map(|(k, v)| format!("{k}: {v}")).collect();
        lines.push(format!("Computed CSS: {}", css.join("; ")));
    }
    let matches = find_source_matches(root, &el);
    if !matches.is_empty() {
        lines.push(format!("Likely source: {}", matches.join(", ")));
    }
    lines.push("Change requested: ".into());
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_computed_styles_and_locates_source_lines() {
        let d = std::env::temp_dir().join(format!("vectorai-visual-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join("site")).unwrap();
        std::fs::write(d.join("site/index.html"), "<html><body>\n<button id=\"hero-cta\" class=\"btn-pill primary\">Download Vectorai</button>\n</body></html>\n").unwrap();

        let raw = r##"{"selector":"#hero-cta","tag":"button","id":"hero-cta","classes":["btn-pill","primary"],"text":"Download Vectorai","rect":{"w":180,"h":44},"styles":{"color":"rgb(255, 255, 255)","backgroundColor":"rgb(10, 10, 10)","fontSize":"15px","borderRadius":"999px"}}"##;
        let note = format_composer_note(raw, "http://localhost:3000", &d);
        assert!(note.contains("Visual edit on `#hero-cta`"), "{note}");
        assert!(note.contains("Size: 180×44px"), "{note}");
        assert!(note.contains("fontSize: 15px"), "{note}");
        assert!(note.contains("site/index.html:2"), "{note}");
        let _ = std::fs::remove_dir_all(&d);
    }
}
