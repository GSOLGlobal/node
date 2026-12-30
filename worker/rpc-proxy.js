// Cloudflare Worker: CORS proxy, only for the read methods this app uses.
const ALLOWED_ORIGIN = '*'; // set to https://USERNAME.github.io after deploying
const METHODS = new Set(['getHealth','getEpochInfo','getSlot','getRecentPerformanceSamples','getVersion','getIdentity','getGenesisHash','getVoteAccounts']);
const cors = { 'Access-Control-Allow-Origin': ALLOWED_ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return new Response('POST only', { status: 405, headers: cors });
    const body = await request.text();
    let method;
    try { method = JSON.parse(body).method; } catch { /* rejected below */ }
    if (!METHODS.has(method)) return new Response('Method not allowed', { status: 403, headers: cors });
    const path = new URL(request.url).pathname === '/devnet' ? '/_network/api/rpc' : '/rpc';
    const res = await fetch('https://solanaclassic.io' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    return new Response(res.body, { status: res.status, headers: { ...cors, 'Content-Type': 'application/json' } });
  },
};
