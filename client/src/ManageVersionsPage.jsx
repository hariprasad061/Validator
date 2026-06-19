import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from './AuthContext';

export function ManageVersionsPage({ onNavigate }) {
  const { token } = useContext(AuthContext);
  const [rails, setRails] = useState([]);
  const [selectedRail, setSelectedRail] = useState('');
  const [selectedMessageType, setSelectedMessageType] = useState('');
  const [schemas, setSchemas] = useState([]);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchRails = async () => {
      try {
        const res = await axios.get('/api/rails');
        setRails(res.data.rails || []);
        if (res.data.rails?.length > 0) {
          setSelectedRail(res.data.rails[0].name);
          if (res.data.rails[0].messageTypes?.length > 0) {
            setSelectedMessageType(res.data.rails[0].messageTypes[0].name);
          }
        }
      } catch (err) {
        setError('Failed to fetch rails');
      }
    };
    fetchRails();
  }, []);

  useEffect(() => {
    if (!selectedRail || !selectedMessageType) return;
    
    const fetchVersions = async () => {
      setLoading(true);
      try {
        const [schemaRes, rulesRes] = await Promise.all([
          axios.get('/api/admin/schemas', {
            params: { rail: selectedRail, messageType: selectedMessageType },
            headers: { Authorization: `Bearer ${token}` }
          }),
          axios.get('/api/admin/rules', {
            params: { rail: selectedRail, messageType: selectedMessageType },
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);
        setSchemas(schemaRes.data.schemas || []);
        setRules(rulesRes.data.rules || []);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to fetch versions');
      } finally {
        setLoading(false);
      }
    };
    fetchVersions();
  }, [selectedRail, selectedMessageType, token]);

  const currentRail = rails.find((r) => r.name === selectedRail);
  const messageTypes = currentRail?.messageTypes || [];

  const handleActivateSchema = async (schemaId) => {
    try {
      await axios.post(`/api/admin/schema/${schemaId}/activate`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSchemas(schemas.map(s => ({ ...s, is_active: s.id === schemaId })));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to activate schema');
    }
  };

  const handleActivateRules = async (rulesId) => {
    try {
      await axios.post(`/api/admin/rules/${rulesId}/activate`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRules(rules.map(r => ({ ...r, is_active: r.id === rulesId })));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to activate rules');
    }
  };

  return (
    <div className="app-shell">
      <header>
        <h1>Manage Schema & Rules Versions</h1>
        <p>View all versions and activate the one you want to use for validation.</p>
      </header>

      <section className="panel panel--inline">
        <div className="panel-inline-item">
          <label><strong>Payment Rail</strong></label>
          <select value={selectedRail} onChange={(e) => {
            setSelectedRail(e.target.value);
            const r = rails.find((x) => x.name === e.target.value);
            if (r?.messageTypes?.length > 0) setSelectedMessageType(r.messageTypes[0].name);
          }}>
            {rails.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
          </select>
        </div>

        <div className="panel-inline-item">
          <label><strong>Message Type</strong></label>
          <select value={selectedMessageType} onChange={(e) => setSelectedMessageType(e.target.value)}>
            {messageTypes.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
          </select>
        </div>
      </section>

      {error && <div className="toast error">{error}</div>}

      <section className="panel">
        <h2>XSD Schemas</h2>
        {loading ? (
          <p>Loading versions...</p>
        ) : schemas.length === 0 ? (
          <p>No schemas found for this selection.</p>
        ) : (
          <table className="versions-table">
            <thead>
              <tr>
                <th>Version</th>
                <th>Uploaded By</th>
                <th>Created At</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {schemas.map((s) => (
                <tr key={s.id}>
                  <td>{s.version}</td>
                  <td>{s.created_by}</td>
                  <td>{new Date(s.created_at).toLocaleString()}</td>
                  <td>{s.is_active ? <span className="badge active">Active</span> : <span className="badge">Inactive</span>}</td>
                  <td>
                    {!s.is_active && (
                      <button className="secondary sm" onClick={() => handleActivateSchema(s.id)}>
                        Activate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="panel">
        <h2>Validation Rules</h2>
        {loading ? (
          <p>Loading versions...</p>
        ) : rules.length === 0 ? (
          <p>No rules found for this selection.</p>
        ) : (
          <table className="versions-table">
            <thead>
              <tr>
                <th>Version</th>
                <th>Uploaded By</th>
                <th>Created At</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td>{r.version}</td>
                  <td>{r.created_by}</td>
                  <td>{new Date(r.created_at).toLocaleString()}</td>
                  <td>{r.is_active ? <span className="badge active">Active</span> : <span className="badge">Inactive</span>}</td>
                  <td>
                    {!r.is_active && (
                      <button className="secondary sm" onClick={() => handleActivateRules(r.id)}>
                        Activate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <button className="secondary" onClick={() => onNavigate('admin')} style={{ marginTop: '20px' }}>
        Back to Dashboard
      </button>
    </div>
  );
}
