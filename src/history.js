// Regras do histórico (funções puras, testadas em tests/history.test.js).

export const MAX_HISTORY = 500;
export const STORAGE_KEY = 'smart40:g4:historico';

const byDateDesc = (a, b) => new Date(b.data.scannedAt) - new Date(a.data.scannedAt);

export const emptyHistory = () => ({ scans: [], seenEventIds: [], lastPieceBySource: {} });

// Adiciona uma leitura. Não registra quando:
//  - o eventId já foi visto (mesmo evento repetido)
//  - a peça é a mesma da leitura anterior DA MESMA ORIGEM (peça parada na esteira)
// A última peça é guardada por origem para que um teste manual no meio do fluxo
// não faça a peça que está na esteira ser registrada de novo.
export function appendScan(state, event) {
  const { eventId, data, source = 'desconhecida' } = event ?? {};
  if (!eventId || !data?.pieceId) return { state, added: false, reason: 'invalid' };
  if (state.seenEventIds.includes(eventId)) return { state, added: false, reason: 'duplicate-event' };
  if (data.pieceId === state.lastPieceBySource[source]) return { state, added: false, reason: 'same-piece' };

  const scans = [event, ...state.scans].sort(byDateDesc).slice(0, MAX_HISTORY);
  const seenEventIds = [eventId, ...state.seenEventIds].slice(0, MAX_HISTORY * 2);
  const lastPieceBySource = { ...state.lastPieceBySource, [source]: data.pieceId };
  return { state: { scans, seenEventIds, lastPieceBySource }, added: true };
}

// Tempo de ciclo = intervalo desde a peça anterior (em segundos).
// Destino = para onde a peça segue depois da inspeção (regra derivada do resultado).
const DESTINATIONS = { APPROVED: 'Expedição', REJECTED: 'Refugo', PENDING: 'Aguardando inspeção' };

export function withDetails(scans) {
  return scans.map((scan, i) => {
    const previous = scans[i + 1];
    const cycleSeconds = previous
      ? (new Date(scan.data.scannedAt) - new Date(previous.data.scannedAt)) / 1000
      : null;
    return {
      ...scan,
      cycleSeconds: cycleSeconds !== null && cycleSeconds >= 0 ? Number(cycleSeconds.toFixed(1)) : null,
      destination: DESTINATIONS[scan.data.result] ?? DESTINATIONS.PENDING,
    };
  });
}

export function stats(scans) {
  const approved = scans.filter((s) => s.data.result === 'APPROVED').length;
  const rejected = scans.filter((s) => s.data.result === 'REJECTED').length;
  const pending = scans.length - approved - rejected;
  const inspected = approved + rejected;
  return {
    total: scans.length,
    approved,
    rejected,
    pending,
    approvalRate: inspected ? Number(((approved / inspected) * 100).toFixed(1)) : null,
  };
}

export function filterScans(scans, { result = 'ALL', search = '' } = {}) {
  const term = search.trim().toLowerCase();
  return scans.filter(
    (s) =>
      (result === 'ALL' || s.data.result === result) &&
      (!term ||
        s.data.pieceId.toLowerCase().includes(term) ||
        (s.data.lotId ?? '').toLowerCase().includes(term)),
  );
}

const csvCell = (v) => {
  const text = v === undefined || v === null ? '' : String(v);
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function toCsv(scans) {
  const header = ['data_hora', 'id_peca', 'lote', 'qualidade', 'resultado', 'motivo', 'tempo_ciclo_s', 'destino', 'origem'];
  const rows = withDetails(scans).map((s) => [
    s.data.scannedAt,
    s.data.pieceId,
    s.data.lotId,
    s.data.quality,
    s.data.result,
    s.data.reason,
    s.cycleSeconds,
    s.destination,
    s.source,
  ]);
  return [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\n');
}

// Persistência no navegador. Falhas (modo privado, cota) não quebram o módulo.
export function loadHistory(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null');
    if (!saved || !Array.isArray(saved.scans)) return emptyHistory();
    return { scans: saved.scans, seenEventIds: saved.seenEventIds ?? [], lastPieceBySource: saved.lastPieceBySource ?? {} };
  } catch {
    return emptyHistory();
  }
}

export function saveHistory(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* sem persistência: o histórico continua em memória */
  }
}
