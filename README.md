# 🏭 SMART 4.0 – Módulo G4: Rastreabilidade (RFID)

Módulo do **Grupo 4** da Estação SMART 4.0. É o inspetor de qualidade da esteira: acompanha a **tag RFID** das peças que passam, registra cada uma no histórico e mostra se foi **aprovada** ou **rejeitada**. Funciona como **remote de Module Federation**, carregado pelo App Shell do Grupo 1.

> ⚠️ Modo **simulação/leitura**. O módulo não envia nenhum comando ao CLP, ao robô ou à planta.

---

## 📚 Regras do módulo (Sprint 2)

* Nova linha no histórico **sempre que o código da peça mudar** (ex.: `PECA-8831`)
* Etiqueta **verde APROVADA** se qualidade **≥ 80%**, **vermelha REJEITADA** se **< 80%**
* **Filtro por ID da peça**: a mesma peça parada na esteira não é registrada várias vezes seguidas
* Histórico **ordenado por data/hora** (mais recentes primeiro)
* **REJEITADA sempre mostra o motivo**; sem qualidade a peça fica **PENDENTE** (ausência não é zero)

---

## 🗺️ Funcionalidades

* 📡 **Leitura RFID pela telemetria:** escuta `smart40:telemetria` (o App Shell abre o WebSocket; o G4 só escuta)
* 🚦 **Indicador de inspeção** com a última peça, qualidade e motivo
* 📊 **Contadores:** lidas, aprovadas, rejeitadas, pendentes e % de aprovação
* 📋 **Histórico:** data/hora, ID RFID, lote, qualidade, resultado, **tempo de ciclo**, **destino** e origem
* 🔎 **Filtros** por resultado e busca por ID/lote, **exportação CSV** e botão limpar
* 💾 **Histórico salvo no navegador** (sobrevive ao F5)
* 🔌 **Estado da conexão:** aguardando, recebendo ou **STALE** (sem telemetria há mais de 3 s)
* 🚨 **Alerta de PARADA DE EMERGÊNCIA** vindo da telemetria
* 🧪 **Simulador de leitura** para testar sem máquina e sem leitor RFID

---

## 📡 Dados que o G4 lê

O módulo aceita os três formatos que existem no projeto:

| Origem | Campo da peça | Qualidade | Lote / hora |
| --- | --- | --- | --- |
| Agente da bancada / `contrato-global.ts` | `esteira.pecaAtual` (tag RFID) | `esteira.qualidade` (se existir) | `timestamp` |
| Simulador `mock_server_smart40.js` | `ultimaPecaLida.idPeca` | `qualidadeSuperficie` | `codigoLote` / `timestampLeitura` |
| Contrato v0.1 (barramento) | `traceability.piece-scanned` → `pieceId` | `quality` | `lotId` / `scannedAt` |

* **Prioridade:** `esteira.pecaAtual` (RFID real) e, se vazio, `ultimaPecaLida`
* **Resultado:** sempre pela regra dos 80%. Sem qualidade, usa o `statusInspecao` que vier; sem nenhum dos dois, **PENDENTE**
* **Destino** (regra derivada): APROVADA → Expedição, REJEITADA → Refugo
* **Tempo de ciclo:** intervalo entre a peça e a anterior
* **Publica no bus do App Shell** (`@ffe-senai/smart40`): `traceability.piece-scanned` a cada leitura simulada

### Proposta para o contrato v1.1 (levar ao Grupo 1)

O `contrato-global.ts` só tem `esteira.pecaAtual: string | null`, sem qualidade. Com a bancada real, todas as peças ficariam **PENDENTE**. Sugestão de campo opcional (não quebra ninguém):

```ts
esteira: { motorLigado: boolean; pecaAtual: string | null; qualidadePeca?: number | null; lote?: string | null };
```

O G4 já lê `esteira.qualidadePeca`/`esteira.qualidade` e `esteira.lote` se forem adicionados.

---

## 🧭 Arquitetura

```mermaid
flowchart LR
  A[Agente da bancada<br/>ou mock_server_smart40.js] -- WebSocket + token --> S[App Shell - Grupo 1]
  S -- "window: smart40:telemetria" --> G4[Traceability.jsx]
  S -. "bus (opcional)" .-> G4
  G4 --> H[useTraceability]
  H --> E[events.js<br/>extrai peça + regra 80%]
  H --> R[history.js<br/>dedup, ordenação, ciclo, CSV]
  H --> L[(localStorage)]
  G4 --> C1[StatsBar] & C2[InspectionIndicator] & C3[ManualForm] & C4[HistoryTable]
```

---

## 🛠️ Tecnologias

React 19 • Vite 8 • Module Federation (`@module-federation/vite`) • Vitest + Testing Library • CSS escopado em `.g4`

---

## 🌐 Como rodar

Requisito: **Node.js 20.19+** (ou abrir no **Codespaces**, que já vem pronto)

```bash
npm install
npm run mock        # terminal 1: simulador do professor em ws://localhost:8080
npm run dev         # terminal 2: módulo em http://localhost:8083
```

