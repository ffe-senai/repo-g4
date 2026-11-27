import { describe, expect, it } from 'vitest';
import { buildScanEvent } from '../src/events.js';
import { appendScan, emptyHistory, filterScans, loadHistory, saveHistory, stats, toCsv, withDetails } from '../src/history.js';

const scan = (code, quality, scannedAt) => buildScanEvent({ code, quality, scannedAt });

function feed(events) {
  return events.reduce((state, e) => appendScan(state, e).state, emptyHistory());
}

describe('appendScan', () => {
  it('nova linha quando o código da peça muda', () => {
    const s = feed([scan('PECA-1', 90, '2026-11-27T10:00:00Z'), scan('PECA-2', 70, '2026-11-27T10:00:10Z')]);
    expect(s.scans.map((x) => x.data.pieceId)).toEqual(['PECA-2', 'PECA-1']);
  });
  it('mesma peça parada na esteira não repete', () => {
    const s = feed([scan('PECA-1', 90), scan('PECA-1', 90), scan('PECA-1', 90)]);
    expect(s.scans).toHaveLength(1);
  });
  it('mesmo eventId não repete', () => {
    const e = scan('PECA-1', 90);
    const first = appendScan(emptyHistory(), e).state;
    const again = appendScan({ ...first, lastPieceBySource: {} }, e);
    expect(again.added).toBe(false);
    expect(again.reason).toBe('duplicate-event');
  });
  it('a mesma peça pode voltar depois de outra', () => {
    const s = feed([scan('PECA-1', 90), scan('PECA-2', 90), scan('PECA-1', 90)]);
    expect(s.scans).toHaveLength(3);
  });
  it('teste manual no meio do fluxo não duplica a peça da esteira', () => {
    const tel = (code) => buildScanEvent({ code, quality: 90, source: 'telemetria' });
    const s = feed([tel('PECA-147'), buildScanEvent({ code: 'PECA-8831', quality: 72, source: 'simulado' }), tel('PECA-147')]);
    expect(s.scans.map((x) => x.data.pieceId).sort()).toEqual(['PECA-147', 'PECA-8831']);
  });
  it('ordena por data/hora mesmo se chegar fora de ordem', () => {
    const s = feed([scan('B', 90, '2026-11-27T10:00:10Z'), scan('A', 90, '2026-11-27T10:00:00Z')]);
    expect(s.scans.map((x) => x.data.pieceId)).toEqual(['B', 'A']);
  });
});

describe('detalhes, filtros e contadores', () => {
  const s = feed([
    scan('PECA-1', 95, '2026-11-27T10:00:00Z'),
    scan('PECA-2', 60, '2026-11-27T10:00:12Z'),
    scan('PECA-3', undefined, '2026-11-27T10:00:20Z'),
  ]).scans;

  it('tempo de ciclo e destino', () => {
    const d = withDetails(s);
    expect(d[0]).toMatchObject({ cycleSeconds: 8, destination: 'Aguardando inspeção' });
    expect(d[1]).toMatchObject({ cycleSeconds: 12, destination: 'Refugo' });
    expect(d[2]).toMatchObject({ cycleSeconds: null, destination: 'Expedição' });
  });
  it('contadores', () => {
    expect(stats(s)).toEqual({ total: 3, approved: 1, rejected: 1, pending: 1, approvalRate: 50 });
    expect(stats([]).approvalRate).toBeNull();
  });
  it('filtro por resultado e busca por ID', () => {
    expect(filterScans(s, { result: 'REJECTED' }).map((x) => x.data.pieceId)).toEqual(['PECA-2']);
    expect(filterScans(s, { search: 'peca-3' })).toHaveLength(1);
  });
  it('CSV com cabeçalho e uma linha por peça', () => {
    const lines = toCsv(s).split('\n');
    expect(lines[0]).toMatch(/^data_hora;id_peca/);
    expect(lines).toHaveLength(4);
  });
});

describe('persistência', () => {
  it('salva e carrega', () => {
    const mem = new Map();
    const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
    const s = feed([scan('PECA-1', 90)]);
    saveHistory(s, storage);
    expect(loadHistory(storage).scans[0].data.pieceId).toBe('PECA-1');
  });
  it('storage quebrado não derruba o módulo', () => {
    const storage = { getItem: () => '{json ruim', setItem: () => { throw new Error('cota'); } };
    expect(loadHistory(storage)).toEqual(emptyHistory());
    expect(() => saveHistory(emptyHistory(), storage)).not.toThrow();
  });
});
