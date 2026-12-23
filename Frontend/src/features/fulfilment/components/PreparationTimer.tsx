import { useEffect, useState } from "react";
export function PreparationTimer({ since }: { since: string }) {
  const [now, setNow] = useState(Date.now()); useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(id); }, []);
  const minutes = Math.max(0, Math.floor((now - new Date(since).getTime()) / 60_000));
  return <span className={`text-xs font-semibold ${minutes >= 20 ? "text-destructive" : minutes >= 10 ? "text-warning" : "text-muted-foreground"}`}>{minutes} min</span>;
}
