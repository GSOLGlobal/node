import { useCallback, useEffect, useRef, useState } from 'react';
import { rpc, RpcError } from './rpc';

type Validator = { votePubkey: string; nodePubkey: string; activatedStake: number; commission: number; lastVote: number };
export type Snapshot = {
  online: boolean; latency?: number; health?: string;
  epoch?: { epoch: number; slotIndex: number; slotsInEpoch: number; absoluteSlot: number; blockHeight?: number; transactionCount?: number };
  processed?: number; finalized?: number; tps?: number; version?: string; identity?: string; genesis?: string;
  validators?: { current: Validator[]; delinquent: Validator[] };
};
export type Log = { time: string; ok: boolean; text: string };

export function useNode(url: string) {
  const [data, setData] = useState<Snapshot>();
  const [logs, setLogs] = useState<Log[]>([]);
  const [busy, setBusy] = useState(false);
  const run = useRef(0);
  const active = useRef(false);

  const refresh = useCallback(async () => {
    if (active.current) return;
    active.current = true; setBusy(true);
    const id = run.current;
    const failed: string[] = [];
    let reached = false;
    const get = async <T,>(method: string, params: unknown[] = []) => {
      try { const r = await rpc<T>(url, method, params); reached = true; return r; }
      catch (e) { failed.push(`${method}: ${(e as Error).message}`); return undefined; }
    };
    const start = performance.now();
    let latency: number | undefined;
    let health: string;
    try { await rpc(url, 'getHealth'); health = 'Healthy'; reached = true; latency = performance.now() - start; }
    catch (e) {
      const err = e as RpcError;
      if (err.code !== undefined) { reached = true; latency = performance.now() - start; }
      health = err.data?.numSlotsBehind ? `Behind ${err.data.numSlotsBehind} slots` : err.message;
    }
    const [epoch, processed, finalized, perf, ver, ident, genesis, validators] = await Promise.all([
      get<Snapshot['epoch']>('getEpochInfo'),
      get<number>('getSlot', [{ commitment: 'processed' }]),
      get<number>('getSlot', [{ commitment: 'finalized' }]),
      get<{ numTransactions: number; samplePeriodSecs: number }[]>('getRecentPerformanceSamples', [1]),
      get<Record<string, string | number>>('getVersion'),
      get<{ identity: string }>('getIdentity'),
      get<string>('getGenesisHash'),
      get<Snapshot['validators']>('getVoteAccounts'),
    ]);
    active.current = false;
    if (id !== run.current) return; // endpoint changed mid-request
    setBusy(false);
    const p = perf?.[0];
    setData({ online: reached, latency: latency && Math.round(latency), health, epoch, processed, finalized, genesis, validators,
      tps: p && p.samplePeriodSecs ? p.numTransactions / p.samplePeriodSecs : undefined,
      version: ver && String(ver['solana-core'] ?? Object.values(ver)[0]), identity: ident?.identity });
    const entry: Log = { time: new Date().toLocaleTimeString(), ok: reached && !failed.length,
      text: !reached ? `Unreachable (${failed[0] ?? health})` : failed.length ? failed.join('; ') : `OK, ${Math.round(latency ?? 0)} ms, ${health}` };
    setLogs((l) => [entry, ...l].slice(0, 50));
  }, [url]);

  useEffect(() => {
    run.current++; active.current = false; setData(undefined); setLogs([]);
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  return { data, logs, busy, refresh };
}
