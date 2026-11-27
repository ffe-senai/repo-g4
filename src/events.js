import { SCHEMA_VERSION } from './contract/contrato-smart40-v0_1.ts';

// Regra do professor: qualidade >= 80 aprova, abaixo disso rejeita.
export const QUALITY_THRESHOLD = 80;

const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `evt-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const toQuality = (q) => {
  if (q === null || q === undefined || q === '') return NaN;
  const n = Number(q);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : NaN;
};

// Status que o simulador oficial já manda (usado só quando não há qualidade).
const STATUS_TO_RESULT = {
  APROVADA: 'APPROVED',
  APPROVED: 'APPROVED',
  REJEITADA: 'REJECTED',
  REJECTED: 'REJECTED',
};

export function resultFromQuality(quality, fallbackStatus) {
  const q = toQuality(quality);
  if (Number.isFinite(q)) return q >= QUALITY_THRESHOLD ? 'APPROVED' : 'REJECTED';
  return STATUS_TO_RESULT[String(fallbackStatus ?? '').toUpperCase()] ?? 'PENDING';
}

// REJECTED sempre leva motivo (aceite da Sprint 1).
export function reasonFor(result, quality) {
  if (result !== 'REJECTED') return undefined;
  const q = toQuality(quality);
  return Number.isFinite(q)
    ? `Qualidade ${q}% abaixo do mínimo de ${QUALITY_THRESHOLD}%`
    : 'Rejeitada pela inspeção (qualidade não informada)';
}

function toIso(value) {
  const d = value ? new Date(value) : new Date();
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

// Monta um TraceabilityScanEvent (contrato v0.1.0). O ID da peça é a tag RFID lida.
// `quality` (0-100) é campo extra; o `result` sai da regra acima.
export function buildScanEvent({ code, lotId, quality, status, scannedAt, source = 'mock' }) {
  const when = toIso(scannedAt);
  const q = toQuality(quality);
  const result = resultFromQuality(q, status);
  return {
    schemaVersion: SCHEMA_VERSION,
    eventId: newId(),
    type: 'traceability.piece-scanned',
    timestamp: new Date().toISOString(),
    source,
    data: {
      pieceId: code,
      code,
      lotId: lotId || undefined,
      scannedAt: when,
      result,
      reason: reasonFor(result, q),
      quality: Number.isFinite(q) ? Number(q.toFixed(1)) : undefined,
    },
  };
}

const first = (...values) => values.find((v) => v !== undefined && v !== null && v !== '');

// Normaliza uma peça vinda da telemetria. Aceita os nomes dos três formatos do projeto:
// - simulador oficial (ultimaPecaLida): idPeca, codigoLote, qualidadeSuperficie, statusInspecao, timestampLeitura
// - contrato-global / agente RFID (esteira.pecaAtual): texto com a tag
// - contrato v0.1 (traceability.piece-scanned): pieceId, code, lotId, scannedAt
export function normalizePiece(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const code = first(raw.idPeca, raw.id, raw.rfidTag, raw.tag, raw.codigo, raw.pieceId, raw.code);
  if (code === undefined || typeof code === 'object' || String(code).trim() === '') return null;
  return {
    code: String(code).trim(),
    quality: first(raw.qualidade, raw.qualidadeSuperficie, raw.quality),
    status: first(raw.statusInspecao, raw.status, raw.result),
    lotId: first(raw.lote, raw.codigoLote, raw.lotId),
    scannedAt: first(raw.timestampLeitura, raw.dataHora, raw.scannedAt, raw.timestamp),
  };
}

// Extrai a peça lida de um pacote de telemetria (detail do evento `smart40:telemetria`).
// Prioridade: esteira.pecaAtual (tag RFID enviada pelo agente da bancada) e depois ultimaPecaLida (simulador).
export function extractPiece(telemetry) {
  if (!telemetry || typeof telemetry !== 'object') return null;
  const esteira = telemetry.esteira && typeof telemetry.esteira === 'object' ? telemetry.esteira : {};
  const atual = esteira.pecaAtual ?? telemetry.pecaAtual;

  let raw = null;
  if (atual !== undefined && atual !== null && atual !== '') {
    raw = typeof atual === 'object' ? atual : { id: atual };
  } else if (telemetry.ultimaPecaLida && typeof telemetry.ultimaPecaLida === 'object') {
    raw = telemetry.ultimaPecaLida;
  }
  if (!raw) return null;

  const piece = normalizePiece(raw);
  if (!piece) return null;
  return {
    ...piece,
    quality: first(piece.quality, esteira.qualidade, esteira.qualidadePeca, telemetry.qualidade),
    lotId: first(piece.lotId, esteira.lote),
    scannedAt: first(piece.scannedAt, telemetry.timestamp),
  };
}

// Lê o estado da máquina nos formatos do simulador e do contrato-global.
// Retorna null quando está tudo normal, ou um texto de alerta.
export function machineAlertFrom(telemetry) {
  if (!telemetry || typeof telemetry !== 'object') return null;
  if (telemetry.estadoGlobal === 'PARADA_EMERGENCIA') return 'PARADA DE EMERGÊNCIA ATIVADA';
  const estacoes = telemetry.estacoes && typeof telemetry.estacoes === 'object' ? telemetry.estacoes : {};
  const emEmergencia = Object.entries(estacoes)
    .filter(([, e]) => e?.status === 'EMERGENCIA')
    .map(([nome]) => nome);
  if (emEmergencia.length) return `PARADA DE EMERGÊNCIA ATIVADA (${emEmergencia.join(', ')})`;
  return null;
}
