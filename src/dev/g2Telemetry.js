// SÓ para rodar o módulo fora do App Shell, na rede da bancada.
// Consulta o endpoint SOMENTE LEITURA do Grupo 2 no Node-RED
// (GET /api/g2/processo/telemetria) e repassa como `smart40:telemetria`.
// Não envia nenhum comando à máquina.

// Converte a resposta do G2 para o formato que o G4 entende.
// Retorna null quando não há dados recentes (o G4 então mostra STALE).
export function fromG2(payload) {
  if (!payload || payload.dadosValidos !== true || typeof payload.sinais !== 'object') return null;
  const s = payload.sinais;
  const emergencia = s.emergencia === true || s.emergenciaAtivada === true;
  const esteiraLigada = s.esteira1 === true || s.esteira2 === true;
  return {
    timestamp: payload.timestampConsulta ?? new Date().toISOString(),
    fonte: 'G2 - Node-RED (estação PROCESSO)',
    estadoGlobal: emergencia ? 'PARADA_EMERGENCIA' : esteiraLigada ? 'EM_EXECUCAO' : 'PARADO',
    // O endpoint do G2 não traz RFID: sem peça, nenhuma linha nova no histórico.
    esteira: { motorLigado: esteiraLigada, pecaAtual: null },
    sinais: s,
  };
}

export function startG2Polling(url = '/api/g2/processo/telemetria', intervalMs = 1000) {
  let stopped = false;
  let timer;

  const tick = async () => {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      // 503 = sem dados recentes: não repassa nada
      if (res.ok) {
        const telemetry = fromG2(await res.json());
        if (telemetry) window.dispatchEvent(new CustomEvent('smart40:telemetria', { detail: telemetry }));
      }
    } catch {
      /* Node-RED fora do ar ou fora da rede da bancada */
    }
    if (!stopped) timer = setTimeout(tick, intervalMs);
  };

  tick();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
