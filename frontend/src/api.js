export async function fetchHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}

export async function fetchReport(ticker) {
  const res = await fetch(`/api/report/${encodeURIComponent(ticker)}`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail || `Error ${res.status} del servidor`);
  }
  return res.json();
}
