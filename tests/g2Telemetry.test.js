import { describe, expect, it } from 'vitest';
import { fromG2 } from '../src/dev/g2Telemetry.js';
import { extractPiece, machineAlertFrom } from '../src/events.js';

const base = (sinais) => ({ status: 'leitura_parcial', estacao: 'PROCESSO', timestampConsulta: '2026-12-04T22:47:31.161Z', dadosValidos: true, sinais });

describe('endpoint do Grupo 2', () => {
  it('máquina rodando', () => {
    const t = fromG2(base({ esteira1: true, esteira2: true, emergencia: false }));
    expect(t.estadoGlobal).toBe('EM_EXECUCAO');
    expect(machineAlertFrom(t)).toBeNull();
    expect(extractPiece(t)).toBeNull(); // sem RFID, nenhuma peça
  });
  it('emergência vira alerta', () => {
    expect(machineAlertFrom(fromG2(base({ emergenciaAtivada: true })))).toMatch(/EMERGÊNCIA/);
  });
  it('sem dados recentes não repassa nada', () => {
    expect(fromG2({ status: 'sem_dados_recentes', dadosValidos: false, sinais: {} })).toBeNull();
    expect(fromG2(null)).toBeNull();
  });
});
