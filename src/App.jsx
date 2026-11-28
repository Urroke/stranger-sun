import React, { useCallback, useEffect, useState } from 'react';
import { api, hasToken, setToken, setUnauthorizedHandler } from './api.js';
import Login from './components/Login.jsx';
import Calendar from './components/Calendar.jsx';
import Students from './components/Students.jsx';
import Template from './components/Template.jsx';
import Events from './components/Events.jsx';
import Settings from './components/Settings.jsx';
import Profile from './components/Profile.jsx';
import MyLessons from './components/MyLessons.jsx';

const ADMIN_TABS = [
  ['calendar', '📅', 'Календарь'],
  ['students', '👥', 'Ученики'],
  ['template', '🔁', 'Неделя'],
  ['events', '🔔', 'События'],
  ['settings', '⚙️', 'Настройки'],
];
const STUDENT_TABS = [
  ['calendar', '📅', 'Расписание'],
  ['lessons', '📖', 'Мои занятия'],
  ['profile', '👤', 'Профиль'],
];

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(hasToken());
  const [tab, setTab] = useState('calendar');
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    if (!hasToken()) return;
    api('GET', '/me').then(setUser).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const refreshUnread = useCallback(() => {
    if (user?.isAdmin) api('GET', '/events/unread').then((r) => setUnread(r.count)).catch(() => {});
  }, [user]);

  useEffect(() => {
    refreshUnread();
    const t = setInterval(refreshUnread, 60000);
    return () => clearInterval(t);
  }, [refreshUnread]);

  const logout = async () => {
    await api('POST', '/auth/logout').catch(() => {});
    setToken(null);
    setUser(null);
    setTab('calendar');
  };

  if (loading) return <div className="center muted">Загрузка…</div>;
  if (!user) {
    return <Login onLogin={(r) => { setToken(r.token); setUser(r.user); setTab('calendar'); }} />;
  }

  const tabs = user.isAdmin ? ADMIN_TABS : STUDENT_TABS;
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">☀️ Stranger Sun</div>
        <nav className="tabs">
          {tabs.map(([id, icon, label]) => (
            <button key={id} className={`tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
              <span className="tab-icon">{icon}</span>
              <span className="tab-label">{label}</span>
              {id === 'events' && unread > 0 && <span className="badge">{unread}</span>}
            </button>
          ))}
        </nav>
      </header>
      <main className="content">
        {tab === 'calendar' && <Calendar user={user} />}
        {tab === 'students' && <Students />}
        {tab === 'template' && <Template />}
        {tab === 'events' && <Events onRead={() => setUnread(0)} />}
        {tab === 'settings' && <Settings onLogout={logout} />}
        {tab === 'lessons' && <MyLessons />}
        {tab === 'profile' && <Profile user={user} onSaved={setUser} onLogout={logout} />}
      </main>
    </div>
  );
}
