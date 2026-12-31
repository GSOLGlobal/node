import { useState } from 'react';
import { PRESETS } from './rpc';
import { useNode } from './useNode';
import Wallet from './Wallet';
import Diagnose from './Diagnose';
import Bridge from './Bridge';

const load = (k: string, d: string) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } };
const num = (v?: number, digits = 0) => v === undefined ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: digits });

const GUIDE = `# Official read-only operator tools (Python 3.10+, Linux or macOS)
# These do NOT start a node. Peering and voting need separate approval.
git clone https://github.com/solanaclassic-fndn/solana-classic.git
cd solana-classic/tools/operator

# 1. Follow a public vote (contacts solanaclassic.io)
python3 -IBS classic-check.py observe

# 2. Screen a host (x86-64 Linux with cgroup v2)
python3 -IBS classic-check.py host .

# 3. Offline comparison using synthetic sample data
python3 -IBS classic-compare.py examples/left.json examples/right.json

# Network parameters: https://solanaclassic.io/validator/network.json
# Operator docs: https://solanaclassic.io/docs#validators`;

function Copy({ text, label }: { text: string; label: string }) {
  const [msg, setMsg] = useState('');
  return <button className="btn" onClick={async () => {
    try { await navigator.clipboard.writeText(text); setMsg('Copied'); } catch { setMsg('Copy failed'); }
    setTimeout(() => setMsg(''), 1500);
  }}>{msg || label}</button>;
}
const Card = ({ title, value, note }: { title: string; value: string; note?: string }) => (
  value === '—' ? null : <div className="card min-w-0">
    <p className="text-sm text-slate-400">{title}</p>
    <p className="truncate font-head text-2xl text-white" title={value}>{value}</p>
    {note && <p className="text-xs text-slate-500">{note}</p>}
  </div>
);

