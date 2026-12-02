import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useApp } from '../app-context';

const MAIN = [
  { to: '/', label: 'Today', icon: '◉' },
  { to: '/calendar', label: 'Calendar', icon: '▦' },
  { to: '/library', label: 'Library', icon: '▣' },
  { to: '/sequences', label: 'Sequences', icon: '⇉' },
];
const MORE = [
  { to: '/posts', label: 'Scheduled posts', icon: '◷' },
  { to: '/captions', label: 'Captions', icon: '❝' },
  { to: '/accounts', label: 'Linked accounts', icon: '⚇' },
  { to: '/analytics', label: 'Analytics', icon: '▤' },
  { to: '/billing', label: 'Plan & billing', icon: '★' },
  { to: '/settings', label: 'Businesses & settings', icon: '⚙' },
];

export function Layout() {
  const { businesses, business, selectBusiness } = useApp();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden />
          <span className="brand-name">Statusly</span>
        </div>
        <label className="biz-switch">
          <span className="sr-only">Active business</span>
          <span className="biz-dot" style={{ background: business?.color }} aria-hidden />
          <select
            value={business?.id ?? ''}
            onChange={(e) => {
              if (e.target.value === '__new') navigate('/settings?new=1');
              else selectBusiness(e.target.value);
            }}
          >
            {businesses.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
            <option value="__new">+ New business</option>
          </select>
        </label>
        <button className="btn primary sm new-btn" onClick={() => navigate('/posts/new')}>
          + New post
        </button>
      </header>

      <nav className="sidenav" aria-label="Main">
        {[...MAIN, ...MORE].map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className="sidenav-link">
            <span className="nav-icon" aria-hidden>
              {n.icon}
            </span>
            {n.label}
          </NavLink>
        ))}
      </nav>

      <main className="main" id="main">
        <Outlet />
      </main>

      <nav className="bottomnav" aria-label="Main">
        {MAIN.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className="bottomnav-link" onClick={() => setMoreOpen(false)}>
            <span className="nav-icon" aria-hidden>
              {n.icon}
            </span>
            <span>{n.label}</span>
          </NavLink>
        ))}
        <button className={`bottomnav-link ${moreOpen ? 'active' : ''}`} onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen}>
          <span className="nav-icon" aria-hidden>
            ⋯
          </span>
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="more-sheet" onClick={() => setMoreOpen(false)}>
          <div className="more-panel" onClick={(e) => e.stopPropagation()}>
            {MORE.map((n) => (
              <NavLink key={n.to} to={n.to} className="more-link" onClick={() => setMoreOpen(false)}>
                <span className="nav-icon" aria-hidden>
                  {n.icon}
                </span>
                {n.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
