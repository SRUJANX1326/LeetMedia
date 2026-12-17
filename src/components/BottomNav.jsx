import { NavLink } from 'react-router-dom';

const items = [
  { to: '/videos', label: 'Videos', icon: '▶' },
  { to: '/music', label: 'Music', icon: '♪' },
  { to: '/images', label: 'Images', icon: '▦' }
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) => `bottom-nav__item${isActive ? ' active' : ''}`}
        >
          <span style={{ fontSize: 18 }}>{item.icon}</span>
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
