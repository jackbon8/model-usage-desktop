import { useState } from "react";
import { Activity, CircleHelp, Grip, Minus, MoreHorizontal, RefreshCw, Settings2 } from "lucide-react";

type Shape = "rectangle" | "circle";
type Usage = {
  id: string;
  label: string;
  period: string;
  available: number;
  reset: string;
  color: string;
};

const sampleUsage: Usage[] = [
  { id: "h5", label: "H5", period: "5 小时额度", available: 70, reset: "3 小时 24 分后重置", color: "mint" },
  { id: "w1", label: "W1", period: "每周额度", available: 80, reset: "周一 09:00 重置", color: "violet" },
];

function UsageCard({ usage, shape }: { usage: Usage; shape: Shape }) {
  return (
    <article className={`usage-card ${usage.color} ${shape === "circle" ? "usage-card-circle" : ""}`}>
      <div className="usage-heading">
        <span className="usage-name">{usage.label}</span>
        <span className="usage-period">{usage.period}</span>
      </div>
      <div className="usage-number">{usage.available}<span>%</span></div>
      <div className="usage-caption">可用额度</div>
      <div className="meter" role="progressbar" aria-label={`${usage.label}可用额度`} aria-valuenow={usage.available} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${usage.available}%` }} />
      </div>
      <div className="reset-time">{usage.reset}</div>
    </article>
  );
}

export default function App() {
  const [shape, setShape] = useState<Shape>("rectangle");
  const [lastUpdated, setLastUpdated] = useState("刚刚更新");
  const [refreshing, setRefreshing] = useState(false);

  const refresh = () => {
    setRefreshing(true);
    window.setTimeout(() => {
      setLastUpdated("刚刚更新");
      setRefreshing(false);
    }, 500);
  };

  return (
    <main className={`widget-shell ${shape}`}>
      <header className="topbar" data-tauri-drag-region>
        <div className="brand" data-tauri-drag-region>
          <span className="brand-mark"><Activity size={15} strokeWidth={2.5} /></span>
          <span>用量概览</span>
          <span className="live-dot" title="示例数据" />
        </div>
        <div className="toolbar">
          <button className={`icon-button ${refreshing ? "spinning" : ""}`} aria-label="刷新用量" title="刷新用量" onClick={refresh}><RefreshCw size={14} /></button>
          <button className={`icon-button ${shape === "rectangle" ? "selected" : ""}`} aria-label="矩形布局" title="矩形布局" onClick={() => setShape("rectangle")}><Grip size={15} /></button>
          <button className={`icon-button ${shape === "circle" ? "selected" : ""}`} aria-label="圆形布局" title="圆形布局" onClick={() => setShape("circle")}><CircleHelp size={15} /></button>
          <button className="icon-button" aria-label="设置（即将推出）" title="设置（即将推出）"><Settings2 size={15} /></button>
          <button className="icon-button close-button" aria-label="关闭窗口" title="关闭窗口" onClick={() => { if ("__TAURI_INTERNALS__" in window) void import("@tauri-apps/api/window").then(({ getCurrentWindow }) => getCurrentWindow().close()); }}><Minus size={15} /></button>
        </div>
      </header>

      <section className={`usage-grid ${shape}`} aria-label="模型用量">
        {sampleUsage.map((usage) => <UsageCard key={usage.id} usage={usage} shape={shape} />)}
      </section>

      <footer className="footer">
        <span><span className="status-dot" />{lastUpdated} · 示例数据</span>
        <button className="more-button" aria-label="更多选项"><MoreHorizontal size={16} /></button>
      </footer>
    </main>
  );
}
