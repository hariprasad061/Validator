import { useContext } from 'react';
import { AuthContext } from './AuthContext';

export function AdminDashboard({ onNavigate }) {
  const { user, logout } = useContext(AuthContext);

  return (
    <div className="app-shell">
      <header className="admin-header">
        <h1>Admin Dashboard</h1>
        <div className="admin-user-info">
          <span>{user?.email} ({user?.role})</span>
          <button className="logout-btn" onClick={logout}>Logout</button>
        </div>
      </header>

      <section className="admin-grid">
        <div className="admin-card">
          <h2>Manage XSD Schemas</h2>
          <p>Upload and manage XSD schemas for different ISO message types and payment rails.</p>
          <button className="primary" onClick={() => onNavigate('upload-schema')}>
            Upload Schema
          </button>
        </div>

        <div className="admin-card">
          <h2>Manage Validation Rules</h2>
          <p>Upload and manage validation rules workbooks for different message types and rails.</p>
          <button className="primary" onClick={() => onNavigate('upload-rules')}>
            Upload Rules
          </button>
        </div>

        <div className="admin-card">
          <h2>View Active Schemas & Rules</h2>
          <p>Review and manage active schemas and rules for each rail and message type.</p>
          <button className="primary" onClick={() => onNavigate('manage-versions')}>
            Manage Versions
          </button>
        </div>

        <div className="admin-card">
          <h2>Validation History</h2>
          <p>View validation logs and audit trail of validations performed by users.</p>
          <button className="primary" onClick={() => onNavigate('validation-logs')}>
            View Logs
          </button>
        </div>
      </section>

      <button className="secondary" style={{ marginTop: '20px' }} onClick={() => onNavigate('validator')}>
        Back to Validator
      </button>
    </div>
  );
}