Para o módulo sozinho receber a telemetria, abra:

```
http://localhost:8083/?ws=ws://localhost:8080?token=aluno-token-grupo4
```

ou copie `.env.example` para `.env`. Essa conexão existe **só no modo standalone** (`main.jsx`); dentro do Shell quem conecta é o Grupo 1.

Teste rápido pelo console do navegador:

```js
window.dispatchEvent(new CustomEvent('smart40:telemetria', {
  detail: { timestamp: new Date().toISOString(), esteira: { motorLigado: true, pecaAtual: 'PECA-8831', qualidade: 92 } },
}));
```

### Testes

```bash
npm test
```

Cobrem a regra dos 80%, os três formatos de telemetria, duplicatas, ordenação, tempo de ciclo, CSV, STALE, alerta de emergência e a publicação no barramento.

---

## 🧩 Integração com o App Shell (guia v0.10)

O G4 segue o padrão do repositório `ffe-senai/estacao-smart`: a pasta do submódulo é `rastreabilidade/` e a variável é `G4_ENTRY`.

| Regra do guia | No G4 |
| --- | --- |
| `name: "smart40"` e expose `"."` | `vite.config.js` → `./src/ModuleBridge.jsx` |
| `bridge-react/v19` | `createBridgeComponent({ rootComponent: Traceability })` |
| Sem `shared` | O G4 roda com o próprio React, isolado pelo bridge |
| `base: "./"` | Assets carregam do domínio do módulo |
| Scripts `check` e `build` | `check` = `tsc` + ESLint; `build` gera `dist/remoteEntry.js` |

**Rodar dentro do App Shell (local):**

```bash
# no G4
npm run build && npm run preview          # http://localhost:8083/remoteEntry.js
# no app-shell/.env
G4_ENTRY="http://localhost:8083/remoteEntry.js"
```

**Eventos (bus `@ffe-senai/smart40`, `window` CustomEvent `smart40:<type>`):**

| Evento | O que o G4 faz |
| --- | --- |
| `traceability.piece-scanned` (ouve) | Registra a peça no histórico |
| `machine.telemetry` (ouve) | Alerta de emergência/alarme por estação (`station`) e "Recebendo telemetria" |
| `connection.state` (ouve) | Mostra o estado da conexão do Shell com o broker |
| `traceability.piece-scanned` (publica) | A cada leitura do formulário "Simular leitura RFID" |

Para testar sem bancada, abra a janela **Dev Tools** do App Shell e dispare os cenários.

Props opcionais (para testes): `bus` (`{ subscribe, publish }`) e `persist` (padrão `true`, salva o histórico no navegador).

---

## ☁️ Deploy (Vercel + GitHub Actions)

O workflow `.github/workflows/deploy-vercel.yml` roda **testes + build** e publica na Vercel a cada `git push` na `main`. Cadastre em *Settings → Secrets and variables → Actions*:

* `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`

O `vercel.json` libera CORS para o Shell carregar o `remoteEntry.js`.

---

## ✅ Aceite do G4 (Sprint 1 e 2)

| Critério | Onde |
| --- | --- |
| Nova linha quando o ID muda; sem duplicata seguida | `history.js` → `appendScan` |
| Verde ≥ 80%, vermelha < 80% | `events.js` → `resultFromQuality` |
| Ordenação por data/hora | `history.js` |
| REJEITADA com motivo | `events.js` → `reasonFor` |
| Não abre WebSocket próprio dentro do Shell; remove listener no unmount | `useTraceability.js` |
| Payload inválido não trava o Shell | `try/catch` + testes |
| Queda de conexão mostra STALE | `useTraceability.js` |

---

## 📁 Estrutura

```
rastreabilidade-qrcode/
├── .devcontainer/devcontainer.json   # Codespaces (portas 8080 e 8083)
├── .github/workflows/deploy-vercel.yml
├── mock/mock_server_smart40.cjs      # simulador do professor (npm run mock)
├── src/
│   ├── Traceability.jsx              # componente exposto ao Shell
│   ├── components/                   # StatsBar, InspectionIndicator, ManualForm, HistoryTable, StatusBadge
│   ├── hooks/useTraceability.js
│   ├── events.js                     # leitura da telemetria, regra de qualidade
│   ├── history.js                    # histórico (funções puras)
│   ├── bus.js                        # adaptador do bus @ffe-senai/smart40
│   ├── ModuleBridge.jsx              # expose "." do Module Federation
│   ├── contract/                     # contrato v0.1 e contrato-global (Sprint 2)
│   ├── dev/standaloneTelemetry.js    # só para rodar fora do Shell
│   └── main.jsx
├── tests/
├── vercel.json
└── vite.config.js
```

---

## 🎓 Contexto Acadêmico

Projeto em equipe da **Estação SMART 4.0** (Frameworks Front-End, SENAI), dividido em módulos por grupo: App Shell, IHM, Robô UR, Rastreabilidade e Expedição. Este repositório é o módulo do **Grupo 4**.

## 🚀 Status

🟢 Sprint 2 — pronto para integração com o App Shell
