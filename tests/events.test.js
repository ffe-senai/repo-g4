import { describe, expect, it } from 'vitest';
import { buildScanEvent, extractPiece, machineAlertFrom, resultFromQuality } from '../src/events.js';

describe('regra de qualidade (>= 80 aprova)', () => {
  it('aprova no limite e rejeita abaixo', () => {
    expect(resultFromQuality(80)).toBe('APPROVED');
    expect(resultFromQuality(79.9)).toBe('REJECTED');
    expect(resultFromQuality(100)).toBe('APPROVED');
  });
  it('sem qualidade fica PENDING (ausência não é zero)', () => {
    expect(resultFromQuality(undefined)).toBe('PENDING');
    expect(resultFromQuality('')).toBe('PENDING');
    expect(resultFromQuality('abc')).toBe('PENDING');
    expect(resultFromQuality(150)).toBe('PENDING');
  });
  it('sem qualidade usa o status já inspecionado', () => {
    expect(resultFromQuality(undefined, 'REJEITADA')).toBe('REJECTED');
  });
  it('a qualidade vale mais que o status do simulador', () => {
    // o simulador pode marcar 82% como REJEITADA; a regra do professor aprova
    expect(resultFromQuality(82, 'REJEITADA')).toBe('APPROVED');
  });
});

describe('buildScanEvent', () => {
  it('monta evento do contrato v0.1 com motivo na rejeição', () => {
    const e = buildScanEvent({ code: 'PECA-8831', quality: 72.44, lotId: 'L1' });
    expect(e.type).toBe('traceability.piece-scanned');
    expect(e.schemaVersion).toBe('0.1.0');
    expect(e.data).toMatchObject({ pieceId: 'PECA-8831', result: 'REJECTED', quality: 72.4, lotId: 'L1' });
    expect(e.data.reason).toMatch(/abaixo do mínimo de 80%/);
  });
  it('aprovada não tem motivo', () => {
    expect(buildScanEvent({ code: 'X', quality: 95 }).data.reason).toBeUndefined();
  });
});

describe('extractPiece — formatos de telemetria do projeto', () => {
  it('simulador oficial (ultimaPecaLida)', () => {
    const p = extractPiece({
      timestamp: '2026-11-27T10:00:05Z',
      ultimaPecaLida: {
        idPeca: 'PECA-143',
        codigoLote: 'LOTE-2026-A9',
        timestampLeitura: '2026-11-27T10:00:00Z',
        qualidadeSuperficie: 72.4,
        statusInspecao: 'REJEITADA',
      },
    });
    expect(p).toEqual({
      code: 'PECA-143',
      lotId: 'LOTE-2026-A9',
      quality: 72.4,
      status: 'REJEITADA',
      scannedAt: '2026-11-27T10:00:00Z',
    });
  });
  it('contrato-global / agente RFID (esteira.pecaAtual texto)', () => {
    const p = extractPiece({ timestamp: '2026-11-27T10:00:00Z', esteira: { motorLigado: true, pecaAtual: 'E2801160' } });
    expect(p.code).toBe('E2801160');
    expect(p.quality).toBeUndefined();
    expect(p.scannedAt).toBe('2026-11-27T10:00:00Z');
  });
  it('esteira com qualidade separada', () => {
    expect(extractPiece({ esteira: { pecaAtual: 'PECA-1', qualidade: 91 } }).quality).toBe(91);
  });
  it('esteira vazia cai para ultimaPecaLida', () => {
    expect(extractPiece({ esteira: { pecaAtual: null }, ultimaPecaLida: { idPeca: 'PECA-9' } }).code).toBe('PECA-9');
  });
  it('payload inválido não quebra', () => {
    expect(extractPiece(null)).toBeNull();
    expect(extractPiece('texto')).toBeNull();
    expect(extractPiece({ esteira: { pecaAtual: '' } })).toBeNull();
    expect(extractPiece({ ultimaPecaLida: { idPeca: { x: 1 } } })).toBeNull();
  });
});

describe('alerta de máquina', () => {
  it('simulador em emergência', () => {
    expect(machineAlertFrom({ estadoGlobal: 'PARADA_EMERGENCIA' })).toMatch(/EMERGÊNCIA/);
  });
  it('estação em EMERGENCIA no contrato-global', () => {
    expect(machineAlertFrom({ estacoes: { montagem: { status: 'EMERGENCIA', magazine: 0 } } })).toMatch(/montagem/);
  });
  it('operação normal', () => {
    expect(machineAlertFrom({ estadoGlobal: 'EM_EXECUCAO' })).toBeNull();
  });
});
