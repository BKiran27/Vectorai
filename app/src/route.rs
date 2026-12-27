pub fn enabled() -> bool {
    crate::db::pref("route_on").and_then(|v| v.as_bool()).unwrap_or(false)
}

pub fn set_enabled(on: bool) {
    let _ = crate::db::set_pref("route_on", serde_json::json!(on));
}

pub fn list() -> Vec<String> {
    crate::db::pref("route").and_then(|v| v.as_array().map(|a| a.iter().filter_map(|x| x.as_str().map(str::to_string)).collect())).unwrap_or_default()
}

fn save(list: &[String]) {
    let _ = crate::db::set_pref("route", serde_json::json!(list));
}

pub fn toggle(model: &str) {
    let mut l = list();
    if let Some(i) = l.iter().position(|m| m == model) {
        l.remove(i);
    } else {
        l.push(model.to_string());
    }
    save(&l);
}

pub fn move_up(model: &str) {
    let mut l = list();
    if let Some(i) = l.iter().position(|m| m == model).filter(|&i| i > 0) {
        l.swap(i, i - 1);
        save(&l);
    }
}

pub fn is_cancel(error: &str) -> bool {
    let e = error.to_lowercase();
    e.contains("cancel") || e.contains("interrupted by the user") || e.contains("stopped by the user")
}

pub fn short(error: &str) -> String {
    let line = error.lines().next().unwrap_or(error).trim();
    if line.chars().count() > 120 { format!("{}…", line.chars().take(120).collect::<String>()) } else { line.to_string() }
}

pub fn next(route: &[String], offered: &[String], tried: &[String]) -> Option<String> {
    route.iter().find(|m| offered.contains(m) && !tried.contains(m)).cloned()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TaskKind {
    Coding,
    Architecture,
    Debug,
    Design,
    Review,
    Database,
    Fast,
    LongContext,
}

impl TaskKind {
    pub fn label(self) -> &'static str {
        match self {
            TaskKind::Coding => "Coding & implementation",
            TaskKind::Architecture => "Architecture & planning",
            TaskKind::Debug => "Debugging & root cause",
            TaskKind::Design => "UI / UX & visual design",
            TaskKind::Review => "Code & security review",
            TaskKind::Database => "Database & SQL engineering",
            TaskKind::Fast => "Quick answer / low latency",
            TaskKind::LongContext => "Large codebase / long context",
        }
    }
}

