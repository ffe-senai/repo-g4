/**
 * contrato-global.ts — contrato da Sprint 2 (cópia fiel do material do professor).
 * Dono: Grupo 1. NÃO alterar aqui: mudança exige PR, nova versão e aprovação dos 5 grupos.
 *
 * Campo usado pelo G4: esteira.pecaAtual (tag RFID da peça na esteira; null quando vazia).
 * Observação do G4: o contrato não traz a qualidade da peça. Sem ela o G4 mostra PENDENTE
 * (ausência não é zero). Ver "Proposta para o contrato v1.1" no README.
 */
export interface TelemetriaSmart40 {
  timestamp: string;
  roboUR: {
    posicaoCartesiana: { x: number; y: number; z: number };
    posicaoJuntas: [number, number, number, number, number, number];
    garraFechada: boolean;
  };
  esteira: { motorLigado: boolean; pecaAtual: string | null };
  estacoes: Record<
    'estoque' | 'processo' | 'montagem' | 'expedicao',
    {
      status: 'OPERANDO' | 'AGUARDANDO' | 'EMERGENCIA';
      magazine: number;
    }
  >;
}

export interface ComandoSmart40 {
  origem: 'IHM_SIEMENS' | 'PAINEL_ROBO' | 'EXPEDICAO';
  acao: 'START' | 'STOP' | 'EMERGENCY_STOP' | 'RESET';
  timestamp: string;
}