export default function App() {
  const [url, setUrl] = useState(() => load('rpc', import.meta.env.VITE_RPC_URL || PRESETS.Mainnet));
  const [draft, setDraft] = useState(url);
  const [explorer, setExplorer] = useState(() => load('explorer', 'https://solanaclassic.io/explorer'));
  const [tab, setTab] = useState<'Dashboard' | 'Node' | 'Bridge' | 'Settings'>('Dashboard');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const { data: d, logs, busy, refresh } = useNode(url);
  const e = d?.epoch;
  const pct = e?.slotsInEpoch && e.slotIndex !== undefined ? (e.slotIndex / e.slotsInEpoch) * 100 : undefined;
  const lag = d?.processed !== undefined && d.finalized !== undefined ? d.processed - d.finalized : undefined;
  const fullUrl = new URL(url, location.origin).href;

  const connect = (next: string) => {
    const v = next.trim();
    if (!/^(https?:\/\/\S+|\/\S+)$/.test(v)) return setError('Enter a URL starting with http://, https:// or /');
    setError(''); setDraft(v); setUrl(v); save('rpc', v);
  };
  const openExplorer = () => {
    const q = query.trim();
    if (q && !explorer.includes('{q}')) navigator.clipboard?.writeText(q).catch(() => {});
    const target = explorer.replace('{q}', encodeURIComponent(q));
    if (/^https?:\/\//.test(target)) window.open(target, '_blank', 'noopener,noreferrer');
  };
  const state = !d ? ['Connecting', 'bg-slate-400'] : d.online ? ['Online', 'bg-cy'] : ['Offline', 'bg-red-500'];

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-vio/30 pb-4">
        <div>
          <h1 className="bg-gradient-to-r from-vio to-cy bg-clip-text font-head text-3xl font-bold text-transparent">SOLC Simple Node</h1>
          <p className="text-sm text-slate-400">Simple Node. Strong Network. Solana Classic.</p>
          <p className="text-xs text-vio">Solana Classic network, $SOLC</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2" role="status"><i className={`h-3 w-3 rounded-full ${state[1]} ${d?.online ? 'motion-safe:animate-pulse' : ''}`} />{state[0]}</span>
          <button className="btn" onClick={refresh} disabled={busy}>{busy ? 'Refreshing' : 'Refresh'}</button>
        </div>
      </header>

      <nav className="flex flex-wrap gap-2">
        {(['Dashboard', 'Node', 'Bridge', 'Settings'] as const).map((t) =>
          <button key={t} onClick={() => setTab(t)} aria-current={tab === t} className={`rounded px-4 py-2 font-head ${tab === t ? 'bg-vio text-white' : 'text-slate-400'}`}>{t}</button>)}
      </nav>

      <div className="card flex flex-wrap items-center justify-between gap-2">
        <code className="break-all text-sm text-cy">{fullUrl}</code><Copy text={fullUrl} label="Copy RPC" />
      </div>
      <div hidden={tab !== 'Dashboard'}><Wallet url={url} /></div>
      {(tab === 'Node' || (d && !d.online)) && <Diagnose key={url} url={url} onReset={connect} />}
      {d && !d.online && <p role="alert" className="card border-red-500 text-red-300">Cannot reach this RPC. Check the URL. If the browser blocks it (CORS), use a CORS proxy (see README) in Settings.</p>}

      {tab === 'Dashboard' && <main className="space-y-3">
        {e?.epoch !== undefined && <div className="card">
          <div className="flex justify-between font-head"><span>Epoch {num(e?.epoch)}</span><span>{pct === undefined ? '—' : `${pct.toFixed(2)}%`}</span></div>
          <div className="my-2 h-4 bg-ink"><div className="h-full bg-gradient-to-r from-vio to-cy" style={{ width: `${pct ?? 0}%` }} /></div>
          <p className="text-xs text-slate-400">Slot {num(e?.slotIndex)} of {num(e?.slotsInEpoch)}</p>
        </div>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Card title="Current slot" value={num(e?.absoluteSlot)} />
          <Card title="Block height" value={num(e?.blockHeight)} />
          <Card title="TPS" value={num(d?.tps, 1)} note="Includes vote transactions" />
          <Card title="Total transactions" value={num(e?.transactionCount)} />
          <Card title="Latency" value={d?.latency === undefined ? '—' : `${d.latency} ms`} note="From this browser" />
          <Card title="Health" value={d?.health ?? '—'} />
          <Card title="Active validators" value={num(d?.validators?.current.length)} />
          <Card title="Delinquent" value={num(d?.validators?.delinquent.length)} />
        </div>
        {!!d?.validators?.current.length && <div className="card overflow-x-auto">
          <h2 className="font-head">Top validators by stake</h2>
          {d?.validators?.current.length ? <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="text-slate-400"><tr><th className="py-2">Vote account</th><th>Stake (SOLC)</th><th>Commission</th><th>Last vote</th></tr></thead>
            <tbody>{[...d.validators.current].sort((a, b) => b.activatedStake - a.activatedStake).slice(0, 10).map((v) =>
              <tr key={v.votePubkey} className="border-t border-vio/20"><td className="py-1" title={v.nodePubkey}>{v.votePubkey.slice(0, 6)}…{v.votePubkey.slice(-6)}</td><td>{num(v.activatedStake / 1e9)}</td><td>{v.commission}%</td><td>{num(v.lastVote)}</td></tr>)}</tbody>
          </table> : <p className="text-sm text-slate-400">No validator data from this RPC yet.</p>}
        </div>}
        {d?.online && (!e?.epoch || d.tps === undefined || !d.validators) && <p className="text-sm text-slate-400">Some statistics are not offered by this RPC.</p>}
        <form className="card flex flex-wrap gap-2" onSubmit={(ev) => { ev.preventDefault(); openExplorer(); }}>
          <input className="field flex-1" value={query} onChange={(ev) => setQuery(ev.target.value)} placeholder="Address or signature (copied for pasting)" />
          <button className="btn">Open explorer</button>
        </form>
      </main>}

      {tab === 'Node' && <main className="space-y-3">
        <div className="grid gap-3 md:grid-cols-3">
          <Card title="Node version" value={d?.version ?? '—'} />
          <Card title="Processed vs finalized" value={lag === undefined ? '—' : `${num(Math.max(0, lag))} slots`} note="Small gap is normal" />
          <Card title="Sync (getHealth)" value={d?.health === 'Healthy' ? 'In sync' : d?.health ?? '—'} />
        </div>
        <div className="card break-all text-sm">{d?.identity && <p>Identity: {d.identity}</p>}<p>Genesis: {d?.genesis ?? '—'}</p></div>
        <div className="card"><h2 className="font-head">Connection log</h2>
          <ul className="max-h-60 overflow-auto text-xs">{logs.map((l, i) => <li key={i} className={l.ok ? 'text-slate-300' : 'text-red-300'}>{l.time} {l.text}</li>)}</ul></div>
        <div className="card space-y-2"><div className="flex justify-between"><h2 className="font-head">Node setup guide</h2><Copy text={GUIDE} label="Copy guide" /></div>
          <pre className="overflow-x-auto text-xs text-slate-300">{GUIDE}</pre></div>
      </main>}

      {tab === 'Bridge' && <Bridge />}

      {tab === 'Settings' && <main className="card space-y-3">
        <div className="flex flex-wrap gap-2">{Object.entries(PRESETS).map(([n, v]) => <button key={n} className="btn" onClick={() => connect(v)}>{n}</button>)}</div>
        <label className="block text-sm">RPC endpoint<input className="field" value={draft} onChange={(ev) => setDraft(ev.target.value)} /></label>
        <button className="btn" onClick={() => connect(draft)}>Connect</button>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <label className="block text-sm">Explorer URL (optional {'{q}'} for the search term)<input className="field" value={explorer} onChange={(ev) => { setExplorer(ev.target.value); save('explorer', ev.target.value); }} /></label>
        <p className="text-xs text-slate-400">This app is read-only. It never asks for private keys or seed phrases.</p>
      </main>}

      <footer className="space-y-3 py-4 text-center text-sm text-slate-500">
        <nav aria-label="Official Solana Classic links" className="flex flex-wrap justify-center gap-2">
          <a className="btn" href="https://solanaclassic.io/" target="_blank" rel="noopener noreferrer">Website</a>
          <a className="btn" href="https://solanaclassic.io/docs" target="_blank" rel="noopener noreferrer">Docs</a>
          <a className="btn" href="https://solanaclassic.io/explorer" target="_blank" rel="noopener noreferrer">Explorer</a>
          <a className="btn" href="https://solanaclassic.io/markets" target="_blank" rel="noopener noreferrer">Markets</a>
          <a className="btn" href="https://github.com/solanaclassic-fndn/solana-classic/tree/main/wallet/src" target="_blank" rel="noopener noreferrer">Wallet source</a>
          <a className="btn" href="https://github.com/solanaclassic-fndn/solana-classic/tree/main/tools/operator" target="_blank" rel="noopener noreferrer">Node tools</a>
        </nav>
        <p>Built for the Solana Classic Community.</p>
      </footer>
    </div>
  );
}
