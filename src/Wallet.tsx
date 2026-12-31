import { useEffect, useState } from 'react';
import { PRESETS, rpc } from './rpc';

// Read-only: asks for the public address only. Never signs, never sees keys.
type Found = { name: string; connect: () => Promise<string> };

function discover(): Found[] {
  const list: Found[] = [];
  const add = (w: any) => {
    const connector = w?.features?.['standard:connect'];
    if (!connector || !w.chains?.some((c: string) => c.startsWith('solana'))) return;
    list.push({ name: w.name, connect: async () => {
      const r = await connector.connect();
      return (r.accounts?.[0] ?? w.accounts?.[0])?.address;
    } });
  };
  const api = { register: (...ws: any[]) => { ws.forEach(add); return () => {}; } };
  const onRegister = (e: any) => e.detail(api);
  window.addEventListener('wallet-standard:register-wallet', onRegister);
  window.dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: api }));
  window.removeEventListener('wallet-standard:register-wallet', onRegister);

  const g = window as any;
  const injected = g.phantom?.solana ?? g.solflare ?? g.solana;
  if (!list.length && injected?.connect) list.push({ name: 'Browser wallet', connect: async () => {
    const r = await injected.connect();
    return String(r?.publicKey ?? injected.publicKey);
  } });
  return list;
}

export default function Wallet({ url }: { url: string }) {
  const [address, setAddress] = useState('');
  const [manual, setManual] = useState('');
  const [wallets, setWallets] = useState<Found[]>();
  const [rows, setRows] = useState<Record<string, string>>({});
  const [tick, setTick] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    setRows({});
    if (!address) return;
    let live = true;
    const nets: [string, string][] = [['Mainnet', PRESETS.Mainnet], ['Devnet (test, no value)', PRESETS.Devnet]];
    if (url !== PRESETS.Mainnet && url !== PRESETS.Devnet) nets.push(['Selected RPC', url]);
    const load = () => nets.forEach(([name, endpoint]) => {
      rpc<{ value: number }>(endpoint, 'getBalance', [address])
        .then((r) => `${(r.value / 1e9).toLocaleString('en-US', { maximumFractionDigits: 9 })} SOLC`)
        .catch((e: Error) => `not detected (${e.message})`)
        .then((text) => { if (live) setRows((old) => ({ ...old, [name]: text })); });
    });
    load();
    const t = setInterval(load, 30000);
    return () => { live = false; clearInterval(t); };
  }, [address, url, tick]);

  const connect = async (w: Found) => {
    try { setError(''); const a = await w.connect(); if (!a) throw new Error('No account returned'); setAddress(a); setWallets(undefined); }
    catch (e) { setError((e as Error).message || 'Connection rejected'); }
  };
  const view = () => {
    const a = manual.trim();
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) return setError('That is not a valid public address. Never paste a private key or seed phrase.');
    setError(''); setAddress(a); setManual('');
  };

  return (
    <div className="card space-y-2">
      <h2 className="font-head">SOLC wallet</h2>
      {address ? <>
        <p className="break-all text-sm text-cy">{address}</p>
        {Object.keys(rows).length === 0 && <p className="text-sm text-slate-400">Checking balance</p>}
        {Object.entries(rows).map(([name, text]) => <p key={name} className="break-words"><span className="text-sm text-slate-400">{name}: </span><span className="font-head">{text}</span></p>)}
        <button className="btn mr-2" onClick={() => setTick((n) => n + 1)}>Check again</button>
        <button className="btn" onClick={() => { setAddress(''); setError(''); }}>Disconnect</button>
      </> : <>
        <button className="btn" onClick={() => setWallets(discover())}>Connect wallet</button>
        {wallets?.map((w) => <button key={w.name} className="btn ml-2" onClick={() => connect(w)}>{w.name}</button>)}
        {wallets?.length === 0 && <p className="text-sm text-slate-400">No wallet found in this browser. Open this site in your wallet’s built-in browser, or enter a public address below.</p>}
        <div className="flex flex-wrap gap-2">
          <input className="field flex-1" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Public address (view only)" />
          <button className="btn" onClick={view}>View</button>
        </div>
      </>}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
