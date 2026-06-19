import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from './AuthContext';

export function UploadRulesPage({ onNavigate }) {
  const { token } = useContext(AuthContext);
  const [rails, setRails] = useState([]);
  const [selectedRail, setSelectedRail] = useState('');
  const [selectedMessageType, setSelectedMessageType] = useState('');
  const [version, setVersion] = useState('1');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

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

  const currentRail = rails.find((r) => r.name === selectedRail);
  const messageTypes = currentRail?.messageTypes || [];

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select an Excel workbook');
      return;
    }

    const formData = new FormData();
    formData.append('workbook', file);
    formData.append('rail', selectedRail);
    formData.append('messageType', selectedMessageType);
    formData.append('version', version);

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      await axios.post('/api/admin/rules', formData, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
      });
      setSuccess(`Rules uploaded successfully for ${selectedRail} / ${selectedMessageType}`);
      setFile(null);
      setVersion('1');
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell">
      <header>
        <h1>Upload Validation Rules</h1>
        <p>
          Upload an Excel workbook with a <strong>Rules</strong> sheet containing validation rules.
          Each row should have: xpath, type (required|contains|regex|minLength|maxLength), expected, message.
        </p>
      </header>

      <section className="panel">
        <form onSubmit={handleUpload}>
          <div className="form-group">
            <label><strong>Payment Rail</strong></label>
            <select value={selectedRail} onChange={(e) => {
              setSelectedRail(e.target.value);
              const r = rails.find((x) => x.name === e.target.value);
              if (r?.messageTypes?.length > 0) setSelectedMessageType(r.messageTypes[0].name);
            }}>
              {rails.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label><strong>Message Type</strong></label>
            <select value={selectedMessageType} onChange={(e) => setSelectedMessageType(e.target.value)}>
              {messageTypes.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label><strong>Version</strong></label>
            <input type="number" value={version} onChange={(e) => setVersion(e.target.value)} min="1" />
          </div>

          <div className="form-group">
            <label><strong>Rules Workbook (Excel)</strong></label>
            <input type="file" accept=".xlsx,.xlsm,.xls" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </div>

          {error && <div className="toast error">{error}</div>}
          {success && <div className="toast success">{success}</div>}

          <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
            <button type="submit" className="primary" disabled={loading}>
              {loading ? 'Uploading...' : 'Upload Rules'}
            </button>
            <button type="button" className="secondary" onClick={() => onNavigate('admin')}>
              Back to Dashboard
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
