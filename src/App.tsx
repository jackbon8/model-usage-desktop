import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Activity, CircleHelp, Grip, Minus, RefreshCw, Settings2 } from "lucide-react";

type Shape = "rectangle" | "circle";
type Provider = "claude" | "codex";
type UsageWindow = {
  id: string;
  label: string;
  period: string;
  available: number;
  resetsAt: string | null;
};
type UsageSnapshot = { provider: Provider; queriedAt: number; windows: UsageWindow[] };

function formatReset(value: string | null): string {
  if (!value) return "重置时间未知";
  const numeric = Number(value);
  const date = Number.isFinite(numeric) && numeric > 1_000_000_000
    ? new Date(numeric * 1000)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return "重置时间未知";
  return `重置于 ${date.toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}`;
}

function UsageCard({ usage, shape }: { usage: UsageWindow; shape: Shape }) {
  return (
    <article className={`usage-card ${usage.id === "secondary_window" || usage.id === "seven_day" ? "violet" : "mint"} ${shape === "circle" ? "usage-card-circle" : ""}`}>
      <div className="usage-heading"><span className="usage-name">{usage.label}</span><span className="usage-period">{usage.period}</span></div>
      <div className="usage-number">{Math.round(usage.available)}<span>%</span></div>
      <div className="usage-caption">可用额度</div>
      <div className="meter" role="progressbar" aria-label={`${usage.label}可用额度`} aria-valuenow={usage.available} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${usage.available}%` }} /></div>
      <div className="reset-time">{formatReset(usage.resetsAt)}</div>
    </article>
  );
}

export default function App() {
  const [shape, setShape] = useState<Shape>("rectangle");
  const [provider, setProvider] = useState<Provider>("claude");
  const [snapshot, setSnapshot] = useState<UsageSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    if (!("__TAURI_INTERNALS__" in window)) {
      setError("请在桌面应用中运行，网页预览无法读取本机 CLI 登录状态。");
      return;
    }
    setRefreshing(true);
    setError(null);
    try {
      const result = await invoke<UsageSnapshot>("get_usage_snapshot", { provider });
      setSnapshot(result);
    } catch (reason) {
      setError(typeof reason === "string" ? reason : "查询失败，请稍后重试");
    } finally {
      setRefreshing(false);
    }
  }, [provider]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const closeWindow = () => {
    if ("__TAURI_INTERNALS__" in window) void import("@tauri-apps/api/window").then(({ getCurrentWindow }) => getCurrentWindow().close());
  };

  return (
    <main className={`widget-shell ${shape}`}>
      <header className="topbar" data-tauri-drag-region>
        <div className="brand" data-tauri-drag-region>
          <span className="brand-mark"><Activity size={15} strokeWidth={2.5} /></span>
          <span>用量概览</span><span className={`live-dot ${snapshot ? "" : "offline"}`} title={snapshot ? "已连接" : "未连接"} />
        </div>
        <div className="toolbar">
          <button className={`icon-button ${refreshing ? "spinning" : ""}`} aria-label="刷新用量" title="刷新用量" onClick={() => void refresh()} disabled={refreshing}><RefreshCw size={14} /></button>
          <button className={`icon-button ${shape === "rectangle" ? "selected" : ""}`} aria-label="矩形布局" title="矩形布局" onClick={() => setShape("rectangle")}><Grip size={15} /></button>
          <button className={`icon-button ${shape === "circle" ? "selected" : ""}`} aria-label="圆形布局" title="圆形布局" onClick={() => setShape("circle")}><CircleHelp size={15} /></button>
          <button className="icon-button" aria-label="设置（即将推出）" title="设置（即将推出）"><Settings2 size={15} /></button>
          <button className="icon-button close-button" aria-label="关闭窗口" title="关闭窗口" onClick={closeWindow}><Minus size={15} /></button>
        </div>
      </header>

      <nav className="provider-switch" aria-label="用量来源">
        <button className={provider === "claude" ? "active" : ""} onClick={() => setProvider("claude")}>Claude Code</button>
        <button className={provider === "codex" ? "active" : ""} onClick={() => setProvider("codex")}>Codex</button>
      </nav>

      {error && <div className="error-banner" role="status">{error}</div>}
      {snapshot && <section className={`usage-grid ${shape}`} aria-label="模型用量">
        {snapshot.windows.map((usage) => <UsageCard key={usage.id} usage={usage} shape={shape} />)}
      </section>}
      {!snapshot && !error && <div className="loading-state">正在查询用量…</div>}

      <footer className="footer">
        <span><span className={`status-dot ${snapshot ? "" : "offline"}`} />{snapshot ? `更新于 ${new Date(snapshot.queriedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}` : "等待连接"} · {provider === "claude" ? "Claude Code" : "Codex"}</span>
      </footer>
    </main>
  );
}
