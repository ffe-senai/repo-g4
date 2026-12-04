import { emit, on } from '@ffe-senai/smart40';

// Tipos do contrato que o G4 escuta no bus do App Shell.
export const LISTENED_TYPES = ['traceability.piece-scanned', 'machine.telemetry', 'connection.state'];

// Bus oficial da Estação SMART 4.0 (@ffe-senai/smart40): eventos `smart40:<type>` no window.
// É o mesmo bus que o App Shell e os outros módulos usam.
export function createSmart40Bus(types = LISTENED_TYPES) {
  return {
    subscribe(handler) {
      const offs = types.map((type) => on(type, handler));
      return () => offs.forEach((off) => off());
    },
    publish(event) {
      emit(event);
    },
  };
}

// Barramento só em memória (testes). Mesma forma: { subscribe(handler) => unsubscribe, publish(event) }
export function createLocalBus() {
  const handlers = new Set();
  return {
    subscribe(handler) {
      handlers.add(handler);
      return () => handlers.delete(handler);
    },
    publish(event) {
      handlers.forEach((h) => h(event));
    },
  };
}
