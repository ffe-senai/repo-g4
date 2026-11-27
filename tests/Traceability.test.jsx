import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Traceability from '../src/Traceability.jsx';
import { createLocalBus } from '../src/bus.js';

const telemetria = (detail) =>
  act(() => {
    window.dispatchEvent(new CustomEvent('smart40:telemetria', { detail }));
  });

const mockPayload = (idPeca, qualidadeSuperficie, extra = {}) => ({
  timestamp: new Date().toISOString(),
  estadoGlobal: 'EM_EXECUCAO',
  ultimaPecaLida: { idPeca, codigoLote: 'LOTE-2026-A9', timestampLeitura: new Date().toISOString(), qualidadeSuperficie },
  ...extra,
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('<Traceability />', () => {
  it('registra peças da telemetria sem duplicar e mostra o resultado', () => {
    render(<Traceability persist={false} />);
    telemetria(mockPayload('PECA-143', 97.1));
    telemetria(mockPayload('PECA-143', 97.1)); // mesma peça, 500 ms depois
    telemetria(mockPayload('PECA-144', 71.2));

    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(3); // cabeçalho + 2 peças
    expect(rows[1].textContent).toContain('PECA-144');
    expect(rows[1].textContent).toContain('REJEITADA');
    expect(rows[2].textContent).toContain('APROVADA');
    expect(screen.getByText('Recebendo telemetria')).toBeTruthy();
  });

  it('mostra alerta de emergência vindo da telemetria', () => {
    render(<Traceability persist={false} />);
    telemetria(mockPayload('PECA-1', 90, { estadoGlobal: 'PARADA_EMERGENCIA' }));
    expect(screen.getByRole('alert').textContent).toMatch(/PARADA DE EMERGÊNCIA/);
  });

  it('marca STALE quando a telemetria para', () => {
    vi.useFakeTimers();
    render(<Traceability persist={false} />);
    telemetria(mockPayload('PECA-1', 90));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByText(/STALE/)).toBeTruthy();
  });

  it('leitura simulada publica no barramento do Shell', () => {
    const bus = createLocalBus();
    const recebidos = [];
    bus.subscribe((e) => recebidos.push(e));
    render(<Traceability bus={bus} persist={false} />);

    fireEvent.change(screen.getByLabelText(/Tag RFID/), { target: { value: 'PECA-8831' } });
    fireEvent.change(screen.getByLabelText(/Qualidade/), { target: { value: '79' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar leitura' }));

    expect(recebidos).toHaveLength(1);
    expect(recebidos[0].data).toMatchObject({ pieceId: 'PECA-8831', result: 'REJECTED', quality: 79 });
  });
});
