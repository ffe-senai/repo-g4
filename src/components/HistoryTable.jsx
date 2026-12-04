import { useMemo, useState } from 'react';
import StatusBadge from './StatusBadge.jsx';
import { filterScans, toCsv, withDetails } from '../history.js';

const FILTERS = [
  { value: 'ALL', label: 'Todas' },
  { value: 'APPROVED', label: 'Aprovadas' },
  { value: 'REJECTED', label: 'Rejeitadas' },
  { value: 'PENDING', label: 'Pendentes' },
];

function downloadCsv(scans) {
  const blob = new Blob([`\uFEFF${toCsv(scans)}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rastreabilidade-g4-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function HistoryTable({ scans, onClear }) {
  const [result, setResult] = useState('ALL');
  const [search, setSearch] = useState('');

  const rows = useMemo(() => {
    const detailed = withDetails(scans); // tempo de ciclo calculado sobre o histórico completo
    return filterScans(detailed, { result, search });
  }, [scans, result, search]);

  function handleClear() {
    if (window.confirm('Apagar todo o histórico de leituras deste navegador?')) onClear();
  }

  return (
    <div className="g4-card g4-history">
      <div className="g4-history-head">
        <div>
          <h2>Histórico de Rastreabilidade</h2>
          <p className="g4-sub">Mais recentes primeiro (ordenado por data/hora da leitura)</p>
        </div>
        <div className="g4-actions">
          <button type="button" className="g4-btn g4-btn--blue" disabled={!scans.length} onClick={() => downloadCsv(scans)}>
            Exportar CSV
          </button>
          <button type="button" className="g4-btn" disabled={!scans.length} onClick={handleClear}>
            Limpar
          </button>
        </div>
      </div>

      <div className="g4-filters">
        <div className="g4-chips" role="group" aria-label="Filtrar por resultado">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`g4-chip ${result === f.value ? 'g4-chip--on' : ''}`}
              aria-pressed={result === f.value}
              onClick={() => setResult(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="g4-search"
          placeholder="Buscar por ID da peça ou lote"
          aria-label="Buscar por ID da peça ou lote"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="g4-table-wrap">
        <table className="g4-table">
          <thead>
            <tr>
              <th>Data/Hora</th>
              <th>ID Peça (RFID)</th>
              <th>Lote</th>
              <th>Qualidade</th>
              <th>Resultado</th>
              <th>Tempo de ciclo</th>
              <th>Destino</th>
              <th>Origem</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.eventId}>
                <td>{new Date(s.data.scannedAt).toLocaleString('pt-BR')}</td>
                <td className="g4-strong">{s.data.pieceId}</td>
                <td>{s.data.lotId || 'N/D'}</td>
                <td>{s.data.quality !== undefined ? `${s.data.quality}%` : 'N/D'}</td>
                <td>
                  <StatusBadge result={s.data.result} />
                  {s.data.reason && <div className="g4-reason">{s.data.reason}</div>}
                </td>
                <td>{s.cycleSeconds !== null ? `${s.cycleSeconds} s` : '—'}</td>
                <td>{s.destination}</td>
                <td>{s.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="g4-empty">{scans.length ? 'Nenhuma leitura com esse filtro.' : 'Nenhuma peça lida ainda.'}</p>
        )}
      </div>
    </div>
  );
}
