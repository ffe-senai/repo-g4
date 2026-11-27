import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Traceability from './Traceability.jsx';
import { startStandaloneTelemetry } from './dev/standaloneTelemetry.js';

// Modo standalone: se houver URL do simulador, conecta (ex.: ws://localhost:8080?token=aluno-token-grupo4).
// Também aceita ?ws=<url> na barra de endereço.
const wsUrl = new URLSearchParams(location.search).get('ws') || import.meta.env.VITE_WS_URL;
startStandaloneTelemetry(wsUrl);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Traceability />
  </StrictMode>,
);
