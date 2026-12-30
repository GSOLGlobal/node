# SOLC Simple Node

## Lokal (Node.js 18+)
    npm install
    npm run dev

## Deploy ke GitHub Pages
1. Buat repository, lalu push isi folder ini ke branch `main`:

       git init && git add . && git commit -m "SOLC Simple Node"
       git branch -M main
       git remote add origin https://github.com/USERNAME/solc-simple-node.git
       git push -u origin main

2. Di repo: Settings > Pages > Source: **GitHub Actions**.
3. Tab Actions > "Deploy to GitHub Pages" > Run workflow (atau push lagi).
4. Situs: https://USERNAME.github.io/solc-simple-node/

## Jika status Offline (CORS)
GitHub Pages hanya hosting statis, jadi proxy Vite tidak tersedia.
1. Cloudflare > Workers > buat Worker, tempel `worker/rpc-proxy.js`, Deploy.
2. Di GitHub: Settings > Secrets and variables > Actions > Variables, buat `VITE_RPC_URL` berisi URL Worker (devnet: tambahkan `/devnet`).
3. Jalankan ulang workflow. Jika browser pernah menyimpan endpoint lain, ubah di tab Settings.
