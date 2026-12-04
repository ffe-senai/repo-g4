import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createEvent, emit, on } from '@ffe-senai/smart40';
import Traceability from '../src/Traceability.jsx';

// Integração com o App Shell: o G4 usa o bus oficial (@ffe-senai/smart40), sem prop `bus`.
const telemetry = (station, extra = {}) =>
  createEvent(
    'machine.telemetry',
    { station, status: 'RUNNING', mode: 'AUTOMATIC', emergencyActive: false, safetyInterlockOk: true, alarmCodes: [], ...extra },
    'gateway',
  );

afterEach(cleanup);

describe('G4 no bus do App Shell (@ffe-senai/smart40)', () => {
  it('registra traceability.piece-scanned publicado por outro módulo', () => {
    render(<Traceability persist={false} />);
    act(() =>
      emit(createEvent('traceability.piece-scanned', {
        pieceId: 'RFID-77', code: 'RFID-77', scannedAt: new Date().toISOString(), result: 'APPROVED',
      })),
    );
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(rows[1].textContent).toContain('RFID-77');
  });

  it('mostra emergência de uma estação e não some com a telemetria normal de outra', () => {
    render(<Traceability persist={false} />);
    act(() => emit(telemetry('montagem', { status: 'EMERGENCY', emergencyActive: true })));
    act(() => emit(telemetry('estoque')));
    expect(screen.getByRole('alert').textContent).toMatch(/EMERGÊNCIA.*montagem/);
    expect(screen.getByText('Recebendo telemetria')).toBeTruthy();
    act(() => emit(telemetry('montagem')));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('usa o connection.state do Shell', () => {
    render(<Traceability persist={false} />);
    act(() => emit(createEvent('connection.state', { state: 'DISCONNECTED' })));
    expect(screen.getByText('Desconectado')).toBeTruthy();
  });

  it('leitura simulada é publicada no bus para os outros módulos', () => {
    const recebidos = [];
    const off = on('traceability.piece-scanned', (e) => recebidos.push(e));
    render(<Traceability persist={false} />);
    fireEvent.change(screen.getByLabelText(/Tag RFID/), { target: { value: 'PECA-9' } });
    fireEvent.change(screen.getByLabelText(/Qualidade/), { target: { value: '95' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar leitura' }));
    off();
    expect(recebidos).toHaveLength(1);
    expect(recebidos[0].data).toMatchObject({ pieceId: 'PECA-9', result: 'APPROVED' });
    expect(screen.getAllByRole('row')).toHaveLength(2); // o eco do próprio evento não duplica
  });
});
