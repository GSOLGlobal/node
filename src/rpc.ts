export const PRESETS: Record<string, string> = {
  Mainnet: 'https://solanaclassic.io/rpc',
  Devnet: 'https://solanaclassic.io/_network/api/rpc',
  ...(import.meta.env.DEV ? { 'Mainnet (dev proxy)': '/rpc-mainnet', 'Devnet (dev proxy)': '/rpc-devnet' } : {}),
};
export class RpcError extends Error {
  constructor(message: string, public code?: number, public data?: { numSlotsBehind?: number }) { super(message); }
}
export async function rpc<T>(url: string, method: string, params: unknown[] = []): Promise<T> {
  const res = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(10000),
  });
  const json = await res.json().catch(() => null);
  if (json?.error) throw new RpcError(json.error.message, json.error.code, json.error.data);
  if (!res.ok || !json || !('result' in json)) throw new RpcError(`HTTP ${res.status}: invalid RPC response`);
  return json.result as T;
}
