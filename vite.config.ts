import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const proxy = {
  '/rpc-mainnet': { target: 'https://solanaclassic.io', changeOrigin: true, rewrite: () => '/rpc' },
  '/rpc-devnet': { target: 'https://solanaclassic.io', changeOrigin: true, rewrite: () => '/_network/api/rpc' },
};
export default defineConfig({ base: './', plugins: [react()], server: { proxy }, preview: { proxy } });
