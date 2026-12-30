import { useCallback, useEffect, useRef, useState } from 'react';
import { rpc, RpcError } from './rpc';

type Validator = { votePubkey: string; nodePubkey: string; activatedStake: number; commission: number; lastVote: number };
export type Snapshot = {
  online: boolean; latency?: number; health?: string;
  epoch?: { epoch?: number; slotIndex?: number; slotsInEpoch?: number; absoluteSlot?: number; blockHeight?: number; transactionCount?: number };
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
  const blocked = useRef(new Set<string>()); // methods this RPC refuses
  const sample = useRef<{ count: number; at: number }>();

  const refresh = useCallback(async () => {
    if (active.current) return;
    active.current = true; setBusy(true);
    const id = run.current;
    const failed: string[] = [];
    let reached = false;
    const get = async <T,>(method: string, params: unknown[] = []) => {
      if (blocked.current.has(method)) return undefined;
      try { const r = await rpc<T>(url, method, params); reached = true; return r; }
      catch (e) {
        const msg = (e as Error).message;
        if (/not available|not found/i.test(msg)) blocked.current.add(method);
        failed.push(`${method}: ${msg}`); return undefined;
      }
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
    const [info, slot, height, count, schedule, perf, ver, ident, genesis, validators] = await Promise.all([
      get<NonNullable<Snapshot['epoch']>>('getEpochInfo'),
      get<number>('getSlot'),
      get<number>('getBlockHeight'),
      get<number>('getTransactionCount'),
      get<{ slotsPerEpoch: number; firstNormalEpoch: number; firstNormalSlot: number }>('getEpochSchedule'),
      get<{ numTransactions: number; samplePeriodSecs: number }[]>('getRecentPerformanceSamples', [1]),
      get<Record<string, string | number>>('getVersion'),
      get<{ identity: string }>('getIdentity'),
      get<string>('getGenesisHash'),
      get<Snapshot['validators']>('getVoteAccounts'),
    ]);
    // Without getEpochInfo, derive the same values from real slot and schedule data.
    let epoch = info;
    if (!epoch) {
      epoch = { absoluteSlot: slot, blockHeight: height, transactionCount: count };
      if (slot !== undefined && schedule && slot >= schedule.firstNormalSlot) {
        const offset = slot - schedule.firstNormalSlot;
        epoch.epoch = schedule.firstNormalEpoch + Math.floor(offset / schedule.slotsPerEpoch);
        epoch.slotIndex = offset % schedule.slotsPerEpoch;
        epoch.slotsInEpoch = schedule.slotsPerEpoch;
      }
    }
    // TPS fallback: change in the real transaction count between refreshes.
    let measured: number | undefined;
    if (count !== undefined && id === run.current) {
      const at = performance.now();
      const last = sample.current;
      if (last && count >= last.count) measured = (count - last.count) / ((at - last.at) / 1000);
      sample.current = { count, at };
    }
    active.current = false;
    if (id !== run.current) return; // endpoint changed mid-request
    setBusy(false);
    const p = perf?.[0];
    setData({ online: reached, latency: latency && Math.round(latency), health, epoch, genesis, validators,
      tps: p && p.samplePeriodSecs ? p.numTransactions / p.samplePeriodSecs : measured,
      version: ver && String(ver['solana-core'] ?? Object.values(ver)[0]), identity: ident?.identity });
    const entry: Log = { time: new Date().toLocaleTimeString(), ok: reached && !failed.length,
      text: !reached ? `Unreachable (${failed[0] ?? health})` : failed.length ? failed.join('; ') : `OK, ${Math.round(latency ?? 0)} ms, ${health}` };
    setLogs((l) => [entry, ...l].slice(0, 50));
  }, [url]);

  useEffect(() => {
    run.current++; active.current = false; setData(undefined); setLogs([]); blocked.current.clear(); sample.current = undefined;
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  return { data, logs, busy, refresh };
}
