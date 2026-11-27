// SÓ para rodar o módulo sozinho (npm run dev / preview), sem o App Shell.
// Faz o papel do Shell: abre o WebSocket e repassa a telemetria como `smart40:telemetria`.
// Dentro do Shell este arquivo NÃO é usado — lá só o Grupo 1 abre conexão.
export function startStandaloneTelemetry(url) {
  if (!url) return () => {};
  let socket;
  let stopped = false;
  let attempt = 0;
  let timer;

  const connect = () => {
    socket = new WebSocket(url);
    socket.onopen = () => {
      attempt = 0;
      console.info('[G4 standalone] conectado ao simulador');
    };
    socket.onmessage = (e) => {
      try {
        window.dispatchEvent(new CustomEvent('smart40:telemetria', { detail: JSON.parse(e.data) }));
      } catch {
        /* mensagem que não é JSON: ignora */
      }
    };
    socket.onclose = () => {
      if (stopped) return;
      const wait = Math.min(1000 * 2 ** attempt++, 30000); // backoff exponencial
      timer = setTimeout(connect, wait);
    };
  };

  connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    socket?.close();
  };
}
