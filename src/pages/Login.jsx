import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error: err } = await signIn(email, password);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    navigate('/videos');
  };

  return (
    <div className="center-screen" style={{ flexDirection: 'column', padding: 24 }}>
      <div style={{ fontSize: 28, fontWeight: 800, marginBottom: 4 }}>
        <span style={{ color: 'var(--accent)' }}>{'{'}</span>
        LeetMedia
        <span style={{ color: 'var(--accent)' }}>{'}'}</span>
      </div>
      <p style={{ color: 'var(--text-muted)', marginBottom: 24, fontSize: 13 }}>Your offline media vault</p>

      <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: 320 }}>
        <input
          className="input"
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="input"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</p>}
        <button className="btn" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Signing in…' : 'Sign In'}
        </button>
      </form>

      <p style={{ marginTop: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
        No account? <Link to="/signup">Sign up</Link>
      </p>
    </div>
  );
}
