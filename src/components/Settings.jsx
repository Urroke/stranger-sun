import React, { useEffect, useState } from 'react';
import { api, downloadBackup } from '../api.js';
import AddressInput from './AddressInput.jsx';
import { Field, ErrorText, useAction } from './ui.jsx';

export default function Settings({ onLogout }) {
  const [s, setS] = useState(null);
  const [home, setHome] = useState(null);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const { busy, error, run } = useAction();

  const load = () => api('GET', '/settings').then((r) => { setS(r); setHome(r.home); });
  useEffect(() => { load().catch(() => {}); }, []);

  const flash = (t) => { setMsg(t); setTimeout(() => setMsg(''), 2500); };

  return (
    <div className="page">
      <h2>Настройки</h2>
      {msg && <div className="ok-msg">{msg}</div>}
      <ErrorText error={error} />

      <div className="card">
        <h3>🏠 Домашний адрес</h3>
        <p className="small muted">Начало и конец маршрута каждого дня.</p>
        <AddressInput value={home} onChange={setHome} />
        <button className="btn primary sm" disabled={busy} onClick={() => run(async () => { await api('PUT', '/settings', { home }); flash('Адрес сохранён'); })}>
          Сохранить адрес
        </button>
      </div>

      <div className="card">
        <h3>🔑 Пароль</h3>
        <Field label="Новый пароль"><input value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <button className="btn primary sm" disabled={busy || !pw} onClick={() => run(async () => { await api('PUT', '/me', { password: pw }); setPw(''); flash('Пароль изменён'); })}>
          Сменить пароль
        </button>
      </div>

      <div className="card">
        <h3>✈️ Telegram</h3>
        {s && !s.telegram.enabled && <p className="small warn">Бот не настроен на сервере (TELEGRAM_BOT_TOKEN).</p>}
        {s?.telegram.enabled && (
          <>
            <p className="small">
              {s.telegram.connected ? '✅ Подключён — уведомления о записях и ежедневный бэкап приходят в @' : 'Не подключён. Бот: @'}
              {s.telegram.bot}
            </p>
            <button className="btn sm" disabled={busy} onClick={() => run(async () => {
              const { url } = await api('POST', '/telegram/link');
              window.open(url, '_blank');
              flash('Нажмите «Start» в Telegram, затем обновите страницу');
            })}>
              {s.telegram.connected ? 'Переподключить' : 'Подключить Telegram'}
            </button>
          </>
        )}
      </div>

      <div className="card">
        <h3>💾 Резервная копия</h3>
        <p className="small muted">Каждый день в 03:00 копия базы приходит в Telegram. Можно скачать и сейчас.</p>
        <button className="btn sm" disabled={busy} onClick={() => run(downloadBackup)}>Скачать копию</button>
      </div>

      <div className="card">
        <h3>🔗 Ссылка для учеников</h3>
        <p className="small"><code>{window.location.origin + window.location.pathname}</code></p>
      </div>

      <button className="btn ghost" onClick={onLogout}>Выйти</button>
    </div>
  );
}
