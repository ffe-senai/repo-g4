import { stats } from '../history.js';

// Contadores do histórico (base para o Grupo 5 conferir a taxa de qualidade).
export default function StatsBar({ scans }) {
  const s = stats(scans);
  const items = [
    { label: 'Lidas', value: s.total },
    { label: 'Aprovadas', value: s.approved, tone: 'ok' },
    { label: 'Rejeitadas', value: s.rejected, tone: 'bad' },
    { label: 'Pendentes', value: s.pending, tone: 'warn' },
    { label: 'Aprovação', value: s.approvalRate !== null ? `${s.approvalRate}%` : 'N/D' },
  ];
  return (
    <div className="g4-stats">
      {items.map((i) => (
        <div key={i.label} className={`g4-stat ${i.tone ? `g4-stat--${i.tone}` : ''}`}>
          <span className="g4-stat-value">{i.value}</span>
          <span className="g4-stat-label">{i.label}</span>
        </div>
      ))}
    </div>
  );
}
