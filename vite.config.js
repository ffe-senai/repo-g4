import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { federation } from '@module-federation/vite';

// Node-RED da bancada (endpoint somente leitura do Grupo 2). Troque com a variável NODE_RED_URL se mudar.
const NODE_RED_URL = process.env.NODE_RED_URL || 'http://192.168.150.200:1880';
// O proxy evita o bloqueio de CORS do navegador ao consultar o Node-RED (só no modo standalone).
const proxy = { '/api/g2': { target: NODE_RED_URL, changeOrigin: true } };

// Remote do Módulo G4 (Rastreabilidade) no padrão do App Shell (guia v0.10):
//  - name "smart40" e expose "." -> ModuleBridge (bridge-react/v19)
//  - sem `shared`: o módulo roda com o próprio React, isolado pelo bridge
//  - base "./": assets carregam do domínio do módulo
// Local: no app-shell/.env, G4_ENTRY="http://localhost:8083/remoteEntry.js"
export default defineConfig({
  base: './',
  plugins: [
    react(),
    federation({
      name: 'smart40',
      filename: 'remoteEntry.js',
      exposes: { '.': './src/ModuleBridge.jsx' },
      dts: false,
    }),
  ],
  server: { port: 8083, strictPort: true, origin: 'http://localhost:8083', cors: true, proxy },
  preview: { port: 8083, strictPort: true, cors: true, proxy },
  build: { target: 'chrome89' },
});
