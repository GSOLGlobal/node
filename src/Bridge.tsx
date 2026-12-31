import { useEffect, useState } from 'react';
import { PRESETS, rpc } from './rpc';

// Public identifiers from packages/config/src/bridge.ts in the official repository.
const CLASSIC_PROGRAM = '8hdupv9KSkH1kLLeaUGPRMVrANnva9BGHY7RBxU4pPg7';
const IDS = [
  ['Bridge ID', '8nfaLjomTj1YqqN8cx7uuxWZG8bC8mwiqM1DwchFRjRD'],
  ['Program on Solana', 'ER7JZoX3nuP72N5UUxz9ngnvzBkhgAcBEzY2TJZx89zh'],
  ['Program on Solana Classic', CLASSIC_PROGRAM],
  ['SOLC mint on Solana', '9Dhqtqn6CbMobNBcEZVDD6MUNJjsxdx4RNrtKWAUSoLC'],
];
const REPO = 'https://github.com/solanaclassic-fndn/solana-classic/tree/main/bridge/program';

export default function Bridge() {
  const [status, setStatus] = useState('Checking');

  useEffect(() => {
    let live = true;
    rpc<{ value: { executable: boolean } | null }>(PRESETS.Mainnet, 'getAccountInfo', [CLASSIC_PROGRAM, { encoding: 'base64' }])
      .then((r) => { if (live) setStatus(r.value?.executable ? 'Deployed and executable' : 'Program not found'); })
      .catch((e: Error) => { if (live) setStatus(`Could not check (${e.message})`); });
    return () => { live = false; };
  }, []);

  return (
    <main className="space-y-3">
      <div className="card">
        <h2 className="font-head">SOLC bridge program</h2>
        <p className="text-sm text-slate-400">Classic mainnet, checked live</p>
        <p className="font-head text-xl" role="status">{status}</p>
        <p className="text-sm text-slate-400">Being deployed does not mean deposits or returns are open.</p>
      </div>
      <div className="card space-y-2 text-sm">
        <h2 className="font-head">Bridge SOLC</h2>
        <p>Deposits and returns are handled on the official site. Check that the address bar shows solanaclassic.io before connecting your wallet.</p>
        <a className="btn inline-block" href="https://solanaclassic.io/bridge" target="_blank" rel="noopener noreferrer">Open official bridge</a>
      </div>
      <dl className="card space-y-3 text-sm">
        {IDS.map(([name, id]) => <div key={id}><dt className="text-slate-400">{name}</dt><dd className="break-all">{id}</dd></div>)}
      </dl>
      <div className="card space-y-2 text-sm">
        <h2 className="font-head">How it works</h2>
        <p>Route between SOLC on Solana and Solana Classic at a 1:1 rate (token uses 6 decimals).</p>
        <p>Program actions include Initialize, Deposit, Claim, SetPause and Bootstrap. The program supports pausing new locks and settlement.</p>
        <p>This tab is read-only. It never sends a transaction or moves funds.</p>
        <a className="btn inline-block" href={REPO} target="_blank" rel="noopener noreferrer">View source</a>
      </div>
    </main>
  );
}
