import { useState } from 'react';
import { PRESETS, rpc } from './rpc';

const CHECKS = ['getHealth', 'getSlot', 'getBlockHeight', 'getGenesisHash', 'getBalance', 'getVersion', 'getVoteAccounts'];

export default function Diagnose({ url, onReset }: { url: string; onReset: (u: string) => void }) {
  const [rows, setRows] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true); setRows([`Testing ${url}`]);
    // One at a time, so the test itself does not trigger a rate limit.
    for (const m of CHECKS) {
      let line: string;
      try {
        await rpc(url, m, m === 'getBalance' ? ['11111111111111111111111111111111'] : []);
        line = `${m}: OK`;
      } catch (e) {
        const t = (e as Error).message;
        line = /not available|not found/i.test(t) ? `${m}: not offered by this RPC`
          : /timed out|abort/i.test(t) ? `${m}: timeout (RPC busy or weak signal; wait 1 minute)`
          : /fetch/i.test(t) ? `${m}: blocked or unreachable (check internet, URL or CORS)`
          : `${m}: ${t}`;
      }
      setRows((r) => [...r, line]);
    }
    setBusy(false);
  };

  return (
    <div className="card space-y-2">
      <h2 className="font-head">Connection check</h2>
      <button className="btn mr-2" onClick={run} disabled={busy}>{busy ? 'Checking' : 'Run check'}</button>
      {url !== PRESETS.Mainnet && <button className="btn" onClick={() => onReset(PRESETS.Mainnet)}>Use default mainnet RPC</button>}
      <ul className="break-all text-xs text-slate-300">{rows.map((r) => <li key={r}>{r}</li>)}</ul>
    </div>
  );
}
