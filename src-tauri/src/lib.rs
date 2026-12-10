use serde::Serialize;
use serde_json::Value;
use std::{env, fs, path::PathBuf, time::Duration};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct UsageWindow {
    id: String,
    label: String,
    period: String,
    available: f64,
    resets_at: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct UsageSnapshot {
    provider: String,
    queried_at: i64,
    windows: Vec<UsageWindow>,
}

fn home_dir() -> Result<PathBuf, String> {
    env::var_os("HOME")
        .or_else(|| env::var_os("USERPROFILE"))
        .map(PathBuf::from)
        .ok_or_else(|| "找不到用户主目录".to_string())
}

fn read_json(path: PathBuf, missing_message: &str) -> Result<Value, String> {
    let content = fs::read_to_string(&path).map_err(|error| {
        if error.kind() == std::io::ErrorKind::NotFound {
            missing_message.to_string()
        } else {
            format!("无法读取 {}：{error}", path.display())
        }
    })?;
    serde_json::from_str(&content).map_err(|_| format!("{} 格式无效", path.display()))
}

fn claude_token() -> Result<String, String> {
    let path = home_dir()?.join(".claude").join(".credentials.json");
    let json = read_json(path, "未找到 Claude Code 登录凭据，请先登录 Claude Code")?;
    let oauth = json
        .get("claudeAiOauth")
        .or_else(|| json.get("claude.ai_oauth"))
        .ok_or_else(|| "Claude 凭据中没有 OAuth 登录信息".to_string())?;
    oauth
        .get("accessToken")
        .and_then(Value::as_str)
        .filter(|token| !token.is_empty())
        .map(str::to_owned)
        .ok_or_else(|| "Claude 登录凭据缺少访问令牌".to_string())
}

fn codex_credentials() -> Result<(String, Option<String>), String> {
    let path = home_dir()?.join(".codex").join("auth.json");
    let json = read_json(path, "未找到 Codex 登录凭据，请先登录 Codex")?;
    if json.get("auth_mode").and_then(Value::as_str) != Some("chatgpt") {
        return Err("当前 Codex 使用 API Key 模式；订阅额度查询仅支持 ChatGPT 登录".into());
    }
    let tokens = json.get("tokens").ok_or("Codex 登录凭据中没有令牌信息")?;
    let token = tokens
        .get("access_token")
        .and_then(Value::as_str)
        .filter(|token| !token.is_empty())
        .map(str::to_owned)
        .ok_or("Codex 登录凭据缺少访问令牌")?;
    let account_id = tokens
        .get("account_id")
        .and_then(Value::as_str)
        .map(str::to_owned);
    Ok((token, account_id))
}

fn percent(value: f64) -> f64 {
    if value.is_finite() { value.clamp(0.0, 100.0) } else { 0.0 }
}

fn unix_now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

async fn fetch_claude() -> Result<UsageSnapshot, String> {
    let token = claude_token()?;
    let response = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|_| "无法初始化网络客户端".to_string())?
        .get("https://api.anthropic.com/api/oauth/usage")
        .bearer_auth(token)
        .header("anthropic-beta", "oauth-2025-04-20")
        .header("accept", "application/json")
        .send()
        .await
        .map_err(|_| "连接 Claude 用量服务失败，请检查网络".to_string())?;
    if response.status() == reqwest::StatusCode::UNAUTHORIZED || response.status() == reqwest::StatusCode::FORBIDDEN {
        return Err("Claude 登录已失效，请重新登录 Claude Code".into());
    }
    if !response.status().is_success() {
        return Err(format!("Claude 用量服务返回 HTTP {}", response.status().as_u16()));
    }
    let body: Value = response.json().await.map_err(|_| "Claude 用量响应无法解析".to_string())?;
    let mut windows = Vec::new();
    for (id, label, period) in [("five_hour", "H5", "5 小时额度"), ("seven_day", "W1", "每周额度")] {
        if let Some(window) = body.get(id) {
            if let Some(used) = window.get("utilization").and_then(Value::as_f64) {
                windows.push(UsageWindow {
                    id: id.into(),
                    label: label.into(),
                    period: period.into(),
                    available: percent(100.0 - used),
                    resets_at: window.get("resets_at").and_then(Value::as_str).map(str::to_owned),
                });
            }
        }
    }
    if windows.is_empty() {
        return Err("Claude 服务没有返回可显示的额度窗口".into());
    }
    Ok(UsageSnapshot { provider: "claude".into(), queried_at: unix_now_ms(), windows })
}

async fn fetch_codex() -> Result<UsageSnapshot, String> {
    let (token, account_id) = codex_credentials()?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|_| "无法初始化网络客户端".to_string())?;
    let mut request = client
        .get("https://chatgpt.com/backend-api/wham/usage")
        .bearer_auth(token)
        .header("user-agent", "codex-cli")
        .header("accept", "application/json")
        .header("openai-beta", "codex-1");
    if let Some(account_id) = account_id {
        request = request.header("ChatGPT-Account-Id", account_id);
    }
    let response = request.send().await.map_err(|_| "连接 Codex 用量服务失败，请检查网络".to_string())?;
    if response.status() == reqwest::StatusCode::UNAUTHORIZED || response.status() == reqwest::StatusCode::FORBIDDEN {
        return Err("Codex 登录已失效，请重新登录 Codex".into());
    }
    if !response.status().is_success() {
        return Err(format!("Codex 用量服务返回 HTTP {}", response.status().as_u16()));
    }
    let body: Value = response.json().await.map_err(|_| "Codex 用量响应无法解析".to_string())?;
    let mut windows = Vec::new();
    if let Some(rate_limit) = body.get("rate_limit") {
        for (key, fallback_label, fallback_period) in [
            ("primary_window", "H5", "5 小时额度"),
            ("secondary_window", "W1", "每周额度"),
        ] {
            let Some(window) = rate_limit.get(key) else { continue };
            let Some(used) = window.get("used_percent").and_then(Value::as_f64) else { continue };
            let seconds = window.get("limit_window_seconds").and_then(Value::as_i64).unwrap_or_default();
            let (label, period) = match seconds {
                18_000 => ("H5", "5 小时额度"),
                604_800 => ("W1", "每周额度"),
                _ => (fallback_label, fallback_period),
            };
            let reset = window.get("reset_at").and_then(Value::as_i64)
                .and_then(|timestamp| chrono_free_iso(timestamp));
            windows.push(UsageWindow {
                id: key.into(), label: label.into(), period: period.into(),
                available: percent(100.0 - used), resets_at: reset,
            });
        }
    }
    if windows.is_empty() {
        return Err("Codex 服务没有返回可显示的额度窗口".into());
    }
    Ok(UsageSnapshot { provider: "codex".into(), queried_at: unix_now_ms(), windows })
}

fn chrono_free_iso(timestamp: i64) -> Option<String> {
    // Keep the frontend independent from date/time parsing crates.
    Some(timestamp.to_string())
}

#[tauri::command]
async fn get_usage_snapshot(provider: String) -> Result<UsageSnapshot, String> {
    match provider.as_str() {
        "claude" => fetch_claude().await,
        "codex" => fetch_codex().await,
        _ => Err("暂不支持该用量提供方".into()),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_usage_snapshot])
        .run(tauri::generate_context!())
        .expect("error while running Model Usage Desktop");
}
