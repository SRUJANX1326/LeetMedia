import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Signup() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    const { error: err } = await signUp(email, password);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setInfo('Account created. Check your email to confirm, then sign in.');
    setTimeout(() => navigate('/login'), 2000);
  };

  return (
    <div className="center-screen" style={{ flexDirection: 'column', padding: 24 }}>
      <div style={{ fontSize: 28, fontWeight: 800, marginBottom: 24 }}>
        <span style={{ color: 'var(--accent)' }}>{'{'}</span>
        Sign Up
        <span style={{ color: 'var(--accent)' }}>{'}'}</span>
      </div>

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
          placeholder="Password (min 6 chars)"
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</p>}
        {info && <p style={{ color: 'var(--success)', fontSize: 13 }}>{info}</p>}
        <button className="btn" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Creating…' : 'Create Account'}
        </button>
      </form>

      <p style={{ marginTop: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </div>
  );
}
