import { useEffect, useState } from 'react';
import './traceability.css';
import ManualForm from './components/ManualForm.jsx';
import HistoryTable from './components/HistoryTable.jsx';
import InspectionIndicator from './components/InspectionIndicator.jsx';
import StatsBar from './components/StatsBar.jsx';
import { useTraceability } from './hooks/useTraceability.js';

const CONNECTION = {
  CONNECTED: { label: 'Recebendo telemetria', dot: 'ok' },
  CONNECTING: { label: 'Conectando…', dot: 'warn' },
  WAITING: { label: 'Aguardando telemetria do Shell', dot: 'warn' },
  DISCONNECTED: { label: 'Desconectado', dot: 'bad' },
  STALE: { label: 'Telemetria parada (STALE)', dot: 'bad' },
};

/**
 * Módulo G4 (exposto via Module Federation como `smart40_g4/Traceability`).
 * Lê a tag RFID da telemetria global `smart40:telemetria` (esteira.pecaAtual ou ultimaPecaLida).
 * Prop `bus` (opcional): { subscribe(handler) => unsubscribe, publish(event) }.
 * Prop `persist` (opcional, padrão true): guarda o histórico no navegador.
 */
export default function Traceability({ bus, persist = true }) {
  const { scans, connection, lastTelemetryAt, machineAlert, register, clear } = useTraceability(bus, { persist });
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  function handleRegister(input) {
    const r = register(input);
    const code = input.code?.trim();
    if (r.ok) {
      const { result, quality } = r.event.data;
      setNotice({ ok: true, text: `Peça ${code} registrada: ${result === 'APPROVED' ? 'APROVADA' : 'REJEITADA'} (${quality}%)` });
    } else {
      setNotice({
        ok: false,
        text: r.invalid ? 'Informe a tag da peça' : `Peça ${code} é a mesma da última leitura (ignorada)`,
      });
    }
    return r;
  }

  const conn = CONNECTION[connection] ?? CONNECTION.WAITING;

  return (
    <div className="g4">
      <header className="g4-header">
        <div>
          <h1 className="g4-title">Estação de Rastreabilidade & Qualidade</h1>
          <p className="g4-sub">Grupo 4 • Leitura RFID, lote e inspeção</p>
        </div>
        <div className="g4-conn" title={lastTelemetryAt ? `Última telemetria: ${new Date(lastTelemetryAt).toLocaleTimeString('pt-BR')}` : undefined}>
          <span className={`g4-dot g4-dot--${conn.dot}`} />
          {conn.label}
        </div>
      </header>

      {machineAlert && (
        <div className="g4-banner g4-banner--alert" role="alert">
          {machineAlert}
        </div>
      )}
      {notice && (
        <div role="status" className={`g4-banner ${notice.ok ? 'g4-banner--ok' : 'g4-banner--warn'}`}>
          {notice.text}
        </div>
      )}

      <StatsBar scans={scans} />

      <main className="g4-grid">
        <section className="g4-col">
          <InspectionIndicator last={scans[0]} />
          <ManualForm onSubmit={handleRegister} />
          <p className="g4-sim">Modo simulação: este módulo só lê dados. Nenhum comando é enviado ao CLP, robô ou planta.</p>
        </section>
        <section className="g4-col">
          <HistoryTable scans={scans} onClear={clear} />
        </section>
      </main>
    </div>
  );
}
