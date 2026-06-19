import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from './AuthContext';

export function ValidationLogsPage({ onNavigate }) {
  const { token } = useContext(AuthContext);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        setLoading(true);
        const res = await axios.get('/api/admin/logs', {
          params: { page, limit: 50 },
          headers: { Authorization: `Bearer ${token}` }
        });
        setLogs(res.data.logs || []);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to fetch logs');
      } finally {
        setLoading(false);
      }
    };
    fetchLogs();
  }, [page, token]);

  return (
    <div className="app-shell">
      <header>
        <h1>Validation History</h1>
        <p>View all validation attempts performed by users.</p>
      </header>

      {error && <div className="toast error">{error}</div>}

      <section className="panel">
        {loading ? (
          <p>Loading logs...</p>
        ) : logs.length === 0 ? (
          <p>No validation logs found.</p>
        ) : (
          <table className="logs-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Rail</th>
                <th>Message Type</th>
                <th>Schema Version</th>
                <th>Rules Version</th>
                <th>Result</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.created_at).toLocaleString()}</td>
                  <td>{log.rail}</td>
                  <td>{log.message_type}</td>
                  <td>{log.schema_version || 'N/A'}</td>
                  <td>{log.rules_version || 'N/A'}</td>
                  <td>
                    <span className={`badge ${log.passed ? 'success' : 'error'}`}>
                      {log.passed ? 'Passed' : 'Failed'}
                    </span>
                  </td>
                  <td>
                    {log.schema_errors && <span title={log.schema_errors}>Schema Errors</span>}
                    {log.rule_errors && <span title={log.rule_errors}>Rule Errors</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <div style={{ display: 'flex', gap: '12px', marginTop: '20px', justifyContent: 'center' }}>
        <button className="secondary" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>
          Previous
        </button>
        <span>Page {page}</span>
        <button className="secondary" onClick={() => setPage(page + 1)} disabled={logs.length < 50}>
          Next
        </button>
      </div>

      <button className="secondary" onClick={() => onNavigate('admin')} style={{ marginTop: '20px' }}>
        Back to Dashboard
      </button>
    </div>
  );
}
