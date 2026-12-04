import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Traceability from './Traceability.jsx';
import { startStandaloneTelemetry } from './dev/standaloneTelemetry.js';
import { startG2Polling } from './dev/g2Telemetry.js';

// Modo standalone (fora do App Shell). Escolha a fonte pela URL:
//   ?fonte=g2  -> máquina real, via endpoint do Grupo 2 no Node-RED (precisa estar na rede da bancada)
//   ?ws=<url>  -> WebSocket (ex.: simulador ws://localhost:8080?token=aluno-token-grupo4)
const params = new URLSearchParams(location.search);
if (params.get('fonte') === 'g2') {
  startG2Polling();
} else {
  startStandaloneTelemetry(params.get('ws') || import.meta.env.VITE_WS_URL);
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Traceability />
  </StrictMode>,
);
