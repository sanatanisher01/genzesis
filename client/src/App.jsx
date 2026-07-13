import React from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import EditorPage from './pages/EditorPage.jsx';
import BulkSendPage from './pages/BulkSendPage.jsx';
import LogPage from './pages/LogPage.jsx';

export default function App() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-brand">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect width="28" height="28" rx="6" fill="#6B21A8" />
            <path d="M7 14 L14 7 L21 14 L14 21 Z" fill="white" opacity="0.9" />
            <circle cx="14" cy="14" r="3" fill="#6B21A8" />
          </svg>
          <span className="header-title">Genzis Certificate Engine</span>
        </div>
        <nav className="header-nav" aria-label="Main navigation">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
          >
            Editor
          </NavLink>
          <NavLink
            to="/bulk"
            className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
          >
            Bulk Send
          </NavLink>
          <NavLink
            to="/log"
            className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
          >
            Delivery Log
          </NavLink>
        </nav>
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={<EditorPage />} />
          <Route path="/bulk" element={<BulkSendPage />} />
          <Route path="/log" element={<LogPage />} />
        </Routes>
      </main>
    </div>
  );
}