pub fn classify_task(prompt: &str) -> TaskKind {
    let p = prompt.to_ascii_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| p.contains(w));
    if p.len() > 2400 || has(&["entire repo", "whole codebase", "all files", "large codebase", "migration guide"]) {
        TaskKind::LongContext
    } else if has(&["architect", "system design", "roadmap", "plan ", "from scratch", "build a ", "create an app"]) {
        TaskKind::Architecture
    } else if has(&["security", "vulnerab", "audit", "review ", "diff", "secret"]) {
        TaskKind::Review
    } else if has(&["bug", "crash", "panic", "stack trace", "error", "fix ", "broken", "debug"]) {
        TaskKind::Debug
    } else if has(&["sql", "sqlite", "postgres", "mysql", "schema", "migration", "database"]) {
        TaskKind::Database
    } else if has(&["css", "ui", "ux", "layout", "design", "tailwind", "responsive", "animation"]) {
        TaskKind::Design
    } else if prompt.len() < 80 && !has(&["refactor", "implement", "module", "test"]) {
        TaskKind::Fast
    } else {
        TaskKind::Coding
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ModelProfile {
    pub coding: u8,
    pub reasoning: u8,
    pub speed: u8,
    pub context_k: u32,
    pub is_local: bool,
    pub is_free: bool,
    pub supports_tools: bool,
}

pub fn profile_for(model_id: &str) -> ModelProfile {
    let m = model_id.to_ascii_lowercase();
    let is_local = m.starts_with("ollama") || m.starts_with("lmstudio") || m.starts_with("llama-cpp") || m.starts_with("vllm") || m.starts_with("jan") || m.starts_with("apple/");
    let is_free = is_local || m.ends_with(":free");
    if m.contains("opus") {
        ModelProfile { coding: 98, reasoning: 98, speed: 55, context_k: 200, is_local, is_free, supports_tools: true }
    } else if m.contains("sonnet") || m.contains("claude") {
        ModelProfile { coding: 96, reasoning: 92, speed: 80, context_k: 200, is_local, is_free, supports_tools: true }
    } else if m.contains("codex") || (m.contains("gpt-5") && !m.contains("mini")) {
        ModelProfile { coding: 95, reasoning: 94, speed: 78, context_k: 256, is_local, is_free, supports_tools: true }
    } else if m.contains("o3") || m.contains("o4") || m.contains("deepseek-r1") || m.contains("reasoner") {
        ModelProfile { coding: 91, reasoning: 97, speed: 60, context_k: 128, is_local, is_free, supports_tools: !m.contains("r1") }
    } else if m.contains("gemini") && m.contains("pro") {
        ModelProfile { coding: 90, reasoning: 92, speed: 78, context_k: 1000, is_local, is_free, supports_tools: true }
    } else if m.contains("gemini") && (m.contains("flash") || m.contains("lite")) {
        ModelProfile { coding: 82, reasoning: 79, speed: 97, context_k: 1000, is_local, is_free, supports_tools: true }
    } else if m.contains("deepseek") || m.contains("qwen") && m.contains("coder") {
        ModelProfile { coding: 89, reasoning: 86, speed: 84, context_k: 128, is_local, is_free, supports_tools: true }
    } else if m.contains("mini") || m.contains("haiku") || m.contains("nano") || m.contains("fast") {
        ModelProfile { coding: 76, reasoning: 72, speed: 96, context_k: 128, is_local, is_free, supports_tools: true }
    } else {
        ModelProfile { coding: 75, reasoning: 74, speed: 78, context_k: 128, is_local, is_free, supports_tools: true }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Recommendation {
    pub model: String,
    pub score: u32,
    pub reason: String,
}

pub fn recommend(task: TaskKind, offered: &[String], prefer_fast: bool, prefer_local: bool) -> Vec<Recommendation> {
    let mut recs: Vec<Recommendation> = offered
        .iter()
        .map(|model| {
            let p = profile_for(model);
            let mut score: i32 = match task {
                TaskKind::Coding => p.coding as i32 * 2 + p.reasoning as i32 + if p.supports_tools { 30 } else { 0 },
                TaskKind::Architecture | TaskKind::Review => p.reasoning as i32 * 2 + p.coding as i32 + if p.supports_tools { 20 } else { 0 },
                TaskKind::Debug | TaskKind::Database => p.coding as i32 * 2 + p.reasoning as i32 + if p.supports_tools { 35 } else { 0 },
                TaskKind::Design => p.coding as i32 + p.reasoning as i32 + p.speed as i32,
                TaskKind::Fast => p.speed as i32 * 2 + p.coding as i32,
                TaskKind::LongContext => (p.context_k.min(1000) / 4) as i32 + p.reasoning as i32 + p.coding as i32,
            };
            if prefer_fast { score += p.speed as i32; }
            if prefer_local && p.is_local { score += 120; }
            if p.is_free { score += 10; }
            let mut tags = Vec::new();
            if p.coding >= 90 { tags.push("strong coding"); }
            if p.reasoning >= 92 { tags.push("deep reasoning"); }
            if p.speed >= 92 { tags.push("fast"); }
            if p.context_k >= 500 { tags.push("1M-class context"); }
            if p.is_local { tags.push("local/private"); } else if p.is_free { tags.push("free tier"); }
            let reason = if tags.is_empty() { "general-purpose option".into() } else { tags.join(", ") };
            Recommendation { model: model.clone(), score: score.max(0) as u32, reason }
        })
        .collect();
    recs.sort_by(|a, b| b.score.cmp(&a.score).then_with(|| a.model.cmp(&b.model)));
    recs
}

pub fn format_recommendations(prompt: &str, offered: &[String], prefer_fast: bool, prefer_local: bool) -> String {
    let task = classify_task(prompt);
    let recs = recommend(task, offered, prefer_fast, prefer_local);
    let mut lines = vec![format!("Task type: {} (note: Vectorai never switches your active model silently)", task.label())];
    if recs.is_empty() {
        lines.push("No configured models offered in this session yet.".into());
        return lines.join("\n");
    }
    for (i, r) in recs.iter().take(5).enumerate() {
        lines.push(format!("{}. {} — {} (score {})", i + 1, r.model, r.reason, r.score));
    }
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    #[test]
    fn picks_the_next_untried_model() {
        let s = |v: &[&str]| v.iter().map(|x| x.to_string()).collect::<Vec<_>>();
        let route = s(&["grok/grok-4", "mimo/mimo-v2.6-flash", "ollama/qwen3"]);
        let offered = s(&["grok/grok-4", "mimo/mimo-v2.6-flash", "ollama/qwen3", "apple/apple-on-device"]);
        assert_eq!(super::next(&route, &offered, &s(&["grok/grok-4"])).as_deref(), Some("mimo/mimo-v2.6-flash"));
        assert_eq!(super::next(&route, &offered, &s(&["grok/grok-4", "mimo/mimo-v2.6-flash", "ollama/qwen3"])), None);
        assert!(super::is_cancel("Request cancelled"));
    }

    #[test]
    fn ranks_models_by_task_intent_and_preferences() {
        let offered = vec![
            "anthropic/claude-opus-4".to_string(),
            "gemini/gemini-2.5-flash".to_string(),
            "ollama/qwen3-coder:30b".to_string(),
        ];
        let arch = super::recommend(super::classify_task("Plan the system architecture from scratch"), &offered, false, false);
        assert_eq!(arch[0].model, "anthropic/claude-opus-4");
        let long = super::recommend(super::TaskKind::LongContext, &offered, false, false);
        assert_eq!(long[0].model, "gemini/gemini-2.5-flash");
        let local = super::recommend(super::TaskKind::Coding, &offered, false, true);
        assert_eq!(local[0].model, "ollama/qwen3-coder:30b");
        let formatted = super::format_recommendations("fix this bug stack trace", &offered, false, false);
        assert!(formatted.contains("never switches your active model silently"));
    }
}
