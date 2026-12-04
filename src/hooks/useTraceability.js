import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createSmart40Bus } from '../bus.js';
import { buildScanEvent, extractPiece, machineAlertFrom } from '../events.js';
import { appendScan, emptyHistory, loadHistory, saveHistory } from '../history.js';

// Sem telemetria por mais que isso, o dado é considerado vencido (STALE).
export const STALE_MS = 3000;
const MACHINE_ALERTS = ['ALARM', 'SAFETY_FAULT', 'EMERGENCY'];

// Ouve o bus do App Shell (@ffe-senai/smart40: piece-scanned, machine.telemetry, connection.state)
// e, no modo standalone, `smart40:telemetria` (simulador ou endpoint do G2).
// O módulo nunca abre WebSocket próprio dentro do Shell.
export function useTraceability(externalBus, { persist = true } = {}) {
  const smart40Bus = useMemo(() => createSmart40Bus(), []);
  const bus = externalBus ?? smart40Bus;

  const [history, setHistory] = useState(() => (persist ? loadHistory() : emptyHistory()));
  const historyRef = useRef(history);
  const [busConnection, setBusConnection] = useState(null);
  const [stationAlerts, setStationAlerts] = useState({});
  const [telemetryAlert, setTelemetryAlert] = useState(null);
  const [lastTelemetryAt, setLastTelemetryAt] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (persist) saveHistory(history);
  }, [history, persist]);

  // Usa uma ref para decidir na hora se a leitura entra (o formulário precisa da resposta).
  const addScan = useCallback((event) => {
    const outcome = appendScan(historyRef.current, event);
    if (outcome.added) {
      historyRef.current = outcome.state;
      setHistory(outcome.state);
    }
    return outcome;
  }, []);

  // Barramento do Shell (opcional)
  useEffect(
    () =>
      bus.subscribe((event) => {
        switch (event?.type) {
          case 'traceability.piece-scanned':
            addScan(event);
            break;
          case 'connection.state':
            setBusConnection(event.data);
            break;
          case 'machine.telemetry': {
            // Contrato 0.2.0: uma telemetria por estação (data.station). Guarda o alerta de cada uma.
            const m = event.data ?? {};
            const station = m.station ?? 'maquina';
            const alert = m.emergencyActive || m.status === 'EMERGENCY'
              ? 'EMERGENCY'
              : MACHINE_ALERTS.includes(m.status) ? m.status : null;
            setLastTelemetryAt(Date.now());
            setStationAlerts((prev) => (prev[station] === alert ? prev : { ...prev, [station]: alert }));
            break;
          }
          default:
        }
      }),
    [bus, addScan],
  );

  // Telemetria global distribuída pelo App Shell
  useEffect(() => {
    const onTelemetry = (e) => {
      try {
        setLastTelemetryAt(Date.now());
        setTelemetryAlert(machineAlertFrom(e.detail));
        const piece = extractPiece(e.detail);
        if (piece) addScan(buildScanEvent({ ...piece, source: 'telemetria' }));
      } catch (err) {
        // Payload inválido é descartado sem derrubar o Shell
        console.warn('[G4] telemetria ignorada:', err);
      }
    };
    window.addEventListener('smart40:telemetria', onTelemetry);
    return () => window.removeEventListener('smart40:telemetria', onTelemetry);
  }, [addScan]);

  // Relógio para detectar telemetria vencida
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  let connection = busConnection?.state ?? null;
  if (!connection) {
    if (!lastTelemetryAt) connection = 'WAITING';
    else connection = now - lastTelemetryAt > STALE_MS ? 'STALE' : 'CONNECTED';
  }

  // Leitura simulada (formulário de teste): registra e publica no barramento.
  const register = useCallback(
    (input) => {
      const code = input.code?.trim();
      if (!code) return { ok: false, invalid: true };
      const event = buildScanEvent({ ...input, code, source: 'simulado' });
      const { added, reason } = addScan(event);
      if (!added) return { ok: false, duplicate: reason === 'same-piece' };
      bus.publish(event);
      return { ok: true, event };
    },
    [bus, addScan],
  );

  const clear = useCallback(() => {
    historyRef.current = emptyHistory();
    setHistory(historyRef.current);
  }, []);

  return {
    scans: history.scans,
    machineAlert: busMachineAlertFrom(stationAlerts) ?? telemetryAlert,
    connection,
    lastTelemetryAt,
    register,
    clear,
  };
}

// Junta os alertas das estações num texto só (emergência tem prioridade).
export function busMachineAlertFrom(stationAlerts) {
  const entries = Object.entries(stationAlerts).filter(([, a]) => a);
  if (!entries.length) return null;
  const nome = (s) => (s === 'maquina' ? null : s);
  const emerg = entries.filter(([, a]) => a === 'EMERGENCY').map(([s]) => nome(s)).filter(Boolean);
  if (entries.some(([, a]) => a === 'EMERGENCY')) {
    return emerg.length ? `PARADA DE EMERGÊNCIA ATIVADA (${emerg.join(', ')})` : 'PARADA DE EMERGÊNCIA ATIVADA';
  }
  return entries.map(([s, a]) => (nome(s) ? `${s}: ${a}` : `Máquina em ${a}`)).join(' • ');
}
