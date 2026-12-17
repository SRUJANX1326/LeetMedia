import { useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

export default function TopBar({ title }) {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  return (
    <header className="top-bar">
      <div className="top-bar__brand">
        <span className="bracket">{'{'}</span>
        {title}
        <span className="bracket">{'}'}</span>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        <button className="icon-btn" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === 'dark' ? '☀' : '☾'}
        </button>
        <button className="icon-btn" onClick={() => navigate('/settings')} aria-label="Settings">
          ⚙
        </button>
      </div>
    </header>
  );
}
