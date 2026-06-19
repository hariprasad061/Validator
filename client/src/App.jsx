import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthProvider, AuthContext } from './AuthContext';
import { LoginPage } from './LoginPage';
import { AdminDashboard } from './AdminDashboard';
import { UploadSchemaPage } from './UploadSchemaPage';
import { UploadRulesPage } from './UploadRulesPage';
import { ManageVersionsPage } from './ManageVersionsPage';
import { ValidationLogsPage } from './ValidationLogsPage';

const defaultXml = `<root>\n  <person>\n    <name>Jane Doe</name>\n    <email>jane@example.com</email>\n  </person>\n</root>`;

function ValidatorComponent() {
  // Fetch rails and message types from server
  const [rails, setRails] = useState([]);
  const [selectedRail, setSelectedRail] = useState('');
  const [selectedMessageType, setSelectedMessageType] = useState('');
  const [railsLoading, setRailsLoading] = useState(true);
  const [railsError, setRailsError] = useState(null);

  // Fetch active schema and rules
  const [dbSchema, setDbSchema] = useState(null);
  const [dbRules, setDbRules] = useState(null);
  const [schemaLoading, setSchemaLoading] = useState(false);
  const [schemaError, setSchemaError] = useState(null);

  // Form state
  const [xmlText, setXmlText] = useState(defaultXml);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dragTarget, setDragTarget] = useState(null);

  // Fetch rails on mount
  useEffect(() => {
    const fetchRails = async () => {
      try {
        setRailsLoading(true);
        const res = await axios.get('/api/rails');
        setRails(res.data.rails || []);
        if (res.data.rails && res.data.rails.length > 0) {
          setSelectedRail(res.data.rails[0].name);
          if (res.data.rails[0].messageTypes && res.data.rails[0].messageTypes.length > 0) {
            setSelectedMessageType(res.data.rails[0].messageTypes[0].name);
          }
        }
        setRailsError(null);
      } catch (err) {
        setRailsError(err.message || 'Failed to fetch rails');
      } finally {
        setRailsLoading(false);
      }
    };
    fetchRails();
  }, []);

  // Fetch schema and rules when rail/message type changes
  useEffect(() => {
    if (!selectedRail || !selectedMessageType) return;

    const fetchSchema = async () => {
      try {
        setSchemaLoading(true);
        const res = await axios.get('/api/schema', {
          params: { rail: selectedRail, messageType: selectedMessageType }
        });
        setDbSchema(res.data.schema);
        setDbRules(res.data.rules);
        setSchemaError(null);
      } catch (err) {
        setSchemaError(err.message || 'Failed to fetch schema and rules');
      } finally {
        setSchemaLoading(false);
      }
    };
    fetchSchema();
  }, [selectedRail, selectedMessageType]);

  const handleFileRead = (file, setter) => {
    const reader = new FileReader();
    reader.onload = () => setter(reader.result);
    reader.readAsText(file);
  };

  const handleDropFile = (file, setter, accept) => {
    const normalized = file.name.toLowerCase();
    if (accept === 'xml' && !normalized.endsWith('.xml')) return;
    if (accept === 'xsd' && !normalized.endsWith('.xsd')) return;
    handleFileRead(file, setter);
  };

  const handleDrop = (event, setter, accept) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) {
      handleDropFile(file, setter, accept);
    }
    setDragTarget(null);
  };

  const validate = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    if (!xmlText) {
      setError('XML content is required.');
      setLoading(false);
      return;
    }

    if (!dbSchema) {
      setError('No schema found for the selected rail and message type.');
      setLoading(false);
      return;
    }

    try {
      const rulesData = dbRules && dbRules.rules_json ? dbRules.rules_json : [];
      const response = await axios.post('/api/validate', {
        xmlText,
        xsdText: dbSchema.xsd_text,
        rules: rulesData,
        rail: selectedRail,
        messageType: selectedMessageType,
      });
      setResult(response.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Validation failed.');
    } finally {
      setLoading(false);
    }
  };

  const currentRail = rails.find((r) => r.name === selectedRail);
  const messageTypes = currentRail?.messageTypes || [];

  return (
    <div className="app-shell">
      <header>
        <div className="header-top">
          <h1>ISO XML Validation Portal</h1>
          <AdminLink />
        </div>
        <p>
          Select a payment rail and message type. The XSD schema and validation rules are automatically loaded from the database.
          Upload your XML file and click Validate.
        </p>
      </header>

      {railsLoading ? (
        <div className="toast info">Loading payment rails...</div>
      ) : railsError ? (
        <div className="toast error">{railsError}</div>
      ) : (
        <section className="panel panel--inline">
          <div className="panel-inline-item">
            <label><strong>Payment Rail</strong></label>
            <select
              value={selectedRail}
              onChange={(e) => {
                setSelectedRail(e.target.value);
                const r = rails.find((x) => x.name === e.target.value);
                if (r?.messageTypes?.length > 0) setSelectedMessageType(r.messageTypes[0].name);
              }}
            >
              {rails.map((r) => (
                <option key={r.id} value={r.name}>{r.name}</option>
              ))}
            </select>
          </div>

          <div className="panel-inline-item">
            <label><strong>Message Type</strong></label>
            <select value={selectedMessageType} onChange={(e) => setSelectedMessageType(e.target.value)}>
              {messageTypes.map((m) => (
                <option key={m.id} value={m.name}>{m.name}</option>
              ))}
            </select>
          </div>
        </section>
      )}

      {schemaLoading ? (
        <div className="toast info">Loading schema and rules for {selectedMessageType}...</div>
      ) : schemaError ? (
        <div className="toast error">{schemaError}</div>
      ) : (
        dbSchema && (
          <section className="panel panel--info">
            <p><strong>Schema:</strong> Version {dbSchema.version} (Active)</p>
            {dbRules && <p><strong>Rules:</strong> {dbRules.rules_json?.length || 0} rules loaded</p>}
          </section>
        )
      )}

      <section className="panel-grid">
        <div className={`panel drop-zone ${dragTarget === 'xml' ? 'drag-over' : ''}`}
          onDragOver={(e) => e.preventDefault()}
          onDragEnter={(e) => { e.preventDefault(); setDragTarget('xml'); }}
          onDragLeave={() => setDragTarget(null)}
          onDrop={(e) => handleDrop(e, setXmlText, 'xml')}
        >
          <h2>XML Input</h2>
          <p className="helper-text">Drag and drop an XML file here or paste XML text directly.</p>
          <textarea value={xmlText} onChange={(e) => setXmlText(e.target.value)} rows={12} />
          <label className="file-upload">
            Upload XML file
            <input type="file" accept=".xml" onChange={(e) => e.target.files?.[0] && handleFileRead(e.target.files[0], setXmlText)} />
          </label>
        </div>

        <div className="panel">
          <h2>Schema & Rules</h2>
          <p className="helper-text">
            Automatically loaded for {selectedRail} / {selectedMessageType}
          </p>
          {dbSchema ? (
            <>
              <div className="code-preview">
                <strong>XSD Schema (Preview):</strong>
                <pre>{dbSchema.xsd_text?.substring(0, 500)}...</pre>
              </div>
              {dbRules && (
                <div className="code-preview">
                  <strong>Rules ({dbRules.rules_json?.length || 0}):</strong>
                  <pre>{JSON.stringify(dbRules.rules_json, null, 2).substring(0, 500)}...</pre>
                </div>
              )}
            </>
          ) : (
            <p className="helper-text">No schema available for this selection.</p>
          )}
        </div>
      </section>

      <div className="action-row">
        <button className="primary" onClick={validate} disabled={loading || !dbSchema}>
          {loading ? 'Validating...' : 'Validate XML'}
        </button>
      </div>

      {error && <div className="toast error">{error}</div>}

      {result && (
        <div className="result-panel">
          <h2>Validation Result</h2>
          <div className={`status ${result.success ? 'success' : 'failure'}`}>
            {result.success ? 'Passed' : 'Failed'}
          </div>

          <div className="result-meta">
            <p><strong>Rail:</strong> {result.rail || selectedRail}</p>
            <p><strong>Message Type:</strong> {result.messageType || selectedMessageType}</p>
          </div>

          <div className="result-section">
            <h3>Schema Validation</h3>
            {result.schemaResult.valid ? (
              <p className="success-text">XML format matches the provided XSD schema.</p>
            ) : (
              <ul className="error-list">
                {result.schemaResult.errors.map((msg, index) => (
                  <li key={index}>{msg}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="result-section">
            <h3>Rules Validation</h3>
            {result.schemaResult.valid ? (
              result.ruleResult.valid ? (
                <p className="success-text">All Rules sheet checks passed.</p>
              ) : (
                <ul className="error-list">
                  {result.ruleResult.errors.map((msg, index) => (
                    <li key={index}>{msg}</li>
                  ))}
                </ul>
              )
            ) : (
              <p className="helper-text">Rules validation was skipped because schema validation failed.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function AdminLink() {
  const { user } = useContext(AuthContext);
  
  if (!user) return null;
  
  return (
    <a href="#admin" className="admin-link" onClick={(e) => {
      e.preventDefault();
      window.location.hash = '#admin';
      window.location.reload();
    }}>
      Admin Area
    </a>
  );
}

function AppRouter() {
  const { user, loading } = useContext(AuthContext);
  const [currentPage, setCurrentPage] = useState('validator');

  if (loading) {
    return <div className="app-shell"><p>Loading...</p></div>;
  }

  const handleNavigate = (page) => {
    setCurrentPage(page);
  };

  if (currentPage === 'login') {
    return <LoginPage />;
  }

  if (user?.role === 'admin') {
    switch (currentPage) {
      case 'admin':
        return <AdminDashboard onNavigate={handleNavigate} />;
      case 'upload-schema':
        return <UploadSchemaPage onNavigate={handleNavigate} />;
      case 'upload-rules':
        return <UploadRulesPage onNavigate={handleNavigate} />;
      case 'manage-versions':
        return <ManageVersionsPage onNavigate={handleNavigate} />;
      case 'validation-logs':
        return <ValidationLogsPage onNavigate={handleNavigate} />;
      default:
        return (
          <div className="app-shell">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <button className="secondary" onClick={() => handleNavigate('admin')}>Admin Area</button>
            </div>
            <ValidatorComponent onNavigate={handleNavigate} />
          </div>
        );
    }
  }

  if (!user) {
    return <LoginPage />;
  }

  return <ValidatorComponent onNavigate={handleNavigate} />;
}

function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

export default App;
